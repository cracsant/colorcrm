# Безопасность

Начиная с **v4.0.0**, ColorCRM работает как self-hosted Docker-приложение за reverse proxy (Caddy) с доступом по HTTPS с ПК и мобильных устройств. Владелец по-прежнему один, сторонних облаков и телеметрии нет, а периметр расширился до интернета — поэтому добавлена однопользовательская авторизация с эшелонированной защитой.

Последний аудит: **2026-12-04, v4.2.0**.

---

## Модель угроз

| Что защищаем | От кого | Как |
|---|---|---|
| Доступ к CRM, экспорт и мутации | Посторонние в интернете | Однопользовательская авторизация (`CRM_USERNAME` + `CRM_PASSWORD`), Node.js middleware + гарды в `layout.tsx`, Server Actions и всех защищённых API (`/api/export/payments`, `/api/backup/*`) |
| Подбор пароля | Автоматический перебор на `/login` | In-memory rate-limit по IP (5 ошибок за 15 мин → блокировка 5 мин, HTTP 429), сравнение через SHA-256 + `crypto.timingSafeEqual` без утечки по полям |
| Случайный «голый» запуск | Ошибка конфигурации на сервере | `CRM_REQUIRE_AUTH=true` зашито в `Dockerfile`; без `CRM_PASSWORD` сервер закрывает все маршруты (HTTP 503) и логирует ошибку |
| Перехват и подмена сессии | Сеть, XSS, смена пароля | `HttpOnly; SameSite=Lax; Secure` (при HTTPS / `X-Forwarded-Proto: https`), HMAC-SHA256 с привязкой к `/data/.auth-secret` (`0600`) и текущим логину/паролю |
| Деньги и проекты | Ошибки ввода, переполнение | Целые минорные единицы, границы `MAX_AMOUNT_MINOR` / `MAX_HOURS_PER_ENTRY` / `MAX_FX_RATE`, zod-лимиты длин |
| База данных | Потеря файла, сбой при остановке | Бэкап при старте и в 04:00, `SIGTERM` → `wal_checkpoint(TRUNCATE)` + `close()`, `PRAGMA quick_check` и страховочная копия перед восстановлением |
| Файлы и контейнер | Path traversal, эскалация прав | Белый список имён копий (`isBackupName`), non-root в Docker (`1000:1000` в `docker-compose.example.yml`, дефолт `1001:1001` в образе), порт только на `127.0.0.1:3000` |
| Интерфейс и редиректы | XSS, clickjacking, open redirect | Строгий CSP, `X-Frame-Options: DENY`, `sanitizeNextPath()`, React-экранирование, отсутствие `dangerouslySetInnerHTML` |

**Вне области:** защита от скомпрометированного root-доступа на самом сервере, многопользовательские роли (один владелец).

---

## Что сделано

### Авторизация и управление сессиями (`src/lib/auth.ts`, `src/lib/auth-server.ts`, `src/middleware.ts`)

- **Без новых зависимостей и таблиц пользователей:** вся криптография на встроенном `node:crypto`.
- **Fail-closed по умолчанию в Docker:** `CRM_REQUIRE_AUTH=true` зашито в `Dockerfile`. Если `CRM_PASSWORD` не задан (или состоит из пробелов), доступ закрыт на всех маршрутах (кроме `/api/health`) со статусом `503`.
- **Секрет подписи `/data/.auth-secret`:** генерируется автоматически (`crypto.randomBytes(32)`), сохраняется с правами `0600` атомарно (`flag: "wx"`). Читается с диска без вечного кэширования — удаление файла немедленно разлогинивает все активные устройства.
- **Привязка ключа к учётным данным:** ключ HMAC вычисляется от `.auth-secret`, `CRM_USERNAME` и `CRM_PASSWORD`. Смена логина или пароля в `docker-compose.yml` автоматически аннулирует все старые cookie.
- **Сравнение за постоянное время:** логин и пароль хешируются SHA-256 и сравниваются через `crypto.timingSafeEqual` без короткого замыкания; при ошибке возвращается единое сообщение «Неверный логин или пароль».
- **Rate-limit:** `LoginRateLimiter` по клиентскому IP (`X-Forwarded-For` / `X-Real-Ip`) ограничивает 5 неудачными попытками за 15 минут, далее блокирует на 5 минут с заголовком `Retry-After` (HTTP 429). Память ограничена (`maxKeys = 1000`) с автоочисткой просроченных записей.
- **Эшелонированная защита (defense-in-depth):**
  1. `src/middleware.ts` (`runtime: "nodejs"`) защищает все страницы, `/api/*` и Server Actions (кроме `/api/health`, `/login`, `/api/auth/*`, `/manifest.webmanifest` и статики `_next/static`, иконок).
  2. `src/app/(app)/layout.tsx` повторно проверяет сессию через `requirePageAuth()`.
  3. Каждый Server Action в `src/lib/actions/*.ts` вызывает `assertActionAuth()` до работы с БД.
  4. `src/app/api/export/payments/route.ts`, `src/app/api/backup/download/route.ts` и `src/app/api/backup/import/route.ts` повторно проверяют `getServerAuthStatus()`.
- **Защита от open-redirect:** параметр `?next=` на `/login` проходит через `sanitizeNextPath()` (допускаются только относительные пути внутри приложения, без `//`, `\`, управляющих символов и внешних URL).
- **Корректный редирект за reverse proxy:** middleware отдаёт относительный `Location: /login`, поэтому браузер никогда не перенаправляется на внутренний `0.0.0.0:3000`.

### Деньги не могут стать `REAL`

SQLite хранит `INTEGER` как 64-битное число, но за пределами 2^53 JS не может представить его точно. Защита в `src/lib/money.ts`:
- `MAX_AMOUNT_MINOR` = 10¹² копеек (10 млрд рублей);
- `MAX_HOURS_PER_ENTRY` = 1000, `MAX_PROJECT_HOURS` = 100 000;
- `MAX_FX_RATE` = 1000;
- `toMinor()` бросает `AMOUNT_TOO_LARGE` за пределами потолка; `isValidMinor()` проверяет `Number.isSafeInteger`.

### Заголовки безопасности (`next.config.ts`)

| Заголовок | Значение | Зачем |
|---|---|---|
| `Content-Security-Policy` | `default-src 'self'`, без `unsafe-eval` | Запрет чужих скриптов, внешних запросов и `eval` |
| `X-Content-Type-Options` | `nosniff` | Запрет угадывать MIME-тип |
| `X-Frame-Options` | `DENY` | Запрет встраивания в чужой `iframe` |
| `Referrer-Policy` | `no-referrer` | Адрес CRM не утекает наружу |
| `Permissions-Policy` | камера, микрофон, гео, платежи — выкл. | Не используются |

HSTS (`Strict-Transport-Security`) и TLS выставляются на уровне reverse proxy (**Caddy**).

### Изоляция контейнера и файлов

- Контейнер всегда работает от непривилегированного пользователя: в `docker-compose.example.yml` задан `user: "1000:1000"`, по умолчанию в образе — `colorcrm` (`1001:1001`); на `/app` выставлено `chmod -R a+rX /app`, запись идёт только в `/data`.
- Порт проброшен только на `127.0.0.1:3000:3000`.
- В `.dockerignore` и `.gitignore` исключены `data/`, `*.db*`, `.env*`, реальный `docker-compose.yml` с паролем.
- `isBackupName()` в `src/lib/restore.ts` допускает только имена `[A-Za-z0-9][A-Za-z0-9._-]*.db` без `..` (применяется и при восстановлении, и при скачивании через `GET /api/backup/download?name=...`).
- Импорт через `POST /api/backup/import` (`src/lib/backup-transfer.ts`) ограничен 50 МБ, проверяет расширение `.db` и заголовок `"SQLite format 3\0"`, инспектирует staging-файл (`0600`) в режиме `readonly` (`PRAGMA quick_check`, наличие таблицы `projects`, защита от баз более новой версии), требует явный одноразовый токен (`timingSafeEqual`, TTL 30 мин) и подтверждение словом; зависший staging очищается при отмене и на старте.
- `escapeCsv()` в `src/lib/csv.ts` защищает экспорт от CSV-инъекций формул (`=`, `+`, `-`, `@`, `\t`, `\r`).

---

## Зависимости

Состояние на 2026-12-03:

| Пакет | Версия | Статус |
|---|---|---|
| next | 15.5.29 | Актуальная ветка 15.5, известные CVE закрыты |
| react / react-dom | 19.3.1 | Без известных критических уязвимостей |
| better-sqlite3 | 13.0.3 | Без известных уязвимостей |
| drizzle-orm | 0.45.4 | Без известных уязвимостей |
| Новые зависимости в v4.0.0 | **0** | Вся авторизация и планировщик на встроенных модулях Node.js |

---

## Проверки в репозитории

| Команда | Что проверяет |
|---|---|
| `npm run verify` | Типы (`tsc`), линт (`eslint`), 176 unit-тестов (`vitest`), сборка (`next build`) |
| `npm run audit:exports` | Неиспользуемые экспорты |
| `npm audit --omit=dev` | Уязвимости в рантайм-зависимостях |

---

## Правила для будущих изменений

1. **Любой новый Server Action или API-маршрут** обязан вызывать `assertActionAuth()` / `getServerAuthStatus()` (кроме явно публичных вроде `/api/health`).
2. **Любая новая денежная величина** проходит через `toMinor()` / `isValidMinor()`.
3. **Новые файловые операции с именем из запроса** — сначала белый список, потом склейка.
4. **Никаких сторонних CDN, аналитики и облачных API** — ADR-017.
5. **Перед релизом** — сверять advisories Next.js и React и прогонять чеклист Docker-проверки.
