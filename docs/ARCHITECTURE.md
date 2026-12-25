# Архитектура

## Общая картина

ColorCRM — self-hosted веб-приложение для одного владельца. Запускается в Docker Compose за reverse proxy (Caddy), доступно по HTTPS с ПК и мобильных устройств (PWA). Сторонних облаков, внешних API и телеметрии нет — все данные хранятся на сервере владельца.

```
┌─────────────────────────────────────────────────────────────┐
│  Linux-сервер                                                │
│                                                              │
│  [ПК / iOS / Android (PWA)]                                  │
│        │ HTTPS                                               │
│        ▼                                                     │
│  Caddy (TLS, HSTS, Host / X-Forwarded-Host / Proto / For)    │
│        │ 127.0.0.1:3000                                      │
│        ▼                                                     │
│  Docker container: ghcr.io/cracsant/colorcrm (non-root)      │
│  ├── node server.js (Next.js 16 standalone)                  │
│  ├── proxy.ts (Node.js runtime — проверка сессии)            │
│  ├── instrumentation.ts (бэкап, миграции, 04:00, SIGTERM)    │
│  └── volume ./data:/data                                     │
│        ├── crm.db (SQLite, WAL)                              │
│        ├── backups/crm-*.db (30 обычных + 5 страховочных)    │
│        └── .auth-secret (0600, автогенерируемый ключ)        │
└─────────────────────────────────────────────────────────────┘
```

- Контейнер публикует порт только на `127.0.0.1:3000`; внешний HTTPS-доступ обеспечивает Caddy.
- Все пользовательские файлы лежат в одном примонтированном каталоге `./data` (`/data` внутри контейнера).
- В локальной разработке (`npm run dev`) данные хранятся в `Documents/ColorCRM/`, а авторизация по умолчанию отключена, если не заданы `CRM_PASSWORD` / `CRM_REQUIRE_AUTH`.

## Слои

```
┌──────────────────────────────────────────────┐
│ Входная защита: Node.js proxy.ts             │
│   (сессия, fail-closed при мисконфиге)       │
└──────────────────┬───────────────────────────┘
                   ▼
┌──────────────────────────────────────────────┐
│ UI: React Server Components + Client         │
│     shadcn/ui, Tailwind, серверные таблицы   │
│     (layout.tsx повторно проверяет сессию)   │
└──────────────────┬───────────────────────────┘
                   │ Server Actions (мутации)
                   ▼
┌──────────────────────────────────────────────┐
│ Граница мутаций: assertActionAuth() + zod    │
└──────────────────┬───────────────────────────┘
                   ▼
┌──────────────────────────────────────────────┐
│ Доступ к данным: queries + Drizzle ORM       │
└──────────────────┬───────────────────────────┘
                   ▼
┌──────────────────────────────────────────────┐
│ SQLite (better-sqlite3, WAL, FK ON)          │
└──────────────────────────────────────────────┘
```

**Правила слоёв:**

- Компоненты не ходят в БД напрямую.
- Чтение — через `src/lib/queries/*` в Server Components.
- Запись — только через Server Actions в `src/lib/actions/*`.
- Каждая мутация проверяет авторизацию (`assertActionAuth`), валидируется zod-схемой и возвращает типизированный результат `{ ok: true } | { ok: false, error }`.
- Клиентские компоненты получают данные пропсами, не тянут их сами.

## Стек и обоснование

| Технология | Зачем |
|---|---|
| Next.js 16 (App Router, `standalone`) | Один проект на UI и серверную логику; Server Actions упрощают CRUD |
| TypeScript strict | Ошибки в деньгах и связях ловятся компилятором |
| SQLite + `better-sqlite3` | Один владелец → ноль администрирования БД, один файл в WAL-режиме |
| Drizzle ORM | Типы из схемы, автомиграции из `drizzle/` при старте контейнера |
| `node:crypto` (HMAC-SHA256) | Однопользовательская авторизация без новых зависимостей и таблиц пользователей |
| Tailwind + компоненты в стиле shadcn/ui | Аккуратная нейтрально-графитовая вёрстка без тяжёлого UI-кита |
| Серверные таблицы + URL-фильтры | Простые списки без клиентского состояния и табличной библиотеки |
| Нативные формы + Server Actions + zod | Единая валидация на сервере, минимум зависимостей |
| date-fns | Даты, интервалы, локали `ru` / `en-US`, учёт `TZ` |
| Vitest | Тесты чистых функций, бэкапов, восстановления и авторизации |
| Docker (multi-stage `node:26-trixie-slim`) | Воспроизводимая multi-arch поставка (`amd64`/`arm64`) без root |

## Структура проекта

```
crm/
├── src/
│   ├── proxy.ts                      # Node.js proxy: авторизация маршрутов, API, Server Actions
│   ├── instrumentation.ts            # Старт: .auth-secret, restore/backup, миграции, 04:00, SIGTERM
│   ├── app/
│   │   ├── (app)/
│   │   │   ├── layout.tsx            # requirePageAuth() + AppShell
│   │   │   ├── page.tsx              # Сегодня
│   │   │   ├── projects/
│   │   │   │   ├── page.tsx          # список / канбан
│   │   │   │   └── [id]/page.tsx     # карточка проекта
│   │   │   ├── finance/
│   │   │   ├── time/
│   │   │   └── settings/
│   │   ├── login/page.tsx            # Страница входа /login
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   │   ├── login/route.ts    # Вход + in-memory rate-limit по IP
│   │   │   │   ├── logout/route.ts   # Выход (очистка cookie)
│   │   │   │   ├── check/route.ts    # Проверка активной сессии для клиента
│   │   │   │   └── revoke-all/       # Ротация .auth-secret («Выйти везде»)
│   │   │   ├── backup/download/      # Скачивание снимка текущей БД или копии из /data/backups
│   │   │   ├── backup/import/        # Валидация и staging загруженного .db (предпросмотр)
│   │   │   ├── export/payments/      # Экспорт CSV платежей (защищён авторизацией, RU/EN)
│   │   │   ├── export/projects/      # Экспорт CSV проектов (защищён авторизацией, RU/EN)
│   │   │   └── health/route.ts       # 200 OK без данных (для Docker HEALTHCHECK)
│   │   ├── manifest.ts               # PWA-манифест (/manifest.webmanifest)
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                       # Базовые UI-компоненты
│   │   ├── forms/                    # Диалоги создания и редактирования
│   │   └── ...                       # Доменные компоненты (MobileTabBar, GlobalSearch, LanguageSwitcher и др.)
│   └── lib/
│       ├── db/                       # Подключение, PRAGMA, checkpoint/close, schema, migrate
│       ├── actions/                  # Server Actions (все с assertActionAuth + zod + locale)
│       ├── i18n/                     # Типизированные словари RU/EN, LocaleProvider (useTodayIso)
│       ├── queries/                  # Серверные выборки
│       ├── validation/               # zod-схемы (RU/EN)
│       ├── auth.ts                   # Конфиг, .auth-secret, HMAC-токены, rate-limit, CSRF
│       ├── auth-server.ts            # Гарды для layout, Server Actions и route handlers
│       ├── http.ts                   # Потоковое чтение тела с жёстким лимитом байт
│       ├── backup.ts                 # Резервные копии и ротация (30 + 5)
│       ├── backup-scheduler.ts       # Ежедневный автобэкап в 04:00 по TZ
│       ├── backup-transfer.ts        # Консистентный экспорт снимка и 2-шаговый импорт .db
│       ├── restore.ts                # Отложенное восстановление с проверкой quick_check
│       ├── search.ts                 # Многословный поиск, ранжирование, сниппеты, подсветка
│       ├── project-options.ts        # Общие типы и фильтрация опций проектов (сервер + клиент)
│       ├── sorting.ts                # Чистые функции сортировки таблицы проектов
│       ├── dashboard-logic.ts        # Группировка экрана «Сегодня» и сортировка дебиторки
│       ├── money.ts                  # Минорные единицы, форматирование (RU/EN)
│       ├── dates.ts                  # ISO-даты, дедлайны (RU/EN)
│       └── derived.ts                # Вычисляемые показатели (долг, налог, итоги года)
├── drizzle/                          # SQL-миграции (копируются в Docker-образ)
├── docs/                             # Документация
├── assets/icon/                      # Векторный мастер иконки
├── scripts/                          # audit-exports, backup, build-icons, migrate, seed
├── Dockerfile                        # Multi-stage образ (node:26-trixie-slim, non-root, a+rX /app)
├── docker-compose.example.yml        # Образец конфигурации для сервера (user: "1000:1000")
├── .github/
│   ├── workflows/
│   │   ├── ci.yml                    # CI format:check + verify на push в main и PR
│   │   └── docker-publish.yml        # CI verify + multi-arch публикация в ghcr.io
│   └── dependabot.yml                # Еженедельные проверки обновлений
├── AGENTS.md
├── LICENSE
├── TASKS.md
└── package.json
```

## Работа с деньгами

**Единственный допустимый формат хранения — целые минорные единицы.**

```ts
// ₽1 500,50 → 150050
type Minor = number; // integer

toMinor("1500.50")        // 150050
formatMoney(150050, "RUB") // "1 500,50 ₽"
```

- Ввод пользователя парсится строкой, не через `parseFloat` напрямую.
- Округление — только на границе ввода, `Math.round`.
- Все суммы в БД — `INTEGER`.

## Работа с датами и часовым поясом

- Даты без времени (дедлайн, дата платежа, дата часов) — `TEXT` в формате `YYYY-MM-DD`.
- Метки создания/изменения — `INTEGER` Unix ms.
- В Docker-образ установлен пакет `tzdata`; локальный часовой пояс задаётся через `TZ` в `docker-compose.yml` (например, `TZ=Europe/Moscow`).
- «Сегодня», просрочки, границы месяцев и ежедневный бэкап в 04:00 работают по времени `TZ`.

## Мультивалютность

- У проекта одна валюта договора.
- Платёж по умолчанию в валюте проекта; платёж в другой валюте требует явного курса к валюте проекта.
- Долг проекта — в валюте проекта. Дашборд и финансы показывают итоги раздельно по валютам.

Подробные формулы — в [DATA-MODEL.md](DATA-MODEL.md).

## Авторизация

- Реализована на встроенном `node:crypto` без новых зависимостей и без таблицы пользователей (`src/lib/auth.ts`, `src/lib/auth-server.ts`, `src/proxy.ts`).
- `Dockerfile` задаёт `CRM_REQUIRE_AUTH=true` и `CRM_DATA_DIR=/data` по умолчанию. Если `CRM_PASSWORD` не задан — сервер блокирует все маршруты (кроме `/api/health`) со статусом `503` и пишет причину в лог.
- Ключ подписи cookie вычисляется через HMAC от `/data/.auth-secret` (автогенерируется с правами `0600`) и текущих `CRM_USERNAME` / `CRM_PASSWORD`: смена пароля или удаление `.auth-secret` немедленно аннулирует все выданные сессии.
- Эшелонированная защита: Node.js `proxy.ts` + повторные проверки в `(app)/layout.tsx`, во всех Server Actions и во всех защищённых API (`/api/export/payments`, `/api/backup/download`, `/api/backup/import`).

Подробности модели угроз — в [SECURITY.md](SECURITY.md).

## Бэкапы, восстановление и SIGTERM

- **Автобэкап при старте и ежедневно в 04:00 (по `TZ`):** `sqlite.backup()` → `/data/backups/crm-YYYY-MM-DD_HH-mm-ss-SSS.db`. Ротация: 30 последних обычных и 5 страховочных копий `crm-before-restore-*`.
- **Корректная остановка (`SIGTERM` / `SIGINT`):** при `docker compose down` или обновлении образа `instrumentation.ts` перехватывает сигнал, выполняет `PRAGMA wal_checkpoint(TRUNCATE)` и закрывает соединение на выходе процесса — все данные гарантированно сброшены в основной файл `crm.db`.
- **Восстановление и импорт `.db` в UI:** интерфейс заказывает копию (`restore-pending.db` + `restore-request.json`) — либо из существующих бэкапов, либо после двухшаговой загрузки и проверки внешнего `.db` (`POST /api/backup/import` → staging + `PRAGMA quick_check` + предпросмотр записей → `confirmDatabaseImport`). После подтверждения сервер в production через 500 мс закрывает БД и выходит (`process.exit(0)`). Благодаря `restart: unless-stopped` Docker перезапускает контейнер за 2–3 секунды; на старте `applyPendingRestore()` проверяет целостность (`PRAGMA quick_check`), снимает страховочную копию, удаляет старые `-wal`/`-shm` и атомарно подменяет `crm.db` до открытия соединения, затем `runMigrations()` обновляет схему при импорте старой версии. UI опрашивает `/api/health` и перезагружает страницу автоматически.
- **Скачивание базы из UI:** `GET /api/backup/download` снимает свежий однофайловый снимок через `sqlite.backup()` (с полным включением WAL) во временный файл, отдаёт его браузеру и сразу удаляет временный файл; с параметром `?name=` отдаёт выбранную копию из `/data/backups/` после проверки `isBackupName`.

## Обработка ошибок

- Server Actions не бросают исключения наружу, а возвращают `{ ok: false, error }`.
- Неожиданные ошибки логируются в консоль контейнера и показываются toast-ом.
- Ошибки валидации привязаны к полям формы.

## Что сознательно не делаем

- Не переезжаем на PostgreSQL — для одного владельца SQLite в WAL-режиме проще, быстрее и надёжнее в эксплуатации.
- Не вводим таблицу пользователей, роли и регистрацию — это личный инструмент одного владельца.
- Не добавляем состояние-менеджер (Redux/Zustand) — хватает серверных данных и локального состояния форм.
- Не генерируем PDF-документы — чеки выставляются через «Мой налог».
