# Безопасность

Начиная с **v4.0.0**, ColorCRM работает как self-hosted Docker-приложение за reverse proxy (Caddy) с доступом по HTTPS с ПК и мобильных устройств. Владелец по-прежнему один, сторонних облаков и телеметрии нет, а периметр расширился до интернета — поэтому добавлена однопользовательская авторизация с эшелонированной защитой.

Последний аудит: **2026-12-26, v4.7.0**.

---

## Модель угроз

| Что защищаем | От кого | Как |
|---|---|---|
| Доступ к CRM, экспорт и мутации | Посторонние в интернете | Однопользовательская авторизация (`CRM_USERNAME` + `CRM_PASSWORD` / `CRM_PASSWORD_FILE`), Node.js `proxy.ts` + гарды в `layout.tsx`, Server Actions и всех защищённых API (`/api/export/*`, `/api/backup/*`, `/api/auth/check`, `/api/auth/revoke-all`) |
| Подбор пароля | Автоматический перебор на `/login` | In-memory rate-limit по реальному IP (крайний правый `X-Forwarded-For` с приоритетом над `X-Real-Ip` — защита от подмены за Caddy; 5 ошибок за 15 мин → 5 мин, приоритет сохранения заблокированных) + глобальный лимит (25 ошибок → 5 мин), SHA-256 + `crypto.timingSafeEqual`, потоковый лимит тела запроса (`readRequestBufferWithLimit`, в т.ч. для `Transfer-Encoding: chunked`) и лимиты полей |
| Случайный «голый» запуск | Ошибка конфигурации на сервере | `CRM_REQUIRE_AUTH=true` зашито в `Dockerfile`; без `CRM_PASSWORD` / `CRM_PASSWORD_FILE` сервер закрывает все маршруты (HTTP 503 со строгим CSP и защитными заголовками) и логирует ошибку |
| Перехват, CSRF и подмена сессии | Сеть, XSS, CSRF, смена пароля | `HttpOnly; SameSite=Lax; Secure` (при HTTPS), HMAC-SHA256 с привязкой к `/data/.auth-secret` (`0600`) и текущим логину/паролю, `isSameOriginRequest()` (`Sec-Fetch-Site` + `Origin` + `Referer`-фолбек) на auth/import API, ротация секрета из UI («Выйти везде») |
| Деньги и проекты | Ошибки ввода, переполнение | Целые минорные единицы, границы `MAX_AMOUNT_MINOR` / `MAX_HOURS_PER_ENTRY` / `MAX_FX_RATE`, zod-лимиты длин и верхние границы чисел |
| База данных | Потеря файла, сбой при остановке | Бэкап при старте и в 04:00 по `TZ`, `SIGTERM` → `wal_checkpoint(TRUNCATE)` + `close()`, `PRAGMA quick_check` и страховочная копия перед восстановлением, права `0600` на БД и копии |
| Файлы и контейнер | Path traversal, эскалация прав | Белый список имён копий (`isBackupName`), non-root в Docker (`1000:1000`), `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, порт только на `127.0.0.1:3000` |
| Интерфейс и редиректы | XSS, clickjacking, open redirect | Строгий CSP, `X-Frame-Options: DENY`, `sanitizeNextPath()`, относительный `Location` в `proxy.ts`, React-экранирование, отсутствие `dangerouslySetInnerHTML` |

**Вне области:** защита от скомпрометированного root-доступа на самом сервере, многопользовательские роли (один владелец).

---

## Что сделано

### Авторизация и управление сессиями (`src/lib/auth.ts`, `src/lib/auth-server.ts`, `src/proxy.ts`)

- **Без новых зависимостей и таблиц пользователей:** вся криптография на встроенном `node:crypto`.
- **Fail-closed по умолчанию в Docker:** `CRM_REQUIRE_AUTH=true` зашито в `Dockerfile`. Если `CRM_PASSWORD` не задан (или состоит из пробелов), доступ закрыт на всех маршрутах (кроме `/api/health`) со статусом `503`.
- **Секрет подписи `/data/.auth-secret`:** генерируется автоматически (`crypto.randomBytes(32)`), сохраняется с правами `0600` атомарно (`flag: "wx"`). Читается с диска без вечного кэширования — удаление файла или нажатие «Выйти везде, кроме этого браузера» (`POST /api/auth/revoke-all` → `rotateAuthSecret()`) немедленно разлогинивает другие устройства.
- **Привязка ключа к учётным данным:** ключ HMAC вычисляется от `.auth-secret`, `CRM_USERNAME` и `CRM_PASSWORD` (или `CRM_PASSWORD_FILE`). Смена логина или пароля в `docker-compose.yml` автоматически аннулирует все старые cookie.
- **Сравнение за постоянное время:** логин и пароль хешируются SHA-256 и сравниваются через `crypto.timingSafeEqual` без короткого замыкания; при ошибке возвращается единое сообщение «Неверный логин или пароль».
- **Rate-limit:** `LoginRateLimiter` по клиентскому IP (крайний правый элемент `X-Forwarded-For` с приоритетом над `X-Real-Ip`, чтобы за Caddy нельзя было обойти лимит подменой заголовка `X-Real-Ip`) ограничивает 5 неудачными попытками за 15 минут (плюс глобальный лимит 25 попыток за 15 мин с любых IP), далее блокирует на 5 минут с заголовком `Retry-After` (HTTP 429). Память ограничена (`maxKeys = 1000`), при вытеснении активно заблокированные IP сохраняются.
- **Эшелонированная защита (defense-in-depth):**
  1. `src/proxy.ts` (Node.js runtime) защищает все страницы, `/api/*` и Server Actions (кроме `/api/health`, `/login`, `/api/auth/*`, `/manifest.webmanifest` и статики `_next/static`, иконок). Все прямые ответы `proxy.ts` (`503` / `401` / `307`) выставляют `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` (а страница `503` — строгий CSP).
  2. `src/app/(app)/layout.tsx` повторно проверяет сессию через `requirePageAuth()`.
  3. Каждый Server Action в `src/lib/actions/*.ts` вызывает `assertActionAuth()` до работы с БД; клиент при истечении сессии проверяет `/api/auth/check` и перенаправляет на `/login`.
  4. `src/app/api/export/payments/route.ts`, `src/app/api/export/projects/route.ts`, `src/app/api/backup/download/route.ts`, `src/app/api/backup/import/route.ts`, `src/app/api/auth/check/route.ts` и `src/app/api/auth/revoke-all/route.ts` повторно проверяют `getServerAuthStatus()`.
- **Защита от CSRF, потоковых DoS и open-redirect:** мутирующие auth/import API проверяют `isSameOriginRequest()` (`Sec-Fetch-Site` + `Origin` + `Referer`-фолбек), чтение тела в `/api/auth/login` (4 КБ) и `/api/backup/import` (51 МБ) ограничено потоковым `readRequestBufferWithLimit()` (`src/lib/http.ts`), который отсекает переполнение и при `Transfer-Encoding: chunked`; параметр `?next=` на `/login` проходит через `sanitizeNextPath()`, а `proxy.ts` всегда отдаёт относительный `Location: /login` без доверия к `X-Forwarded-Host`. Неиспользуемый оптимизатор `/_next/image` отключён (`images: { unoptimized: true }`) и закрыт авторизацией в `proxy.ts`. Параметр `?currency=` в API и фильтрах валидируется через `isCurrency()`, ссылки в заметках проверяются через `new URL()` (`http:`/`https:`).

### Деньги не могут стать `REAL`

SQLite хранит `INTEGER` как 64-битное число, но за пределами 2^53 JS не может представить его точно. Защита в `src/lib/money.ts`:
- `MAX_AMOUNT_MINOR` = 10¹² копеек (10 млрд рублей);
- `MAX_HOURS_PER_ENTRY` = 1000, `MAX_PROJECT_HOURS` = 50 000;
- `MAX_FX_RATE` = 1000;
- `toMinor()` отклоняет значения за пределами потолка через `isValidMinor()` (`Number.isSafeInteger` и `|n| <= MAX_AMOUNT_MINOR`).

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
- `isBackupName()` в `src/lib/restore.ts` допускает только имена `[A-Za-z0-9][A-Za-z0-9._-]*.db` без `..` (применяется и при восстановлении, и при скачивании через `GET /api/backup/download?name=...`), а `download` дополнительно отклоняет симлинки и каталоги (`lstatSync().isFile()`) и применяет backpressure на потоке чтения.
- Консистентный снимок для скачивания (`createLiveDatabaseSnapshot()`) создаётся внутри `CRM_DATA_DIR` (`.export-snapshot-<uuid>.db`, не в `/tmp`) с предсозданием прав `0600` до копирования, а зависшие снимки подчищаются на старте через `clearExportSnapshots()` (независимо от `clearImportStaging()`). Аналогично `backupDatabase()` и `copyCurrentDatabase()` предсоздают целевой файл с правами `0600` до записи `sqlite.backup()`.
- Импорт через `POST /api/backup/import` (`src/lib/backup-transfer.ts`) отсекает запросы больше 50 МБ потоково (и по `Content-Length`, и при `chunked`), проверяет расширение `.db` и заголовок `"SQLite format 3\0"`, инспектирует staging-файл (`0600`, метаданные тоже `0600`) в режиме `readonly` с `PRAGMA query_only = ON` и `PRAGMA trusted_schema = OFF` (`PRAGMA quick_check`, обязательные колонки таблицы `projects`, `PRAGMA foreign_key_check`, наличие непустой `__drizzle_migrations`, защита от баз более новой версии — те же PRAGMA выставлены в `verifyDatabaseFile()` при восстановлении), требует явный одноразовый токен (`timingSafeEqual`, TTL 30 мин) и подтверждение словом; зависший staging очищается при отмене и на старте.
- Файлы базы и резервных копий сохраняются с правами `0600`, а скачивание через `/api/backup/download` идёт потоком с заголовком `Cache-Control: no-store`.
- `escapeCsv()` в `src/lib/csv.ts` защищает экспорт от CSV-инъекций формул (`=`, `+`, `-`, `@`, `\t`, `\r`), а сам `/api/export/payments` отдаётся с `Cache-Control: no-store`.

---

## Зависимости

Состояние на 2026-12-26 (`v4.7.0`):

| Пакет | Версия | Статус |
|---|---|---|
| next | 16.5.3 | Актуальный Active LTS; закрыт декабрьский security-релиз 16.5.2 (8 advisories); **0 уязвимостей** в `npm audit --omit=dev`; `/_next/image` отключён |
| react / react-dom | 19.3.1 | Без известных критических уязвимостей |
| better-sqlite3 | 13.2.0 | Встроенный SQLite `3.54.1`, безопасное определение `musl` через `/proc/self/maps`; без известных уязвимостей |
| drizzle-orm | 0.45.4 | Без известных уязвимостей |
| Базовый Docker-образ | `node:26-trixie-slim` (`pull: true`) | Node.js `26.15.1+` Active LTS (патч `CVE-2026-143945`, поддержка до апреля 2029) + Debian 13 Trixie |
| dev-зависимости | актуальные | `npm audit` отмечает только dev-инструмент `drizzle-kit` (`esbuild <=0.24.2`, в Docker-рантайм не попадает) |
| Новые runtime-зависимости в ветке v4 | **0** | Авторизация, потоковые лимиты, i18n и планировщик на встроенных модулях Node.js |

---

## Проверки в репозитории

| Команда | Что проверяет |
|---|---|
| `npm run verify` | Типы (`tsc`), линт (`eslint`), unit-тесты (`vitest`), production-сборка (`next build`) |
| `npm run format:check` | Проверка единого форматирования и окончаний строк `LF` (`prettier`) |
| `npm run audit:exports` | Неиспользуемые экспорты (0 мёртвых прод-экспортов) |
| `npm audit --omit=dev` | Уязвимости в рантайм-зависимостях |

---

## Правила для будущих изменений

1. **Любой новый Server Action или API-маршрут** обязан вызывать `assertActionAuth()` / `getServerAuthStatus()` (кроме явно публичных вроде `/api/health`).
2. **Любая новая денежная величина** проходит через `toMinor()` / `isValidMinor()`.
3. **Новые файловые операции с именем из запроса** — сначала белый список, потом склейка.
4. **Никаких сторонних CDN, аналитики и облачных API** — ADR-017.
5. **Перед релизом** — сверять advisories Next.js и React и прогонять чеклист Docker-проверки.
