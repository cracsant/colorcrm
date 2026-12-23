# CLAUDE.md — контекст проекта

> Этот файл читается агентом в начале каждой сессии. Держать в актуальном состоянии.

## Что это

**ColorCRM** — self-hosted CRM для колориста-фрилансера (Александр). Один владелец. Учёт проектов, статусов готовности, оплаты, платежей, дебиторки и часов. Запускается в Docker Compose за reverse proxy (Caddy), доступна с ПК и мобильных устройств (PWA).

## Жёсткие правила

Нарушать нельзя — это не пожелания, а решения, зафиксированные в `docs/DECISIONS.md`.

1. **Только self-hosted, никаких сторонних облаков и телеметрии.** Данные не покидают сервер владельца; внешних API, аналитики, шрифтов с CDN и подписок нет.
2. **Один владелец.** Без таблиц пользователей, ролей и регистраций. Вход в продакшене защищён однопользовательской авторизацией через `CRM_USERNAME` + `CRM_PASSWORD` в `docker-compose.yml` (`CRM_REQUIRE_AUTH=true` по умолчанию в Docker) и HMAC-подписанной cookie с автогенерируемым `/data/.auth-secret`.
3. **Деньги — `INTEGER` в минорных единицах** (копейки/центы). Никаких `float`/`number` для сумм. `₽1500.50 → 150050`.
4. **Долг не хранится в БД.** Вычисляется: `Σ (база + доплаты) − Σ Payment.amountMinor` (с приведением валюты).
5. **Валюты не конвертируются автоматически.** Итоги — раздельно по `RUB`/`USD`/`EUR`. Курс вводит пользователь.
6. **Бэкап базы при каждом запуске и ежедневно в 04:00 (по `TZ`)** рядом с базой: `/data/backups` в Docker (`./data/backups` на хосте), `Documents/ColorCRM/backups` в локальной разработке. Хранить 30 последних обычных и 5 страховочных копий.
7. **PDF-документы не генерируются.** Самозанятый, чеки через «Мой налог».
8. **Налог — свойство проекта, не настройка.** `entity_type`: физлицо → 4%, юрлицо → 6%. Считается с поступлений, в карточке проекта и в финансах.
9. **Сроки — с режимом.** `deadline_mode` / `payment_mode`: `DATE` / `FLOATING` / `UNKNOWN`. Дата хранится только при `DATE`, иначе `NULL`; просрочка считается только для `DATE`.
10. **Одна шкала статусов.** `DISCUSSION` → `AWAITING_MATERIAL` → `IN_PROGRESS` → `REVIEW` → `REVISIONS` → `DELIVERY`. Отдельных этапов нет.
11. **Оплата — фикс или почасовая.** `billing_type` + `fixed_amount_minor` / `hourly_rate_minor`. В интерфейсе эта величина называется «Стоимость»: база + доплаты.
12. **Долг — только по заработанному.** В дебиторку попадают проекты от `IN_PROGRESS` и дальше, плюс завершённые с долгом (отменённые в архиве не учитываются).
13. **Клиентов как сущности нет.** Заказчик — необязательная строка `client_name` в проекте.
14. **Планирование раньше кода.** Сначала архитектура, потом реализация.
15. **Docker-only поставка.** Единственный способ продакшен-запуска — Docker Compose с multi-arch образом `ghcr.io/cracsant/colorcrm` (`linux/amd64`, `linux/arm64`). Портативная Windows-сборка полностью удалена в `v4.0.0`.
16. **Реальные данные — зона пользователя.** Рабочий `docker-compose.yml` с паролем и каталог `./data/` с реальной базой никогда не коммитятся в репозиторий и не трогаются при проверках. Проверки — на демо-данных в `.tmp-data` или во временном каталоге.
17. **Ветки и GitHub:** разработка ведётся в `dev`, стабильное состояние — `main` с тегами `vX.Y.Z`. На GitHub (`origin`: `https://github.com/cracsant/colorcrm`) публикуется только `main` и теги. При пуше тега `v*.*.*` GitHub Actions автоматически собирает и публикует multi-arch Docker-образ в `ghcr.io/cracsant/colorcrm`. Подробности — `docs/RELEASES.md`.

## Стек

| Слой | Технология |
|---|---|
| Фреймворк | Next.js 16, App Router, TypeScript (strict) |
| БД | SQLite, `better-sqlite3`, WAL |
| ORM | Drizzle ORM + drizzle-kit |
| Авторизация | `node:crypto` (HMAC-SHA256 + `timingSafeEqual`), Node.js `proxy.ts` + defense-in-depth |
| UI | Tailwind CSS, компоненты в стиле shadcn/ui, lucide-react, PWA-манифест |
| Таблицы | серверный рендер + фильтры через URL, без клиентской табличной библиотеки |
| Формы | нативные формы + Server Actions + zod |
| Даты и i18n | `date-fns` (`ru` / `en-US`), `TZ`, типизированный словарь `RU` / `EN` (`crm_locale` cookie) |
| Тесты | Vitest (чистые функции, бэкап/восстановление, авторизация, i18n) |
| Поставка | Multi-stage Docker (`node:26-trixie-slim`, non-root `1001:1001`), GHCR |

## Команды

```bash
npm run dev           # локальная разработка (без пароля, если не задан CRM_PASSWORD)
npm run build         # production-сборка (output: standalone)
npm run start         # запуск собранного приложения на 127.0.0.1
npm run verify        # полная проверка: typecheck + lint + test + build
npm run db:generate   # сгенерировать миграцию из schema.ts
npm run db:migrate    # применить миграции
npm run db:studio     # Drizzle Studio
npm run test          # Vitest
npm run backup        # ручной бэкап базы
npm run audit:exports # найти неиспользуемые экспорты
docker build -t colorcrm:local .  # локальная сборка Docker-образа
```

## Структура

```
src/
├── proxy.ts                # Node.js proxy: авторизация всех маршрутов и Server Actions
├── instrumentation.ts      # старт: .auth-secret, restore/backup, миграции, планировщик 04:00, SIGTERM
├── app/
│   ├── (app)/              # защищённые экраны: Сегодня, Проекты, Финансы, Часы, Настройки
│   ├── login/              # страница входа /login
│   ├── api/
│   │   ├── auth/           # /api/auth/login (rate-limit) и /api/auth/logout
│   │   ├── backup/         # /api/backup/download (снимок/копия .db) и /api/backup/import (валидация/превью)
│   │   ├── export/payments # экспорт CSV (защищён авторизацией, локализуется RU/EN)
│   │   └── health/         # /api/health (200 OK без данных, для Docker HEALTHCHECK)
│   ├── manifest.ts         # PWA-манифест (/manifest.webmanifest)
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── ui/                 # shadcn/ui (Linear / Grading Suite токены)
│   └── ...                 # доменные компоненты (в т.ч. MobileTabBar, LanguageSwitcher, LoginForm, LogoutButton)
├── lib/
│   ├── db/                 # подключение, PRAGMA, checkpoint/close, schema, migrate
│   ├── actions/            # Server Actions (все с assertActionAuth + zod + locale)
│   ├── i18n/               # типизированные словари RU/EN, LocaleProvider, server helpers
│   ├── queries/            # чтение данных
│   ├── validation/         # zod-схемы (локализованные RU/EN)
│   ├── auth.ts             # конфиг, .auth-secret, HMAC-токены, rate-limit, CSRF
│   ├── auth-server.ts      # серверные гарды для layout / actions / route handlers
│   ├── http.ts             # потоковое чтение тела запроса с жёстким лимитом байт
│   ├── backup.ts           # резервные копии и ротация (30 + 5)
│   ├── backup-scheduler.ts # ежедневный автобэкап в 04:00 по TZ
│   ├── backup-transfer.ts  # консистентный снимок для скачивания и 2-шаговый импорт .db
│   ├── restore.ts          # отложенное восстановление с проверкой quick_check
│   ├── money.ts            # минорные единицы, форматирование (RU/EN)
│   └── dates.ts            # ISO-даты, дедлайны (RU/EN)
drizzle/                    # SQL-миграции (копируются в Docker-образ)
docs/                       # документация (SELFHOST.md, ARCHITECTURE.md, DECISIONS.md и др.)
assets/icon/                # векторный мастер иконки
scripts/                    # audit-exports, backup, build-icons, migrate, seed
Dockerfile                  # multi-stage образ (node:26-trixie-slim, UID/GID 1001)
docker-compose.example.yml  # образец конфигурации для сервера
.github/workflows/
└── docker-publish.yml      # CI verify + multi-arch публикация в ghcr.io/cracsant/colorcrm
```

## Текущий этап

**Релиз v4.5.3 (патчи безопасности Node 26.15.1 / Next.js 16.5.3 и системный аудит кода)** поверх **v4.5.2**:
- **Безопасность и зависимости:** обновление **Next.js** и `eslint-config-next` до **`16.5.3`** (закрыт декабрьский security-релиз 16.5.2 — 8 advisories, включая `GHSA-88fg-wmqf-r2vf` и DoS в Image Optimization), отключение неиспользуемого `/_next/image` (`images: { unoptimized: true }`, удаление из исключений `proxy.ts` и `isPublicPath`), добавление `pull: true` в `.github/workflows/docker-publish.yml` для гарантированной пересборки на **Node.js `26.15.1+`** (`CVE-2026-143945`, CVSS 9.8), перенос `.next/cache → /tmp/next-cache` в `Dockerfile` (чистая работа при `read_only: true`), патчи `lucide-react` (`1.96.0`), `@types/react` (`19.3.4`), `prettier` (`3.10.3`), `tsx` (`4.23.16`) и явный `sharp` в `devDependencies` для `scripts/build-icons.mjs`.
- **Код, БД и полировка:** добавлен снимок `drizzle/meta/0005_snapshot.json` (0 расхождений в `drizzle-kit generate`), запрещена смена статуса архивных/завершённых проектов в `updateProject` и `ProjectDialog`, закрыта утечка суммы в `CloseProjectDialog` при `Shift+M` (`<Money />`), разделена очистка `.export-snapshot-*` (`clearExportSnapshots` только на старте) и staging импорта, локализованы ошибки в `restore-result.json` / `RestoreResultBanner`, выправлены мелочи i18n (`formatHours` в `TimeEntryDialog`, регистр месяцев в `YearSummary`), центрирование скелетонов (`mx-auto`), `scripts/seed.ts` и документация.
- **База v4.5.0–v4.5.2:** переход на Next.js 16 (`proxy.ts`), `node:26-trixie-slim`, `better-sqlite3@13.2.0`, аудит безопасности (`v4.5.1`), переработка «Сегодня» и палитра «90 / 10» (`v4.5.0`), дизайн-система **Linear / Grading Suite** и iOS PWA (`v4.4.0–v4.4.1`).

Что дальше — `TASKS.md` и `docs/ROADMAP.md`, журнал изменений — `docs/JOURNAL.md`.

## Куда смотреть

- Self-hosted развёртывание, Caddy, бэкапы и перенос с Windows — `docs/SELFHOST.md`
- Продукт и границы — `docs/PRODUCT.md`
- Архитектура и слои — `docs/ARCHITECTURE.md`
- Ветки, версии, Docker-релизы — `docs/RELEASES.md`
- Схема БД и формулы — `docs/DATA-MODEL.md`
- Экраны и токены — `docs/UI.md`
- Дорожная карта и backlog — `docs/ROADMAP.md`
- Соглашения по коду — `docs/CONVENTIONS.md`
- Проверки и тесты — `docs/QUALITY.md`
- Принятые решения — `docs/DECISIONS.md`
- Безопасность и аудит — `docs/SECURITY.md`
- Журнал изменений — `docs/JOURNAL.md`

## Стиль работы

- Двуязычный UI (`RU` по умолчанию / `EN`), вся документация и журналы — на русском; английские идентификаторы в коде.
- Сначала суть, потом детали. Без воды.
- Одна рекомендация с обоснованием вместо списка вариантов.
- Не добавлять зависимости и сервисы, которые не просили.
