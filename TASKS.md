# Задачи

**Текущая версия:** `v4.6.0` · **Статус:** все запланированные вехи закрыты.

---

## Текущие задачи

Открытых задач нет. Возможные будущие улучшения зафиксированы в [docs/ROADMAP.md](docs/ROADMAP.md).

---

## Закрытые вехи (ветка v4)

### M23 — Переработка поиска, функциональные исправления и полировка UX (`v4.6.0`)

- [x] Переработка поиска (`src/lib/search.ts`, `GlobalSearch`, `listProjects`): стабильное состояние дропдауна и ввода на `/projects` без закрытия после паузы дебаунса, единый многословный поиск по `title` / `clientName` / `notes`, ранжирование (Активные → Завершённые → Архив; префикс → название → заказчик → заметки), безопасная подсветка совпадений, сниппет заметки, точный счётчик найденных и `pointerdown`-закрытие
- [x] Логические баги: `overdue = billable && isOverdue(...)` в `getProjectSummaries` / `getProjectDetail` (нет ложной «Просрочена оплата» для «Обсуждения» / «Жду материал» на «Сегодня»), честная пометка «Без суммы» для проектов на «Сдаче» с `0 ₽`, дебаунс-очередь в `ProjectUnits` без отскока счётчика при быстрых кликах
- [x] Взаимодействие и UX: переход из `CloseProjectDialog` на частичный/валютный платёж (`PaymentDialog`), исправления `PaymentDialog` (сброс `fxRate` при смене валюты, обновление префилла при смене проекта, предупреждение при повторной оплате, скрытие кнопки «Открыть» на странице самого проекта), сортировка по дате закрытия/архивации (`archivedAt`) и фильтрация мобильного селекта сортировки, исправленная подпись пустого месяца в «Финансах», фокус в теле `Dialog` + `autoFocus` в диалогах, серверная дата `TZ` (`useTodayIso`) в `DueDate` / `MonthSwitcher`, якорные KPI на «Сегодня», оптимистичное сохранение заметок, `defaultDate` на `/time`, скрытие пустого `<option>` при единственном проекте и `maxLength` на полях форм
- [x] Тесты: добавлен `src/lib/search.test.ts`, расширены `sorting.test.ts` и `dashboard-logic.test.ts` (всего 214 тестов в 15 файлах)

### Патчи безопасности (Node 26.15.1 / Next.js 16.5.3) и аудит кода (`v4.5.3`)

- [x] Безопасность и зависимости: обновление `next` и `eslint-config-next` до **`16.5.3`** (декабрьский security-релиз Next.js 16.5.2), отключение неиспользуемого `/_next/image` (`images: { unoptimized: true }` в `next.config.ts`, удаление из исключений `proxy.ts` и `isPublicPath`), добавление `pull: true` в `.github/workflows/docker-publish.yml` для пересборки образа на **Node.js `26.15.1+`** (`CVE-2026-143945`), симлинк `.next/cache → /tmp/next-cache` в `Dockerfile` (исправлен `EROFS` под `read_only: true` в Next.js 16.5), патчи `lucide-react` (`1.96.0`), `@types/react` (`19.3.4`), `prettier` (`3.10.3`), `tsx` (`4.23.16`) и явный `sharp` в `devDependencies`
- [x] Код и БД: синхронизирован `drizzle/meta/0005_snapshot.json` (0 diff в `drizzle-kit generate`), запрещена смена статуса архивных/завершённых проектов в `updateProject` и `ProjectDialog`, закрыта утечка суммы в `CloseProjectDialog` в режиме `Shift+M` (`<Money />`), вынесена очистка `.export-snapshot-*` в `clearExportSnapshots()` только на старте, добавлены коды `errorCode` для локализации ошибок восстановления в `RestoreResultBanner`, поправлены мелочи i18n (`formatHours` в `TimeEntryDialog`, регистр месяцев в `YearSummary`), центрирование скелетонов (`mx-auto`), `scripts/seed.ts` и документация (`PRODUCT.md`, `CONVENTIONS.md`, `DATA-MODEL.md`, `UI.md`, `SECURITY.md`)

### Обновление стека и Docker-инфраструктуры (`v4.5.2`)

- [x] Переход на **Next.js 16** (`16.5.1`): миграция `src/middleware.ts` → `src/proxy.ts` (Node.js runtime), нативный flat-конфиг `eslint-config-next@16` (удалён `@eslint/eslintrc`), `scripts/audit-exports.mjs` обновлён под `proxy.ts`, **0 уязвимостей** в `npm audit --omit=dev`
- [x] Обновление runtime- и dev-пакетов: `better-sqlite3` (`13.0.3 → 13.2.0`, SQLite `3.54.1`, безопасное определение `musl` через `/proc/self/maps`), `lucide-react` (`1.91.0`), `tailwind-merge` (`3.7.3`), `sharp` (`0.35.6`), `postcss` (`8.5.35`), `prettier` (`3.10.2`), `vitest` (`5.1.2`), `@types/node` (`26.6.12`), `@types/react` (`19.3.3`)
- [x] Docker и CI: переход `Dockerfile` с `node:22-bookworm-slim` на **`node:26-trixie-slim`** (Node 26 Active LTS + Debian 13 Trixie), обновление `.github/workflows/docker-publish.yml` под Node 24 (`actions/checkout@v7`, `actions/setup-node@v7` с Node 26, `docker/setup-qemu-action@v4`, `docker/setup-buildx-action@v4`, `docker/login-action@v4`, `docker/metadata-action@v6`, `docker/build-push-action@v7`)

### Аудит безопасности, чистка мёртвого кода и полировка UI/UX (`v4.5.1`)

- [x] Безопасность: приоритет крайнего правого `X-Forwarded-For` над `X-Real-Ip` в `extractClientIp()` (закрыт обход rate-limit за Caddy), потоковый лимит тела запросов `readRequestBufferWithLimit()` (`src/lib/http.ts`) против `Transfer-Encoding: chunked` в `/api/auth/login` и `/api/backup/import`, временные снимки БД в `CRM_DATA_DIR` с предсозданием `0600` и автоочисткой, `PRAGMA query_only = ON` и `PRAGMA trusted_schema = OFF` при проверке чужих `.db`, проверка `lstatSync().isFile()` и backpressure в `/api/backup/download`, заголовки безопасности на прямых ответах `middleware.ts`, `Referer`-фолбек в `isSameOriginRequest()`, валидация `?currency=` (`isCurrency()`) и ссылок в заметках (`new URL`), обработка `401` в `ImportBackupDialog`, `npm audit fix` (`cross-spawn`, `minimatch`)
- [x] Чистка мёртвого кода: удалены 96 неиспользуемых ключей словарей `RU / EN` (0 мёртвых ключей), 6 устаревших карт в `constants.ts`, неиспользуемые функции/пропы/экспорты (0 мёртвых прод-экспортов), централизована `STATUS_DOT_CLASS`, убран хак локали в `MonthSwitcher`, обновлён `scripts/seed.ts`
- [x] Полировка UI/UX и i18n: синхронное переключение `RU / EN` (`useTransition`), стек заказчика в правой колонке «Сегодня», `line-clamp-2` на карточках Канбана, расширенное поле названия и 1-строчная подсказка налога в `ProjectDialog`, вложенные кавычки `«… „…“»`, иконка `Pencil` в заметках, закрытие `GlobalSearch` по `Escape`/`Tab`, убрана висячая `·` на мобильных карточках «Проектов», локализованы пресеты часов (`0,5 ч`), исправлен тост удаления платежа, выровнена EN-терминология и ограничен `max-w-[1600px]` на `/projects`
- [x] Тесты: добавлен `src/lib/http.test.ts`, обновлены `auth.test.ts`, `backup-transfer.test.ts`, `money.test.ts`, `dates.test.ts`, `i18n.test.ts` (всего 205 тестов в 14 файлах)

### M22 — Переработка экрана «Сегодня» и системный UI/UX-аудит (`v4.5.0`)

- [x] Исправления P0: внутренний скролл и `max-h-[calc(100dvh-2rem)]` в `Dialog` + компактная форма `ProjectDialog` с разведёнными подписями (`Заказчик` / `Налоговый статус`), все 6 колонок Канбана целиком на `1440 px` (`xl:min-w-0 xl:flex-1`) без наезда `+1 ч` на просроченный дедлайн, вертикальный стек «Дедлайн / Оплата до» на мобильной карточке проекта, переработанный `CloseProjectDialog` без дубля текста с явными кнопками `Закрыть с долгом` и `Оплачен (…) и закрыть`
- [x] Переработка «Сегодня» (Вариант 2А + 1А): живая дата в шапке, единая 4-колоночная полоса-сводка (`В работе / Ждут клиента / Ждут оплаты / К получению`), компактная полоса «Требует внимания», чистое разделение 7 / 5 без дублей (`В работе и правки`, `Можно закрыть`, `Обсуждение` vs `Ждут заказчика`, `Ждут оплаты`), сворачивание списков `> 5` строк (`CollapsibleList`) и компактные мобильные строки
- [x] Единая цветовая дисциплина «90 / 10» и чистота экранов: нейтральные `StatusBadge` с точкой 6 px, спокойный `PaymentStateBadge`, удаление `StatusAge` со всех списков (в карточке оставлена справочная строка «Создан … · В статусе с …»), красный строго для просрочки, нулевые поступления в `text-muted`, центрирование `mx-auto` на широких мониторах, выровненная `TopBar` (`32 px`) и мгновенный поиск-дропдаун с навигацией `↑/↓/Enter`
- [x] Доработки экранов: чистка карточек Канбана (без дубля долга, пустых `—` и жёлтых плашек `клиент`), скрытие колонки статуса в «Завершённых / Архиве», скрытый скроллбар мобильных вкладок, единый главный CTA и свёрнутые пустые секции в карточке проекта, оптимистичный `ProjectUnits`, умная сортировка дебиторки (`sortDebtors`) с колонкой статуса и `CloseProjectDialog` для «Сдачи» в «Финансах», широкая 4-колоночная сводка для одной валюты, селект года в шапке `YearSummary`, улучшенная сводка и `EmptyState` в «Часах», монохромные иконки и `INITIAL_VISIBLE = 5` в «Настройках»
- [x] Словари `RU / EN` без утечек кириллицы, чистый модуль `src/lib/dashboard-logic.ts` и unit-тесты (`dashboard-logic.test.ts`, `dates.test.ts` — всего 206 тестов в 13 файлах)

### Редизайн иконки Colorist Triad — Liquid Glass (`v4.4.1`)

- [x] Векторные исходники `assets/icon/colorcrm.svg`, `colorcrm-small.svg` и полноразмерный квадрат `colorcrm-apple.svg` без скруглённых углов в эстетике **Colorist Triad — Liquid Glass** на нейтральном обсидиане `#09090b`
- [x] Пересобран полный комплект `.ico`, PNG 16–512, full-bleed `apple-icon.png` (180×180) и Android `icon-maskable-512.png` (`purpose: "maskable"`) в `scripts/build-icons.mjs` и `src/app/manifest.ts`
- [x] Обновлён прозрачный векторный знак `ColorCrmLogo` (сайдбар, мобильный `TopBar` и `/login`) с изоляцией SVG ID через `useId()`

### M21 — Редизайн Linear / Grading Suite, iOS PWA и английская локализация (`v4.4.0`)

- [x] Редизайн **Linear / Grading Suite** (dark-only, калиброванный обсидиан `#09090b / #0d0d10 / #131317`, `R≈G≈B`), скруглённая рабочая область `<main>` внутри тёмного каркаса `bg-chrome`, обновлённые карточки, таблицы, диалоги, переключатели и тосты
- [x] Исправлен артефакт iOS PWA (сдвиг с наплывающим размытием сверху): жёсткий `h-dvh overflow-hidden` каркас, скролл строго внутри `<main>`, непрозрачный `TopBar` с `env(safe-area-inset-top)` и нативный 5-кнопочный нижний `MobileTabBar` (`< md`) вместо бургер-drawer (с `mobileOffset` для тостов над tab bar)
- [x] Полная двуязычная локализация **RU / EN** без сторонних библиотек (`src/lib/i18n/`, cookie `crm_locale`): переключатель языка в «Настройках» и на `/login`, перевод всех экранов, диалогов, валидации Zod, Server Actions, API/middleware, форматов дат/валют и CSV-экспорта (`;` и `,` в RU; `,` и `.` с английскими заголовками в EN), документация сохранена на русском
- [x] Тесты: паритет ключей и проверка отсутствия утечек кириллицы в `src/lib/i18n/i18n.test.ts`, кейсы `en` в `dates.test.ts`, `money.test.ts`, `csv.test.ts`, `validation/index.test.ts` (всего 202 теста в 12 файлах)

### M20 — Аудит логики, UX, безопасности и надёжности (`v4.3.0`)

- [x] Багфиксы: `note ?? null` при обновлении платежей/доплат/часов, `Dialog` через `createPortal`, редирект на `/login` при истёкшей сессии в Server Actions, доступность переключателей месяца/года в «Финансах», раздельные стейты `fixedDraft`/`hourlyDraft`, проверка доплат при смене валюты, дробные часы и округление float
- [x] Логика и UX: режим `FLOATING` без ложной просрочки оплаты, согласованность `isBillable` и авансов/переплат, блокировка статуса у архивных проектов, выделяемые заметки со ссылками и счётчиком, дублирование проектов, способ оплаты/дата при закрытии с долгом, мобильная сортировка и смена статуса в канбане, единый live-поиск, zero-flash `Shift+M`, кроссбраузерный `MonthSwitcher`, iOS PWA safe-area
- [x] Безопасность и надёжность: `CRM_PASSWORD_FILE`, защита `extractClientIp` + глобальный rate-limit, относительный `Location` в middleware, `isSameOriginRequest` на API, кнопка «Выйти везде, кроме этого браузера», усиленная проверка схемы/FK при импорте `.db`, потоковый download, `SELECT 1` в `/api/health`, права `0600`, локальные имена копий по `TZ`, `CRM_AUTO_RESTART`, баннер результата восстановления, улучшенный CSV (`;`), Docker `read_only` + `cap_drop: [ALL]`

### M19 — Мобильный интерфейс и `user: "1000:1000"` (`v4.2.0`)

- [x] Мобильная шапка (`TopBar`): одна кнопка `+` с выпадающим меню («Новый проект / Новый платёж / Добавить часы») вместо трёх одинаковых плюсов; на десктопе сохранены три кнопки с хоткеями
- [x] Адаптивные мобильные карточки (`< md`) вместо обрезанных таблиц в «Проектах», «Финансах» (Дебиторка и Журнал платежей) и «Часах», компактные «Итоги года», `snap-x` Канбан
- [x] Устранение горизонтального переполнения (`0 px overflow`): `min-w-0` на `Card`, `<main>` и всех гридах, `whitespace-nowrap shrink-0` на `Badge`, `break-words` в заметках, двухстрочная мобильная раскладка строк доплат/платежей/часов/правок, KPI 2×2 на «Сегодня»
- [x] `user: "1000:1000"` в `docker-compose.example.yml` и `chmod -R a+rX /app` в `Dockerfile` при сохранении обратной совместимости с `1001:1001`

### M18 — Экспорт и импорт базы `.db` через UI (`v4.1.0`)

- [x] Ядро `src/lib/backup-transfer.ts`: консистентный снимок текущей БД через `sqlite.backup()`, валидация загружаемых `.db` (расширение, лимит 50 МБ, SQLite magic, `readonly` `PRAGMA quick_check`, таблица `projects`, совместимость миграций, предпросмотр записей) и очистка staging на старте
- [x] Защищённые маршруты `GET /api/backup/download`, `POST`/`DELETE /api/backup/import` и Server Action `confirmDatabaseImport` с автоперезапуском контейнера
- [x] UI в «Настройках»: кнопка «Скачать базу», иконки скачивания бэкапов и двухшаговый диалог `ImportBackupDialog`
- [x] 5 unit-тестов `src/lib/backup-transfer.test.ts` (всего 176 тестов в 11 файлах) и живой Docker E2E прогон

### M17 — Docker-only / Self-Hosted (`v4.0.0`)

- [x] Однопользовательская авторизация без новых зависимостей (`CRM_USERNAME` + `CRM_PASSWORD`, `/data/.auth-secret` `0600`, автосброс при смене пароля, rate-limit, Node.js `middleware.ts` + defense-in-depth во всех actions и API, `/login`, кнопка «Выйти»)
- [x] Серверная надёжность 24/7: ежедневный автобэкап в 04:00 (`TZ`), `SIGTERM`/`SIGINT` → `wal_checkpoint(TRUNCATE)` + `close()`, автоперезапуск при восстановлении из бэкапа, `/api/health`, `tzdata`
- [x] Полная очистка от портативной Windows-сборки, multi-stage `Dockerfile`, `docker-compose.example.yml`, GitHub Actions workflow для multi-arch `ghcr.io/cracsant/colorcrm`, PWA-манифест

### M0 – M16 — Базовый продукт и UX (`v1.0` – `v3.8.0`)

- [x] Полный цикл учёта: проекты (6 статусов, канбан с DnD, таблица с сортировкой, Завершённые / Архив), фикс и почасовая оплата, доплаты, мультивалютные платежи с курсом, дебиторка, часы, круги правок, налог 4%/6%, годовая сводка, экспорт CSV, режим скрытия сумм (`Shift+M`), горячие клавиши (EN/RU), нейтрально-графитовый UI.
