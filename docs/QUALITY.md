# Качество и проверки

## Принцип

Проверки должны ловить ошибки **до** того, как они попадут в деньги. Поэтому упор — на типы, валидацию и тесты расчётов, а не на красивый отчёт.

## Уровни проверок

| № | Уровень | Инструмент | Что ловит |
|---|---|---|---|
| 1 | Типы | `tsc --noEmit`, TypeScript strict | Ошибки в связях, полях, суммах |
| 2 | Линт | ESLint + Prettier | Плохой код, забытые импорты, стиль |
| 3 | Юнит-тесты | Vitest | Ошибки в расчётах денег, дат, долгов, бэкапов и авторизации |
| 4 | Схема БД | Миграции, `PRAGMA foreign_keys` | Битые связи, потерянные поля |
| 5 | Валидация | zod на границе | Мусор на входе |
| 6 | Сборка | `next build` + `docker build` | Ошибки production-сборки и Docker-образа |
| 7 | Живой Docker-прогон | `docker compose up -d` | Авторизация, SIGTERM, восстановление, reverse proxy, миграция БД |

## Команды

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # ESLint
npm run format:check  # Prettier --check
npm run test          # Vitest (один прогон)
npm run test:watch    # Vitest в watch-режиме
npm run build         # production-сборка
npm run verify        # typecheck + lint + test + build
npm run audit:exports # поиск неиспользуемых экспортов
```

**`npm run verify` — обязательный гейт перед коммитом и публикацией.**

## Что обязательно покрыто тестами

### `money.ts`

- `toMinor("1500.50")` → `150050`, `toMinor("0")` → `0`, отрицательные суммы, разделители точка и запятая, пробелы и пустая строка → ошибка
- `formatMoney` для RUB / USD / EUR, скрытие нулевых копеек
- границы сумм (`MAX_AMOUNT_MINOR`, `MAX_HOURS_PER_ENTRY`, `MAX_FX_RATE`), точность произведений

### `dates.ts`

- «сегодня» без времени, `daysUntil`, `shiftMonthIso`, `formatDateSmart`, `formatTodayHeader`, склонения `plural*` (RU и EN)

### `derived.ts`

- база проекта: фикс и ставка × часы, дробные часы
- заработано = база + доплаты; полная/частичная/без оплат/переплата
- платёж в другой валюте с курсом; просрочка; дебиторка (от «В работе» и завершённые с долгом, без отменённых)
- налог НПД: 4% / 6%, годовая сводка `yearTotals`

### `sorting.ts`

- сортировка по всем колонкам, пустые значения в конец, группировка по валютам, стабильный порядок

### `validation/*`

- обязательные поля, лимиты длин строк, календарная проверка ISO-дат (`2026-02-30` отклоняется), режимы сроков

### `backup.ts`, `backup-scheduler.ts`, `backup-transfer.ts`, `restore.ts`, `csv.ts`

- `backup.test.ts` — создание бэкапа во временной папке, ротация (`MAX_BACKUPS`), сортировка списка
- `backup-scheduler.test.ts` — расчёт времени до следующего запуска в 04:00 (до, ровно и после целевого часа)
- `backup-transfer.test.ts` — проверка заголовка SQLite, отбраковка невалидных/чужих/более новых баз, предпросмотр старых и актуальных баз, проверка токена и полный цикл импорта через `applyPendingRestore`
- `restore.test.ts` — заказ восстановления, проверка имени файла (защита от path traversal), отмена и применение на временной базе
- `csv.test.ts` — экранирование запятых, кавычек, переносов строк и формул Excel (`=`, `+`, `-`, `@`)

### `auth.ts` и `http.ts`

- `auth.test.ts` — режимы конфига (`disabled` / `misconfigured` / `enabled`), `verifyCredentials` (с логином и без), генерация `.auth-secret` с правами `0600`, подпись и проверка cookie, отказ на просроченных и подделанных токенах, автосброс при смене `CRM_PASSWORD` / `CRM_USERNAME` и при удалении `.auth-secret`, `LoginRateLimiter`, `sanitizeNextPath` (защита от open redirect), `isSecureRequest`, `extractClientIp` (приоритет крайнего правого `X-Forwarded-For` над `X-Real-Ip`), `isSameOriginRequest` (`Sec-Fetch-Site`, `Origin`, `Referer`), `isPublicPath`
- `http.test.ts` — потоковое чтение тела с жёстким лимитом `readRequestBufferWithLimit` (отказ по `Content-Length` и по `Transfer-Encoding: chunked`)

### `dashboard-logic.ts`, `search.ts` и `i18n/`

- `dashboard-logic.test.ts` — группировка экрана «Сегодня» без дублей, разведение статуса `DELIVERY` по долгу, исключение небиллинговых проектов из просрочек оплаты, умная сортировка дебиторки `sortDebtors`
- `search.test.ts` — токенизация, многословный поиск по названию/заказчику/заметкам, ранжирование (Активные → Завершённые → Архив; префикс → название → заказчик → заметки), сниппеты и подсветка совпадений
- `i18n.test.ts` — паритет ключей `RU` / `EN`, проверка отсутствия кириллицы в английском словаре и корректное вложенное цитирование (`«… „…“»` / `“…”`)

## Тестовая база

- Тестовые модули: `money`, `dates`, `derived`, `dashboard-logic`, `search`, `sorting`, `project-options`, `validation`, `backup`, `backup-scheduler`, `backup-transfer`, `csv`, `restore`, `auth`, `http`, `i18n`.
- Чистые функции в БД не ходят.
- Тесты бэкапов, восстановления и авторизации работают только во временных каталогах и удаляют их за собой.
- Рабочая база (`./data/crm.db` или `Documents/ColorCRM/crm.db`) в тестах не участвует никогда.

## CI

В репозитории настроены два workflow в `.github/workflows/`:
- `ci.yml` — на каждый `push` в `main` и `pull_request` прогоняет `npm run format:check` и `npm run verify`;
- `docker-publish.yml` — при пуше тега `v*.*.*` (или ручном `workflow_dispatch`) прогоняет `npm run format:check` и `npm run verify`, после чего собирает multi-arch Docker-образ (`linux/amd64`, `linux/arm64`) и публикует в `ghcr.io/cracsant/colorcrm`.

## Чек-лист перед релизом

- [ ] `npm run verify` и `npm run audit:exports` зелёные
- [ ] `docker build` собирает multi-stage образ без ошибок
- [ ] старт контейнера на чистом `./data` под `user: "1000:1000"` без `sudo chown` (и совместимость с дефолтным `1001:1001`)
- [ ] `GET /api/health` → `200 OK` без авторизации
- [ ] защищённые маршруты (`/`, `/api/export/payments`, `/api/backup/*`, Server Actions) без cookie → редирект / `401`
- [ ] `/login`: неверный пароль, rate-limit (429), вход, сохранение сессии после `docker compose restart`, автосброс после смены `CRM_PASSWORD` и удаления `.auth-secret`
- [ ] мисконфиг: запуск без `CRM_PASSWORD` при `CRM_REQUIRE_AUTH=true` → `503` и понятная запись в лог
- [ ] `docker compose down` → `SIGTERM` + `wal_checkpoint(TRUNCATE)` (данные в `crm.db`, без хвоста WAL)
- [ ] скачивание текущей базы (`GET /api/backup/download`) и копии (`?name=...`), защита от path traversal (`400`)
- [ ] двухшаговый импорт `.db` (`POST /api/backup/import` → предпросмотр → подтверждение) и восстановление из бэкапа с автоперезапуском контейнера
- [ ] мобильная ширина (`375–430 px`): `scrollWidth === clientWidth` (0 px переполнения) на всех экранах
- [ ] работа за reverse proxy (`X-Forwarded-Host`, `X-Forwarded-Proto`) и Server Actions
- [ ] `README.md`, `docs/SELFHOST.md`, `AGENTS.md`, `docs/SECURITY.md` и `docs/JOURNAL.md` актуальны

## Аудит репозитория

```bash
npm run audit:exports   # мёртвые экспорты: файл :: имя
npm audit --omit=dev    # уязвимости в рантайм-зависимостях
```

- `audit:exports` ищет экспорты, которые не используются за пределами своего файла. Часть вывода — типы, используемые в тестах или внутри файла.
- CSV-экспорт экранирует формулы: ячейки, начинающиеся с `=`, `+`, `-`, `@`, получают апостроф.
- `scripts/seed.ts` отказывается работать без `CRM_DATA_DIR` / `CRM_DB_PATH`: демо-данные не могут случайно попасть в рабочую базу.
