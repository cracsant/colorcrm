# План перехода на Docker-only / Self-Hosted (v4.0.0 / M17)

> **Статус:** ✅ Зафиксирован к реализации (продолжение работы на Linux с Docker).
> **База:** v3.8.0 (M16) → целевой релиз **`v4.0.0`** (смена способа поставки).
> **Цель:** полностью перевести ColorCRM с портативной Windows-сборки на self-hosted Docker Compose за reverse proxy (доступ с ПК и мобильных), перенести рабочие данные на сервер, очистить репозиторий от Windows-портативки и перевести публикации на GitHub на Docker-образы в `ghcr.io`.

---

## Принципы v4.0.0

1. **Только Docker (отказ от портативной Windows-сборки).** C#-лаунчер, `dist\ColorCRM`, `.bat`-скрипты и ZIP-релизы для Windows полностью удаляются из проекта. Остаётся единый способ запуска в продакшене — Docker Compose (`ghcr.io/cracsant/colorcrm`).
2. **SQLite остаётся.** Переезд на PostgreSQL не нужен: для одного пользователя SQLite в WAL-режиме на примонтированном volume `./data:/data` работает быстро, надёжно и хранится одним файлом.
3. **Один владелец, без лишних сущностей и зависимостей.** Никаких таблиц пользователей, ролей, регистраций и новых npm-пакетов. Вся криптография — на встроенном `node:crypto`.
4. **Настройка без скриптов.** Логин и пароль задаются прямо в `docker-compose.yml` на сервере через `environment`.
5. **Бизнес-логика и доменные правила без изменений.** Деньги в минорных `INTEGER`, долг вычисляется, валюты раздельно, налог по `entity_type`, 6 статусов, без справочника клиентов, нейтральный графит UI.

---

## Этап 1 — Авторизация для одного владельца

**Конфигурация в `docker-compose.yml` на сервере:**

```yaml
services:
  colorcrm:
    image: ghcr.io/cracsant/colorcrm:latest
    restart: unless-stopped
    environment:
      - TZ=Europe/Moscow
      - CRM_USERNAME=alex
      - CRM_PASSWORD=твой-уникальный-пароль
    ports:
      - "127.0.0.1:3000:3000"
    volumes:
      - ./data:/data
```

*(В `Dockerfile` по умолчанию зашиты `CRM_DATA_DIR=/data` и `CRM_REQUIRE_AUTH=true`, чтобы минимизировать `docker-compose.yml` и гарантировать защиту.)*

**Что реализуем в коде:**
- **Обязательность в production / Docker:**
  - Если `CRM_REQUIRE_AUTH=true` (по умолчанию в Docker), а `CRM_PASSWORD` не задан — сервер **отказывает в доступе** на всех маршрутах и пишет понятную ошибку в лог (защита от случайного запуска «голым» в интернет).
  - В локальной разработке (`npm run dev`, когда `CRM_REQUIRE_AUTH` и `CRM_PASSWORD` не заданы) вход можно не требовать, либо тестировать авторизацию, передав `CRM_PASSWORD` в env.
- **Секрет подписи сессий без ручной генерации:**
  - При первом старте с авторизацией генерируется случайный 32-байтный ключ и сохраняется в `/data/.auth-secret` (права `0600`).
  - Сессии переживают перезапуск контейнера и обновление образа.
  - Подпись cookie привязывается к `.auth-secret` **и** к отпечатку текущих `CRM_USERNAME` / `CRM_PASSWORD`: смена логина или пароля в `docker-compose.yml` автоматически разлогинивает все старые устройства. Удаление `/data/.auth-secret` также мгновенно сбрасывает все сессии.
- **Страница `/login`:**
  - Тёмный нейтральный графит в стиле ColorCRM, логотип.
  - Если задан `CRM_USERNAME` — два поля («Логин» и «Пароль»); если не задан — одно поле «Пароль».
  - Корректные атрибуты `autoComplete="username"` и `autoComplete="current-password"` для стабильного автозаполнения (iCloud Keychain, Chrome, Bitwarden, Face ID / Touch ID).
  - При ошибке — общее сообщение «Неверный логин или пароль» без подсказки, какое поле не совпало.
- **Защита:**
  - Сравнение логина и пароля через `crypto.timingSafeEqual` (по SHA-256).
  - Cookie с флагами `HttpOnly; SameSite=Lax` (+ `Secure` при HTTPS / `X-Forwarded-Proto: https`), срок жизни 30 дней.
  - Простой in-memory rate-limit по IP (например, пауза после 5 неудачных попыток).
  - Кнопка **«Выйти»** в сайдбаре / настройках (показывается, когда авторизация активна).
- **Покрытие:**
  - Закрыты **все** страницы, **все** Server Actions и `/api/export/payments`.
  - Открыты без входа только `/login`, статика (`_next/static`, иконки, `manifest.json`) и `/api/health` (возвращает `200 OK` без пользовательских данных).

**Правила гигиены на сервере:**
- Реальный `docker-compose.yml` с паролем лежит только на сервере (`chmod 600`), в Git никогда не попадает (в репозитории — `docker-compose.example.yml`).
- Использовать уникальный пароль (не от почты/банков) и не ставить логин `admin`/`root`.
- Избегать символа `$` в пароле внутри `docker-compose.yml` (либо экранировать как `$$`).

---

## Этап 2 — Серверная надёжность 24/7 (БД, бэкапы, рестарт, время)

1. **Ежедневные автобэкапы по расписанию.**
   - Сейчас `backupDatabase()` запускается только при старте (`src/instrumentation.ts`), чего мало для контейнера, работающего неделями без перезапуска.
   - Добавить планировщик внутри серверного процесса (раз в сутки, например в 04:00 локального времени) с тем же механизмом `sqlite.backup()` и ротацией последних 30 копий.
   - В `docs/SELFHOST.md` описать рекомендацию копировать `./data/backups` на внешний диск/облако на стороне хоста.
2. **Корректная остановка (`SIGTERM` / `SIGINT`).**
   - Удалить `src/app/api/shutdown/route.ts` (существовал только ради `taskkill /F` в Windows-лаунчере).
   - Добавить обработчики `SIGTERM` и `SIGINT` в Node-процессе: `sqlite.pragma("wal_checkpoint(TRUNCATE)")` + `sqlite.close()`, чтобы при `docker compose down` / обновлении образа база всегда сбрасывалась в один файл без хвоста WAL.
3. **Восстановление из бэкапа (`src/lib/restore.ts`, `src/components/restore-backup.tsx`).**
   - Убрать текст про «закройте окно и запустите ColorCRM.exe снова».
   - Единый серверный сценарий: после заказа восстановления и ответа клиенту выполнять мягкий `process.exit(0)` с задержкой ~500 мс (в `NODE_ENV=production` / Docker). Благодаря `restart: unless-stopped` Docker автоматически поднимет контейнер за 2–3 секунды, и `applyPendingRestore()` применит выбранную копию на старте. В UI показывать понятное сообщение («Перезапускаю сервер для применения копии…» + автообновление страницы).
4. **Часовой пояс (`TZ`).**
   - Установить `tzdata` в Docker-образе и пробрасывать `TZ=Europe/Moscow` (или нужный пояс) в `docker-compose.yml`, чтобы «Сегодня», просрочки и границы месяцев считались по локальному времени, а не по UTC.

---

## Этап 3 — Очистка от портативной Windows-сборки

Удалить всё, что относилось исключительно к Windows-портативке:
- `scripts/launcher/ColorCRM.cs` (и каталог `scripts/launcher/`)
- `scripts/package-portable.mjs`
- `scripts/launch.mjs`, `scripts/stop.mjs`
- `scripts/dev/start-dev.bat`, `scripts/dev/stop-dev.bat` (и каталог `scripts/dev/`)
- `src/app/api/shutdown/route.ts`
- `docs/PORTABLE.md` (заменяется на `docs/SELFHOST.md`)
- Убрать `package:portable` из `package.json`, почистить ссылки на `ColorCRM.exe`, `dist\ColorCRM` и ярлыки рабочего стола во всех документах и комментариях.
- Проверить `npm run audit:exports` на отсутствие мёртвого кода после чистки.

---

## Этап 4 — Docker-образ, Reverse Proxy и GitHub (`ghcr.io` + Releases)

1. **`Dockerfile` (multi-stage) + `.dockerignore`:**
   - База: `node:22-bookworm-slim` (glibc — стабильная сборка нативного `better-sqlite3`, в отличие от Alpine/musl).
   - Стейджи: `deps` → `builder` (`next build`) → `runner` (только `.next/standalone`, `.next/static`, `public`, **`drizzle/`** для автоматических миграций, `tzdata`).
   - Non-root пользователь с фиксированным UID/GID (например, `1001:1001`), `HOSTNAME=0.0.0.0`, `PORT=3000`, `CRM_DATA_DIR=/data`, `CRM_REQUIRE_AUTH=true`, `HEALTHCHECK` на `/api/health`.
   - Ориентировочный размер образа: ~200–250 МБ, RAM: ~100–150 МБ.
2. **`docker-compose.example.yml` и Reverse Proxy:**
   - Готовый `docker-compose.example.yml` в корне репозитория (`127.0.0.1:3000:3000`, `./data:/data`, `restart: unless-stopped`).
   - Примеры конфигов reverse proxy в `docs/SELFHOST.md`: HTTPS + HSTS + обязательный проброс `Host`, `X-Forwarded-Host`, `X-Forwarded-Proto` (критично для Next.js 15 Server Actions).
3. **GitHub Actions + GitHub Container Registry (`ghcr.io`) + Releases:**
   - Workflow `.github/workflows/docker-publish.yml`:
     - При пуше тега `v*.*.*` (и опционально `workflow_dispatch`) собирает multi-arch образ (`linux/amd64`, `linux/arm64`) и публикует в **`ghcr.io/cracsant/colorcrm`** с тегами `:vX.Y.Z`, `:vX.Y`, `:latest`.
     - В образ никогда не попадают база, бэкапы и `.env`.
   - Обновить процесс релизов (`docs/RELEASES.md`):
     - Начиная с `v4.0.0` артефакт релиза — Docker-образ в **GitHub Packages (`ghcr.io`)**, а в **GitHub Releases** публикуется только changelog, ссылка на образ и команда обновления (`docker compose pull && docker compose up -d`) — без Windows ZIP-архивов.

---

## Этап 5 — Мобильный UX и PWA

1. **PWA-манифест (`src/app/manifest.ts`):**
   - Название `ColorCRM`, `display: "standalone"`, `background_color` / `theme_color: "#0e0e10"`, иконки `icon.png` / `apple-icon.png`.
   - Позволяет на iOS и Android добавить CRM «На экран Домой» и открывать как отдельное приложение без адресной строки браузера.
2. **Аудит экранов на мобильной ширине (375–430 px):**
   - Проверить таблицы («Проекты», «Финансы», «Часы»): корректный скролл / компактность без поломки вёрстки.
   - Проверить диалоги (`ProjectDialog`, `PaymentDialog`, `TimeEntryDialog`), `TopBar`, `ProjectStatusBar` и страницу `/login` под палец.

---

## Этап 6 — Перенос данных с Windows и обновление документации

1. **Инструкция миграции реальной базы с Windows-портативки на сервер** (в `docs/SELFHOST.md`):
   - На Windows открыть старую портативную `ColorCRM.exe` → в «Настройках» нажать «Сделать копию» (или аккуратно закрыть приложение, чтобы прошёл `wal_checkpoint`), забрать свежий консистентный файл `.db` из `data\backups\` (и при желании остальные копии).
   - Перенести файл на сервер как `./data/crm.db` (без старых `-wal` / `-shm`!), выставить права владельца под UID/GID контейнера (`chown -R 1001:1001 ./data`).
   - Поднять `docker compose up -d` — при старте автоматически снимется бэкап и проверятся миграции.
   - Открыть домен, войти, сверить количество проектов, суммы в «Финансах» и «Часах».
2. **Обновление всей документации под Docker-only v4.0.0:**
   - `CLAUDE.md` — пересмотреть правила №1, №2, №15, №16, №17, команды и структуру проекта.
   - `docs/DECISIONS.md` — добавить ADR о переходе на Docker-only self-hosted с однопользовательской авторизацией и отказе от Windows-портативки.
   - `docs/SELFHOST.md` — полная инструкция по развёртыванию, reverse proxy, смене пароля, обновлению образа, бэкапам и переносу базы с Windows.
   - `docs/RELEASES.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `README.md`, `TASKS.md`, `docs/JOURNAL.md`.

---

## Технические заметки для реализации (Linux + Docker)

1. **Перенос папки с Windows на Linux:** перед работой на Linux удалить `node_modules` и выполнить `npm ci` (в скопированной папке `better-sqlite3` собран под Windows). В `.dockerignore` обязательно исключить `node_modules`, `.next`, `dist`, `.tmp-data`, `.git`, `.env*`, `data`.
2. **Next.js 15 `middleware.ts` и `/data/.auth-secret`:** Edge Runtime в middleware не имеет доступа к `node:fs`. Проверить поддержку `runtime: "nodejs"` в Next.js `15.5.29` (если стабильно работает в standalone — использовать её; иначе вынести проверку подписи/сессии в Node-слой + совместимый слой в `middleware.ts`). Главное — **никаких обходов** для Server Actions и `/api/export/payments`.
3. **Проверка вживую на Linux с Docker:**
   - `npm run verify` (typecheck + lint + test + build) — зелёный; добавить unit-тесты на модуль авторизации (проверка логина/пароля, подпись и валидация cookie, сброс при смене пароля/логина, rate-limit).
   - `docker build` + `docker compose up -d` на чистой директории `./data`:
     - старт на пустой БД, применение миграций из `drizzle/`, права на `./data` под non-root;
     - `GET /api/health` → `200 OK` без авторизации;
     - `GET /` и `/api/export/payments` без cookie → редирект/отказ;
     - `/login` с `CRM_USERNAME` + `CRM_PASSWORD`: неверный ввод, rate-limit, успешный вход, сохранение сессии после `docker compose restart`, автоматический сброс сессии после смены `CRM_PASSWORD`;
     - защита от мисконфига: запуск без `CRM_PASSWORD` при `CRM_REQUIRE_AUTH=true` закрывает доступ и пишет причину в лог;
     - `docker compose down` → проверка `SIGTERM` и `wal_checkpoint` (данные в `crm.db`, без хвоста WAL);
     - восстановление из бэкапа в UI → автоматический рестарт контейнера и успешное применение копии на старте;
     - проверка работы за reverse proxy (`X-Forwarded-Host`, `X-Forwarded-Proto`) и Server Actions;
     - прогон импорта копии существующей БД в `./data/crm.db` (имитация переноса с Windows).
4. **Ветвление:** разработку вести в ветке `dev`, в `main` сливать и ставить тег `v4.0.0` только после полного прохождения всех проверок (по команде пользователя).

---

## Что уточнить у пользователя перед стартом

1. **Инфраструктура:** архитектура сервера (`amd64` / `arm64`) и какой reverse proxy будет использоваться (Caddy, Nginx, Nginx Proxy Manager, Traefik) — чтобы сразу положить точный конфиг в `docs/SELFHOST.md`.
2. **Объём релиза `v4.0.0`:** включаем сразу всё (Этапы 1–6 вместе с PWA и мобильной полировкой) или делаем `v4.0.0` (Docker + Auth + Бэкапы + чистка портативки + GHCR + базовый PWA-манифест), а тонкую мобильную полировку выносим в `v4.0.1` после проверки на телефоне?
