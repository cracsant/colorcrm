# Журнал изменений

Краткая хронология релизов и ключевых технических изменений проекта.

---

## v4.7.0 (2026-12-26) — Мобильный канбан, экспорт проектов CSV, оптимизация и полировка UI (M24)

**Задача.** Улучшить мобильный канбан, закрыть найденные при аудите баги и узкие места рендера, добавить экспорт проектов в CSV и декомпозировать 4 крупнейшие страницы приложения.

**Что сделано:**
- **Мобильный канбан (`src/components/projects-kanban.tsx`):**
  - Full-bleed `snap-center` карусель (`-mx-4 px-4 gap-3`, ширина колонки `w-[calc(100%-16px)]`, скрытый скроллбар на `< sm`): первый столбец выровнен по левой сетке с аккуратным намёком на 2-й справа, средние колонки строго по центру с симметричным выглядыванием соседних, последний столбец выровнен по правой сетке.
  - Добавлена компактная верхняя полоса колонок-пиллов (`sm:hidden`) со счётчиками, синхронизацией при свайпе и плавным переходом к любой колонке в 1 тап.
- **Исправления багов:**
  - `getTime()` (`src/lib/queries/time.ts`): суммирование часов по проектам переведено на `hoursTotal()` — устранён float-дрейф (`0.1 + 0.2`).
  - `parseMonthIso()` и `parseYearParam()` (`src/lib/dates.ts`): строгая валидация `?month=` / `?year=` на `/finance`, `/time` и `/api/export/payments`.
  - `TopBar` и `ProjectMoreMenu`: закрытие выпадающих меню переведено с `mousedown` на `pointerdown` (надёжно на iOS Safari).
  - `ProjectStatusBar`: год форматирования берётся из `useTodayIso()` (исключён hydration mismatch при разнице часовых поясов).
  - `/login`: `my-auto` вместо `justify-center` на `flex overflow-y-auto` (верх формы не обрезается на низких экранах и при открытой мобильной клавиатуре).
  - Fallback-опции `PaymentDialog` передают `earnedMinor` через общий `appendProjectOptionIfMissing()`.
- **Функциональные и визуальные доработки:**
  - Новый защищённый эндпоинт `GET /api/export/projects` и кнопка «Экспорт CSV» на `/projects` (учитывает вкладку, фильтры, сортировку и язык `RU/EN`).
  - Контекстные кнопки `+ Часы` в шапке `/time` и `+ Платёж` в шапке `/finance` (подставляют дату выбранного месяца и активные фильтры).
  - Сводка состояния бэкапов в «Настройках» (количество, общий размер, время последней копии и предупреждение при возрасте > 48 ч).
  - Единый `<Select>` с SVG-стрелкой Lucide (`.select-chevron`), контрастный трек прогресс-баров (`bg-surface-3`) на `/time` и в `YearSummary`, вертикальная акцентная полоска в `AppSidebar`, убран дубль `CloseProjectDialog` в шапке карточки на «Сдаче», KPI «Ждут оплаты» на «Сегодня» ведёт к `#awaiting-payment` (а «К получению» — целиком к `/finance#debtors`), полоса «Требует внимания» сворачивается (`CollapsibleList limit={6}`).
- **Оптимизация и структура кода:**
  - Убрана 3-кратная сериализация списков проектов в `AppLayout → AppShell` (фильтрация через `src/lib/project-options.ts` и `useMemo`).
  - Единый чистый `computeProjectMetrics()` в `src/lib/derived.ts`, кэширование `getAllExtrasCached()` / `getAllTimeEntriesCached()`, обход `journal` в `getFinance()` и разделение запросов по вкладкам в `finance/page.tsx`.
  - Декомпозированы `page.tsx`, `projects/page.tsx`, `projects/[id]/page.tsx` и `finance/page.tsx` на компактные серверные `_components/`.
- **Тесты:** добавлен `src/lib/project-options.test.ts`, расширены `dates.test.ts` и `derived.test.ts`.

**Проверки:** `npm run format:check`, `npm run verify`, `npm run audit:exports`, `npm audit --omit=dev` (0 уязвимостей), локальный Docker `--read-only` контейнер с живым браузерным QA (Desktop + Mobile `390×844` канбан, RU + EN).

---

## v4.6.1 (2026-12-26) — Гигиена репозитория, `AGENTS.md`, Docker Compose и CI

**Задача.** Упорядочить структуру и документацию репозитория, убрать устаревшие статические файлы, защитить развёртывание Docker от молчаливого создания `./data` под `root` и усилить CI.

**Что сделано:**
- **Агентский контекст и документация:**
  - `CLAUDE.md` заменён на кросс-агентный стандарт `AGENTS.md` (без дублирования версионного лога), обновлены ссылки в `.dockerignore`, `README.md`, `docs/ARCHITECTURE.md` и `docs/QUALITY.md`.
  - Актуализированы `docs/SECURITY.md`, `docs/ARCHITECTURE.md`, `docs/UI.md`, `docs/PRODUCT.md`, `docs/CONVENTIONS.md`, `docs/DECISIONS.md`, `docs/RELEASES.md`, `docs/ROADMAP.md` и сокращён `TASKS.md` (без дублирования архива M1–M22).
- **Docker Compose и права `./data`:**
  - В `docker-compose.example.yml`, `docs/SELFHOST.md` и `README.md` переведён `volumes` на long-синтаксис с `bind: { create_host_path: false }` — Docker больше не создаст `./data` от `root:root`, если каталог забыли создать заранее; в `docs/SELFHOST.md` явно разделены варианты домашней папки (`~/colorcrm`) и `/srv/colorcrm` с `sudo chown -R 1000:1000`.
- **Чистка, окончания строк и CI:**
  - Удалены неиспользуемые статические дубли `public/ColorCRM.ico` и `public/ColorCRM.svg` (вместе с упоминаниями в `scripts/build-icons.mjs` и `PUBLIC_EXACT_PATHS` в `src/lib/auth.ts`).
  - Закреплены единые окончания строк `LF` в `.gitattributes` (`eol=lf`) и `.prettierrc` (`"endOfLine": "lf"`), нормализованы 18 текстовых файлов с `CRLF`.
  - Добавлены `LICENSE` (MIT), `.github/workflows/ci.yml` (`format:check` + `verify` на `push` в `main` и PR), `.github/dependabot.yml` и шаг `npm run format:check` в `.github/workflows/docker-publish.yml`.

**Проверки:** `npm run format:check`, `npm run verify` (214 тестов в 15 файлах), `npm run audit:exports`, `npm audit --omit=dev` (0 уязвимостей), проверка локальной сборки Docker-образа.

---

## v4.6.0 (2026-12-23) — Переработка поиска, функциональные исправления и UX (M23)

**Задача.** Устранить баги бизнес-логики и взаимодействия, выявленные сквозным функциональным аудитом, и переработать глобальный поиск проектов, чтобы дропдаун не пропадал после паузы ввода на `/projects` и поддерживал многословный поиск с заметками.

**Что сделано:**
- **Переработка поиска проектов (`src/lib/search.ts`, `GlobalSearch`, `queries/projects.ts`):**
  - Состояние ввода и открытия дропдауна отделено от `searchParams` (`?q=`) — дропдаун больше не закрывается через 250 мс после остановки печати на `/projects`, не съедает пробел и не теряет символы.
  - Единая чистая функция `matchesProjectQuery` / `rankSearchProjects` используется и в дропдауне, и в серверном `listProjects`: поиск по нескольким словам в любом порядке по названию, заказчику и заметкам, ранжирование (Активные → Завершённые → Архив; префикс → название → заказчик → заметки), безопасная подсветка совпадений, сниппет заметки, точный счётчик в футере и закрытие по `pointerdown` (надёжно на iOS Safari).
- **Исправления логики:**
  - `overdue = billable && isOverdue(...)` в `getProjectSummaries` и `getProjectDetail` — убрана ложная «Просрочена оплата» и кнопка «Оплата» для небиллинговых проектов («Обсуждение», «Жду материал») в полосе срочного на «Сегодня».
  - Для проектов в статусе «Сдача» с ценой `0 ₽` убран ложный зелёный статус «Оплачен» на «Сегодня» («Без суммы») и в баннере карточки проекта (янтарное предупреждение о неуказанной стоимости).
  - `ProjectUnits`: дебаунс 250 мс + последовательная очередь отправки исключили гонку и отскок счётчика при быстрых кликах `+` / `−`.
- **Взаимодействие, диалоги и экраны:**
  - `CloseProjectDialog`: добавлен прямой переход к `PaymentDialog` («Нужен частичный или валютный платёж →») для проектов на «Сдаче».
  - `PaymentDialog`: сброс `fxRateInput` при смене валюты платежа, умный пересчёт `prefillAmount` при смене проекта (пока пользователь не правил сумму вручную), предупреждение о повторной оплате при `debtMinor <= 0`, скрытие кнопки «Открыть» в тосте `suggestClose` на странице самого проекта.
  - «Проекты»: добавлена сортировка по дате закрытия/архивации (`archivedAt`) в «Завершённых» и «Архиве», а из мобильного селекта сортировки на этих вкладках скрыты «Статус» и «Дедлайн».
  - «Финансы»: исправлено сообщение пустого месяца (`noCurrencyIncome(currency)` только при активном фильтре валюты, иначе `journalEmpty`).
  - `Dialog`: начальный фокус переводится на первый элемент тела диалога, а не на кнопку закрытия `×`; добавлен `autoFocus` в `RevisionDialog`, `RestoreBackupButton`, `ImportBackupDialog`.
  - `LocaleProvider` (`useTodayIso`), `DueDate`, `MonthSwitcher`: серверная дата по `TZ` передаётся клиенту — исключён hydration mismatch и расхождение дат при разнице часовых поясов.
  - Мелкая полировка: якорные KPI `#in-work` / `#awaiting-client` на «Сегодня», оптимистичный вывод сохранённых заметок в `ProjectNotesCard`, `defaultDate` на `/time` для прошлых месяцев, скрытие пустого `<option>` при единственном проекте в `PaymentDialog`/`TimeEntryDialog` и `maxLength` на полях форм.
- **Тесты:** добавлен `src/lib/search.test.ts`, расширены `sorting.test.ts` и `dashboard-logic.test.ts` (всего 214 тестов в 15 файлах).

**Проверки:** `npm run format:check`, `npm run verify` (214 тестов в 15 файлах), `npm run audit:exports`, `npm audit --omit=dev` (0 уязвимостей), локальный Docker `--read-only` контейнер с полным живым браузерным QA (Desktop + Mobile, RU + EN, 0 console errors, 0 px overflow).

---

## v4.5.3 (2026-12-23) — Безопасность (Node 26.15.1 / Next.js 16.5.3) и аудит кода

**Задача.** Закрыть критические декабрьские уязвимости рантайма Node.js 26 и фреймворка Next.js 16, вышедшие после `v4.5.2`, а также устранить дефекты и дрейф документации, выявленные сквозным аудитом репозитория.

**Что сделано:**
- **Безопасность и зависимости:**
  - `next` и `eslint-config-next` обновлены с `16.5.1` до **`16.5.3`** (включает декабрьский security-релиз `16.5.2`: 8 advisories — `GHSA-88fg-wmqf-r2vf`, `GHSA-8887-pcm3-cj28`, `GHSA-4f2j-f7g9-g3gf`, `GHSA-rq6j-fh97-5944`, `GHSA-v3w4-h9c5-whmh`, `GHSA-v7pf-f7p7-pj9g` и др.).
  - В `next.config.ts` отключён неиспользуемый оптимизатор изображений (`images: { unoptimized: true }`), а путь `/_next/image` убран из исключений `src/proxy.ts` и `isPublicPath()` (`src/lib/auth.ts`).
  - В `.github/workflows/docker-publish.yml` добавлен `pull: true` для гарантированного обновления базового образа `node:26-trixie-slim` до **Node.js `26.15.1+`** (закрытие `CVE-2026-143945`, CVSS 9.8, Use-After-Free в V8 `JSON.parse()`), а в `Dockerfile` каталог `.next/cache` перенаправлен симлинком в `/tmp/next-cache` — устранена ошибка `EROFS: mkdir '/app/.next/cache'` от `disk-lru-cache` Next.js 16.5 при `read_only: true`.
  - Обновлены `lucide-react` (`1.91.0 → 1.96.0`), `@types/react` (`19.3.3 → 19.3.4`), `prettier` (`3.10.2 → 3.10.3`), `tsx` (`4.23.15 → 4.23.16`); `sharp` (`^0.35.6`) явно добавлен в `devDependencies` для `scripts/build-icons.mjs`.
- **Код, схема БД и UI/i18n:**
  - Добавлен недостающий снимок `drizzle/meta/0005_snapshot.json` (актуализированы `archive_reason` и дефолт `entity_type`: `drizzle-kit check` и `drizzle-kit generate` проходят с 0 расхождений).
  - `updateProject` (`src/lib/actions/projects.ts`) и `ProjectDialog` теперь запрещают смену статуса у архивных/завершённых проектов (единообразно с `updateProjectStatus` и `ProjectStatusBar`).
  - `CloseProjectDialog`: кнопка «Оплачен (…) и закрыть» переведена на компонент `<Money />`, чтобы режим скрытия сумм (`Shift+M`) маскировал сумму и в кнопке.
  - `src/lib/backup-transfer.ts` / `src/instrumentation.ts`: очистка временных снимков `.export-snapshot-*` вынесена в `clearExportSnapshots()` и выполняется только на старте, исключая гонку с активным скачиванием БД при открытии/отмене импорта.
  - `src/lib/restore.ts` / `RestoreResultBanner`: добавлены типизированные `errorCode` для локализации ошибок восстановления в RU и EN.
  - Мелкая полировка: `formatHours` в предпросмотре `TimeEntryDialog`, сохранение регистра английских месяцев в `title` `YearSummary`, `mx-auto` на всех `loading.tsx`, реалистичные суммы USD в `scripts/seed.ts`.
- **Документация:** актуализированы `PRODUCT.md`, `CONVENTIONS.md`, `DATA-MODEL.md`, `UI.md`, `SECURITY.md`, `ROADMAP.md`, `CLAUDE.md`, `TASKS.md` и `README.md`.

**Проверки:** `drizzle-kit check`, `npm audit --omit=dev` (0 уязвимостей), `npm run format:check`, `npm run verify` (205 тестов в 14 файлах), `npm run audit:exports` и Docker `--pull --read-only` smoke-тест с проверкой `node -v >= 26.15.1` и статуса `401` на `/_next/image`.

---

## v4.5.2 (2026-12-12) — Обновление стека и Docker-инфраструктуры

**Задача.** Обновить зависимости Docker-контейнера и CI-конвейера до актуальных LTS-веток, закрыть оставшиеся предупреждения `npm audit --omit=dev` и заранее уйти с Next.js 15 / Node 22 / Debian Bookworm до окончания их поддержки.

**Что сделано:**
- **Next.js 16 (`15.5.29 → 16.5.1`):**
  - Мигрирован `src/middleware.ts` → `src/proxy.ts` (`export function proxy`, без `runtime: "nodejs"` в `config`, т.к. `proxy` всегда исполняется в Node.js runtime); обновлены комментарии и исключение в `scripts/audit-exports.mjs`.
  - `eslint.config.mjs` переведён на нативный flat-конфиг `eslint-config-next@16` (`core-web-vitals` + `typescript`), удалена лишняя зависимость `@eslint/eslintrc`.
  - Закрыты транзитивные уязвимости встроенного `postcss` из Next.js 15: `npm audit --omit=dev` показывает **0 уязвимостей**.
- **Runtime- и dev-зависимости:**
  - `better-sqlite3` обновлён с `13.0.3` до `13.2.0` (встроенный SQLite `3.53.4 → 3.54.1`; определение `musl` на Linux переведено с `process.report.getReport()` на чтение `/proc/self/maps` без риска подвисаний на обратном DNS в Docker).
  - Обновлены `lucide-react` (`1.91.0`), `tailwind-merge` (`3.7.3`), опциональный `sharp` (`0.35.6`), `postcss` (`8.5.35`), `prettier` (`3.10.2`), `vitest` (`5.1.2`), `@types/node` (`26.6.12`), `@types/react` (`19.3.3`).
- **Docker и GitHub Actions:**
  - Все три стадии `Dockerfile` переведены с `node:22-bookworm-slim` на **`node:26-trixie-slim`** (Node.js 26 Active LTS до апреля 2029, Debian 13 Trixie, устранение рассинхрона с `@types/node@26`).
  - В `.github/workflows/docker-publish.yml` обновлены все actions под раннер Node 24 (`actions/checkout@v7`, `actions/setup-node@v7` с `node-version: "26"`, `docker/setup-qemu-action@v4`, `docker/setup-buildx-action@v4`, `docker/login-action@v4`, `docker/metadata-action@v6`, `docker/build-push-action@v7`).

**Проверки:** `npm audit --omit=dev` (0 уязвимостей), `npm run format:check`, `npm run verify`, `npm run audit:exports` и Docker `--read-only` smoke-тест на `node:26-trixie-slim` под `user: "1000:1000"`.

---

## v4.5.1 (2026-12-08) — Аудит безопасности, чистка мёртвого кода и полировка UI/UX

**Задача.** Провести сквозной аудит кодовой базы, зависимостей, безопасности и живого интерфейса (`Desktop 1440×900` и `Mobile 390×844`, RU и EN), устранить выявленные уязвимости, вычистить мёртвый код и отполировать визуальные и UX-мелочи после релиза `v4.5.0`.

**Что сделано:**
- **Безопасность и надёжность:**
  - `src/lib/auth.ts`: в `extractClientIp()` крайний правый `X-Forwarded-For` теперь приоритетнее `X-Real-Ip` (закрыт обход rate-limit подменой `X-Real-Ip` за Caddy); в `isSameOriginRequest()` добавлен `Referer`-фолбек; из `PUBLIC_EXACT_PATHS` удалён несуществующий `/manifest.json`.
  - `src/lib/http.ts` (новый): потоковое чтение тела `readRequestBufferWithLimit()` с жёстким лимитом байт для `Transfer-Encoding: chunked` и `Content-Length`, подключено в `/api/auth/login` (4 КБ + `Cache-Control: no-store` в dev-режиме) и `/api/backup/import` (51 МБ).
  - `src/lib/backup-transfer.ts`, `src/lib/backup.ts`, `src/lib/restore.ts`, `src/app/api/backup/download/route.ts`: временный снимок БД для скачивания перенесён из `/tmp` в `CRM_DATA_DIR` (`.export-snapshot-<uuid>.db`) с предсозданием прав `0600` до `sqlite.backup()` и зачисткой на старте; выставлены `PRAGMA query_only = ON` и `PRAGMA trusted_schema = OFF` при инспекции/верификации чужих `.db`; добавлены проверка `lstatSync().isFile()` (защита от симлинков) и backpressure в потоке отдачи; выставлены права `0600` на staging-метаданные и бэкапы до копирования.
  - `src/middleware.ts`: единый набор защитных заголовков (`Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, строгий CSP на `503`) на всех прямых ответах (`503` / `401` / `307`).
  - Валидация `?currency=` через `isCurrency()` в `/api/export/payments`, `/projects` и `/finance`; проверка `http(s)://` ссылок в заметках через `new URL()`; обработка `401` в `ImportBackupDialog`; `npm audit fix` закрыл критическую уязвимость `cross-spawn` (`7.0.6 → 7.1.2`) и среднюю в `minimatch`.
- **Чистка мёртвого кода:**
  - Удалены 96 неиспользуемых ключей в словарях `src/lib/i18n/{types,ru,en}.ts` (0 неиспользуемых ключей).
  - Удалены 6 устаревших русскоязычных карт в `src/lib/constants.ts`, централизована `STATUS_DOT_CLASS` (заменила 6 дублей по компонентам), удалены мёртвые `daysSince`, `AMOUNT_TOO_LARGE`, `fromMinor`, `formatAmount`, неиспользуемые пропы (`onBeforeOpen`, `onBeforeLogout`, `defaultOpen`) и неиспользуемые прод-экспорты (`npm run audit:exports` — 0 мёртвых прод-экспортов).
  - В `MonthSwitcher` убрана проверка локали по тексту кнопки (добавлен ключ `common.currentMonth`); в `scripts/seed.ts` добавлен `archiveReason: "COMPLETED"` и относительные даты от сегодняшнего дня.
- **Полировка UI/UX и локализации:**
  - `LanguageSwitcher` / `LocaleProvider`: синхронное переключение языка через `useTransition` + `router.refresh()` без промежуточного смешения RU и EN.
  - «Сегодня»: в узкой правой колонке («Ждут заказчика», «Ждут оплаты») имя заказчика выводится строкой под названием (`stackClient`).
  - «Проекты»: убрана висячая точка `·` на мобильных карточках, добавлен `max-w-[1600px]` на широких мониторах, заголовки карточек Канбана переведены с `truncate` на `line-clamp-2 break-words`, расширены селекты валюты (`w-40`) и месяца (`w-36`) с `whitespace-nowrap`.
  - Карточка проекта и диалоги: расширено поле «Название» (`sm:col-span-2`) и укорочена подсказка налога в `ProjectDialog`, умные вложенные кавычки `«… „…“»` / `“…”` (`quoteRu`/`quoteEn`), иконка `Pencil` в карточке «Заметки» вместо дублирующей кнопки «Изменить», `whitespace-nowrap` у хвоста просрочки, локализованные пресеты часов (`0,5 ч`), исправленный тост удаления платежа (`paymentDeletedToast`), `aria-labelledby` в `Dialog` и надёжное закрытие `GlobalSearch` по `Escape` (capture-phase) и `Tab` (`onBlur`). Выровнены английские формулировки (`In progress`, `Payment overdue by ...`).
- **Тесты:** добавлен `src/lib/http.test.ts`, обновлены `auth.test.ts`, `backup-transfer.test.ts`, `money.test.ts`, `dates.test.ts`, `i18n.test.ts` (всего 205 тестов в 14 файлах).

**Проверки:** `npm run format:check`, `npm run verify`, `npm run audit:exports`, живой браузерный аудит на `https://test.kentik.top` и локальном стенде (`Desktop 1440×900` и `Mobile 390×844`, RU и EN, 0 px overflow, 0 console errors), а также Docker `--read-only` smoke-тест с проверкой заголовков, rate-limit за Caddy, chunked-лимитов, `Referer` CSRF и прав `0600`.

---

## v4.5.0 (2026-12-08) — Переработка экрана «Сегодня» и системный UI/UX-аудит (M22)

**Задача.** Убрать визуальный шум и дублирование проектов на стартовом экране «Сегодня», привести всё приложение к единой спокойной цветовой дисциплине «90 / 10» и исправить P0/P1/P2-проблемы вёрстки и взаимодействия, выявленные на живом стенде (`Desktop 1440×900` и `Mobile 390×844`).

**Что сделано:**
- **Критичные исправления P0:**
  - `Dialog` (`src/components/ui/dialog.tsx`) получил `max-h-[calc(100dvh-2rem)]`, закреплённую шапку и внутреннюю прокрутку тела; форма `ProjectDialog` стала компактнее с разведёнными доступными подписями (`Заказчик` / `Налоговый статус`).
  - Канбан (`src/components/projects-kanban.tsx`): на `>= xl` все 6 колонок умещаются на `1440 px` (`xl:min-w-0 xl:flex-1`) без горизонтального скролла, устранён наезд кнопки `+1 ч` на просроченный дедлайн.
  - Мобильная карточка проекта (`src/app/(app)/projects/[id]/page.tsx`, `src/components/due-date.tsx`): «Дедлайн» и «Оплата до» перестраиваются в 1 колонку на `< sm` с мягким переносом текста без коллизий.
  - `CloseProjectDialog`: убран дубль фразы о долге, кнопки стали явными (`Закрыть с долгом` и `Оплачен (…) и закрыть`) с аккуратным футером и поддержкой `compactLabel`.
- **Экран «Сегодня» (Вариант 2А + 1А):**
  - Чистая логика группировки и сортировки вынесена в `src/lib/dashboard-logic.ts` (`buildDashboardData`, `sortDebtors`).
  - В шапке — живая дата (`formatTodayHeader`), вместо 4 тяжёлых KPI-карточек — единая 4-колоночная полоса-сводка (`В работе / Ждут клиента / Ждут оплаты / К получению`) и компактная верхняя полоса «Требует внимания».
  - Левая колонка: `В работе и правки`, `Можно закрыть` (`DELIVERY` с долгом `≤ 0`), `Обсуждение`; правая колонка: `Ждут заказчика` и `Ждут оплаты` (`DELIVERY` + `COMPLETED` с долгом, без дублирования `IN_PROGRESS`/`REVISIONS`).
  - Длинные списки (`> 5` строк) сворачиваются через `CollapsibleList`, мобильные строки переведены на компактную двухстрочную вёрстку.
- **Единый визуальный язык «90 / 10» и поиск:**
  - `StatusBadge` стал нейтральной капсулой с точкой 6 px, `PaymentStateBadge` — спокойным (`danger` строго при `overdue`), удалён компонент `StatusAge` со всех списков (в `ProjectStatusBar` перенесена справочная строка «Создан … · В статусе с …»).
  - Непросроченный долг везде нейтральный (`text-text`), красный строго при просрочке, `0` поступлений приглушён (`text-muted`); экраны отцентрированы (`mx-auto`), таблицы на `/projects` и `/time` прокручиваются со страницей (`constrainHeight={false}`), поле `GlobalSearch` выровнено до `h-8` (`32 px`) и получило мгновенный дропдаун до 6 совпадений с навигацией `↑/↓/Enter/Esc`.
- **Доработки экранов:**
  - **Проекты:** убраны дубль долга, пустые `—` и жёлтые плашки `клиент` в Канбане, в «Сдаче» кнопки `Оплата` / `Закрыть`, скрыта колонка статуса в «Завершённых / Архиве» и скроллбар мобильной полосы вкладок.
  - **Карточка проекта:** спокойный `ProjectStatusBar`, единый главный CTA (баннеры для оплаченной и неоплаченной «Сдачи», кнопка в шапке `secondary`), скрыт пустой блок доплат, пустые «Часы» и «Правки» свёрнуты в одну строку, оптимистичный `ProjectUnits`.
  - **Финансы, Часы, Настройки:** умная сортировка дебиторки (`sortDebtors`), колонка «Статус» и `CloseProjectDialog` для «Сдачи» в дебиторке, широкая 4-колоночная сводка для одной валюты, селект года в шапке `YearSummary`; сводка часов `N ч` + `X записей · Y проектов` и кнопка в `EmptyState`; монохромные иконки и `INITIAL_VISIBLE = 5` в «Настройках».
- **Локализация и тесты:** обновлены словари `RU / EN` (`src/lib/i18n/`), добавлены unit-тесты `src/lib/dashboard-logic.test.ts` и расширен `src/lib/dates.test.ts` (всего 206 тестов в 13 файлах).

**Проверки:** `npm run format:check`, `npm run verify`, `npm run audit:exports`, живой визуальный QA в браузере (Desktop `1440×900` и Mobile `390×844`, RU и EN, 0 px overflow, 0 console errors) и Docker `--read-only` smoke-тест.

---

## v4.4.1 (2026-12-05) — Новая иконка Colorist Triad (Liquid Glass) и iOS/PWA-иконки

**Задача.** Переработать фирменный знак и иконку приложения под стиль «Linear / Grading Suite» (`v4.4.0`), убрать синеватый тон старой подложки и артефакты скругления на экране «Домой» iOS.

**Что сделано:**
- **Иконка Colorist Triad — Liquid Glass (`assets/icon/`):** три аддитивные оптические линзы (*Lift · Gamma · Gain*) с плавным смешиванием (`#FBBF24`, `#E879F9`, `#38BDF8`), сияющим центром D65 и направленными бликами Френеля на нейтральном обсидиане `#09090b`. Подготовлены 3 векторных мастера: `colorcrm.svg`, упрощённая `colorcrm-small.svg` (`<= 48px`) и full-bleed квадрат `colorcrm-apple.svg`.
- **Иконки приложения и PWA (`scripts/build-icons.mjs`, `manifest.ts`, `auth.ts`):** `apple-icon.png` (180×180) собирается из `colorcrm-apple.svg` как полный квадрат без прозрачных скруглённых углов; добавлена `icon-maskable-512.png` (`purpose: "maskable"`) в `manifest.webmanifest` и список публичных путей авторизации; пересобран полный набор `.ico` и PNG 16–512.
- **Логотип в интерфейсе (`src/components/logo.tsx`):** знак `ColorCrmLogo` переведён на прозрачную векторную триаду с уникальными `useId()`-градиентами и клипами, убран устаревший проп `seamColor` в `TopBar` и `/login`.

**Проверки:** визуальный контроль сгенерированных PNG, `npm run format:check`, `npm run verify`, `npm run audit:exports` и Docker `--read-only` smoke-тест.

---

## v4.4.0 (2026-12-04) — Редизайн Linear / Grading Suite, iOS PWA и английская локализация (M21)

**Задача.** Обновить визуальный стиль интерфейса под современный «Linear / Grading Suite», устранить визуальный артефакт iOS PWA с наплывающим верхним размытием и заменить бургер-меню на нативный нижний tab bar, а также добавить полное переключение интерфейса между русским и английским языками.

**Что сделано:**
- **Дизайн-система Linear / Grading Suite (`src/app/globals.css`, `src/components/ui/*`):** введены нейтральные обсидиановые поверхности (`--color-chrome: #09090b`, `--color-bg: #0d0d10`, `--color-surface: #131317`, `--color-surface-2: #1b1b21`, `--color-surface-3: #23232b`) с сохранением `R≈G≈B` нейтральности, твёрдые токены границ (`--color-border: #23232a`, `--color-border-strong: #32323c`), акцент `#5b8cff`, OpenType-лигатуры Inter (`cv02`, `cv03`, `cv04`, `cv11`), рабочая область `<main>` со скруглённым верхним-левым углом на десктопе.
- **iOS PWA safe-area и мобильный tab bar (`AppShell`, `TopBar`, `MobileTabBar`, `layout.tsx`):** скролл документа заблокирован (`html, body { height: 100%; overflow: hidden; overscroll-behavior: none; }`), оболочка зафиксирована в `h-dvh`, скроллится только `<main>` (`overscroll-y-contain`); `TopBar` стал непрозрачным (`bg-chrome pt-[env(safe-area-inset-top)]`) без бургер-кнопки, а на `< md` появился 5-вкладочный `MobileTabBar` с индикатором срочных проектов, бейджем количества и `pb-[env(safe-area-inset-bottom)]`. Для мобильных тостов добавлен `mobileOffset` над tab bar.
- **Локализация `RU / EN` (`src/lib/i18n/`, `LanguageSwitcher`):** реализован типизированный словарь `ru`/`en` без сторонних зависимостей; выбранный язык сохраняется в cookie `crm_locale` (по умолчанию `ru`), переключается в «Настройках» и на `/login`, и охватывает все 6 разделов, диалоги, заголовки метаданных, доменные лейблы, Zod-валидацию, Server Actions, ответы API/middleware, форматы дат (`date-fns` `ru`/`enUS`), валют (`Intl.NumberFormat`), склонения и CSV-экспорт (`?lang=` / cookie: `,` и `.` в EN против `;` и `,` в RU). Документация и пользовательские записи в БД остаются без изменений.

**Проверки:** `npm run verify` (202 теста в 12 файлах), `npm run audit:exports`, проверка на отсутствие захардкоженной кириллицы в UI, живой визуальный осмотр Desktop/iPhone (RU и EN) и Docker `--read-only` smoke-проверка.

---

## v4.3.0 (2026-12-04) — Логика, UX, безопасность и надёжность (M20)

**Задача.** Устранить выявленные аудитом баги взаимодействия, усилить защиту авторизации, импорта и контейнера, а также убрать повседневное трение на десктопе и мобильных устройствах.

**Что сделано:**
- **Исправление багов:** очистка заметок через `note ?? null` в платежах, доплатах и часах; портал `createPortal` для `Dialog`; перехват истёкшей сессии в Server Actions (`AUTH_EXPIRED_ERROR` + `/api/auth/check`); постоянные контролы месяца/года на экране «Финансы»; независимые черновики `fixedDraft`/`hourlyDraft`; запрет смены валюты при наличии `project_extras`; дробные часы `step="any"` и округление float (`formatHours`, `hoursTotal`).
- **Логика и интерфейс:** режим `FLOATING` для оплаты больше не откатывается к дедлайну; единая трактовка `isBillable` и авансов/переплат; запрет смены статуса у закрытых и архивных проектов; выделяемые заметки с кликабельными ссылками и счётчиком символов; дублирование проекта; выбор способа оплаты и даты при закрытии с долгом; мобильная сортировка в «Проектах» и переключатель статуса в канбане; единый live-поиск в шапке (включая заметки); zero-flash `Shift+M` через cookie; кроссбраузерный `MonthSwitcher`; отступы iOS PWA safe-area; полный список копий и итог восстановления в «Настройках».
- **Безопасность и надёжность:** поддержка `CRM_PASSWORD_FILE`; правый IP из `X-Forwarded-For` + глобальный rate-limit + сохранение заблокированных IP; относительный `Location` в `middleware.ts`; `isSameOriginRequest()` на auth/import API; кнопка «Выйти везде, кроме этого браузера» (`/api/auth/revoke-all` + `rotateAuthSecret`); проверка колонок `projects`, `foreign_key_check` и `__drizzle_migrations` при импорте `.db` + проверка `Content-Length`; потоковый `download`; `SELECT 1` в `/api/health`; права `0600` на БД и бэкапы; локальные имена копий по `TZ`; `CRM_AUTO_RESTART=true`; `;`-разделитель и налог в CSV-экспорте (за месяц и год); Docker `read_only`, `cap_drop: [ALL]`, `no-new-privileges:true`.

**Проверки:** `npm run verify` (11 файлов, расширенный набор тестов), `npm run audit:exports`, `npm audit --omit=dev` и живой Docker E2E прогон с `--read-only`.

---

## v4.2.0 (2026-12-04) — Мобильный интерфейс и `user: "1000:1000"` (M19)

**Задача.** Убрать проблемы мобильной вёрстки, выявленные при реальном использовании на смартфоне, и избавиться от ручного `sudo chown` при первом запуске в Docker Compose.

**Что сделано:**
- **Шапка (`TopBar`, `GlobalSearch`):** на `< sm` три одинаковых кнопки `+` заменены на одну синюю кнопку `+` с выпадающим меню («Новый проект», «Новый платёж», «Добавить часы» с иконками), что расширило поле поиска. На десктопе сохранены три кнопки с хоткеями.
- **Мобильные карточки вместо обрезанных таблиц (`< md`):** десктопные таблицы (`hidden md:block`) оставлены без изменений, а для узких экранов добавлены компактные карточки в «Проектах» (Таблица / Завершённые / Архив), «Финансах» (Дебиторка с кнопкой «Оплачено» и Журнал платежей) и «Часах». «Итоги года» сжаты под узкую ширину без скролла; Канбан получил `snap-x snap-mandatory` свайп.
- **Устранение горизонтального вылета (`0 px overflow`):** найдена причина растягивания карточки «Деньги» в `/projects/[id]` (отсутствие `min-w-0` у элементов CSS Grid + `truncate` в строке платежа). Добавлены `min-w-0` на `Card`, `<main>` и все сетки, `whitespace-nowrap shrink-0` на `Badge`, `overflow-x-clip` на `AppShell`, `break-words` в заметках и двухстрочная мобильная раскладка строк доплат, платежей, часов и правок. KPI-полоса на «Сегодня» собрана в сетку 2×2.
- **Docker Compose без `sudo chown`:** в `docker-compose.example.yml` добавлен `user: "1000:1000"`, в `Dockerfile` — `chmod -R a+rX /app` (дефолтный `USER 1001:1001` сохранён для обратной совместимости существующих установок).

**Проверки:** `npm run verify` (11 файлов, 176 тестов), живой Docker-тест под `1000:1000` без `chown`, осмотр всех экранов в узком мобильном браузере (`scrollWidth === clientWidth`).

---

## v4.1.0 (2026-12-04) — GUI экспорт и импорт базы `.db` (M18)

**Задача.** Сделать скачивание актуальной БД/бэкапов и перенос данных (в т.ч. со старой Windows-версии) доступными прямо из браузера без SSH.

**Что сделано:**
- **Ядро переноса (`src/lib/backup-transfer.ts`, `src/lib/restore.ts`, `src/instrumentation.ts`):** `createLiveDatabaseSnapshot()` (консистентный снимок через `sqlite.backup()` с полным включением WAL), `stageUploadedDatabase()` (проверка расширения `.db`, лимита 50 МБ, SQLite magic, `readonly` `PRAGMA quick_check`, таблицы `projects`, совместимости `__drizzle_migrations` и подсчёт записей в staging `0600`), `commitStagedImport()` (одноразовый токен с `timingSafeEqual` и TTL 30 мин → отложенное восстановление). Незавершённый staging очищается при отмене и на старте.
- **Защищённые API и UI:** `GET /api/backup/download` (живой снимок или копия из `/data/backups/` с проверкой `isBackupName`), `POST`/`DELETE /api/backup/import`, Server Action `confirmDatabaseImport` с автоперезапуском контейнера; в «Настройках» — кнопка «Скачать базу», иконки скачивания бэкапов и двухшаговый диалог `ImportBackupDialog` с предпросмотром записей.

**Проверки:** 5 новых unit-тестов (`backup-transfer.test.ts`, всего 176 тестов), живой Docker E2E прогон всех 6 сценариев.

---

## v4.0.0 (2026-12-03) — Переход на Docker-only / Self-Hosted (M17)

**Задача.** Перевести ColorCRM на круглосуточный self-hosted запуск в Docker Compose за reverse proxy (Caddy) с доступом с ПК и телефона (PWA) и полностью убрать портативную Windows-сборку.

**Что сделано:**
- **Авторизация без новых зависимостей:** `CRM_USERNAME` + `CRM_PASSWORD`, `CRM_REQUIRE_AUTH=true` по умолчанию в `Dockerfile`, автогенерируемый `/data/.auth-secret` (`0600`), автосброс сессий при смене пароля или удалении `.auth-secret`, rate-limit по IP на `/api/auth/login`, Node.js `middleware.ts` + defense-in-depth в `layout.tsx`, всех Server Actions и API, `/login` с поддержкой менеджеров паролей / Face ID, кнопка «Выйти».
- **Надёжность 24/7:** ежедневный автобэкап в 04:00 по `TZ`, перехват `SIGTERM`/`SIGINT` с `wal_checkpoint(TRUNCATE)` и закрытием SQLite, автоперезапуск контейнера при восстановлении из бэкапа в UI с ожиданием `/api/health`, `tzdata`.
- **Поставка и очистка:** удалена Windows-портативка (`ColorCRM.exe`, `package-portable`, `.bat`, `/api/shutdown`, `docs/PORTABLE.md`); добавлены multi-stage `Dockerfile` (`node:22-bookworm-slim`, non-root), `.dockerignore`, `docker-compose.example.yml`, GitHub Actions workflow для multi-arch `ghcr.io/cracsant/colorcrm` (`amd64`/`arm64`) и PWA-манифест.

**Проверки:** 171 unit-тест в 10 файлах + 13/13 живых Docker E2E сценариев.

---

## Краткая история ветки v1 – v3 (2026-11)

- **`v3.8.0` (M16):** нейтрально-графитовая палитра (`#0e0e10 / #17171a / #212126`), глобальные диалоги в `AppShell` без редиректа, пересобранные «Сегодня» (KPI-полоса, просрочки дедлайнов и оплат), «Проекты» (единый тулбар, умный поиск по вкладкам), карточка проекта (6-шаговая шкала статуса, две колонки «Деньги / Производство», эффективная ставка ₽/ч), «Финансы» (вкладки «Обзор и дебиторка» / «Итоги года» с CSS-полосками) и «Часы».
- **`v3.6.0` – `v3.7.0`:** разделение «Завершённые» и «Архив» (миграция `0005_add-archive-reason.sql`), дефолт «Физлицо» (4%), drag-and-drop в канбане, редактирование правок, быстрые действия (`+1 ч`, «Закрыть», «Оплачено»), inline-заметки, шпаргалка `?` (EN/RU), режим скрытия сумм (`Shift+M`).
- **`v3.0.0` – `v3.5.0`:** упрощение модели данных (одна шкала из 6 статусов вместо этапов, фикс/почасовая + доплаты вместо позиций сметы, часы вместо смен — миграции `0003`–`0004`), годовая сводка, восстановление из бэкапа в UI, сортировка таблицы, аудит безопасности, локальный Inter.
- **`v1.0.0` – `v1.1.0`:** базовый каркас Next.js 15 + SQLite/Drizzle + Vitest, отказ от справочника клиентов (`client_name` строкой), режимы сроков (`DATE`/`FLOATING`/`UNKNOWN`), налог 4%/6% в проекте, объём (`units_done/units_total`).
