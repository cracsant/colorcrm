# Модель данных

## Соглашения

| Что | Формат |
|---|---|
| Идентификаторы | `TEXT`, UUID v4 (`crypto.randomUUID()`) |
| Деньги | `INTEGER`, минорные единицы (копейки/центы) |
| Даты без времени | `TEXT`, `YYYY-MM-DD` |
| Метки времени | `INTEGER`, Unix ms |
| Булевы значения | `INTEGER`, `0` / `1` |
| Валюта | `TEXT`: `RUB` \| `USD` \| `EUR` |
| Часовой пояс | задаётся `TZ` (например, `Europe/Moscow`) |

## Перечисления

```ts
type Currency = "RUB" | "USD" | "EUR";

type ProjectType = "AD" | "MUSIC_VIDEO" | "FILM" | "SERIES" | "YOUTUBE" | "OTHER";

/** Единая шкала: статус и есть этап работы. */
type ProjectStatus =
  | "DISCUSSION"         // Обсуждение — держу я
  | "AWAITING_MATERIAL"  // Жду материал — держит заказчик
  | "IN_PROGRESS"        // В работе — держу я
  | "REVIEW"             // На проверке — держит заказчик
  | "REVISIONS"          // Правки — держу я
  | "DELIVERY";          // Сдача — держу я

/** Срок: конкретная дата, плавающий (без даты) или неизвестен. */
type DateMode = "DATE" | "FLOATING" | "UNKNOWN";

/** Заказчик: физлицо (НПД 4%) или юрлицо (НПД 6%). */
type EntityType = "INDIVIDUAL" | "LEGAL";

/** Как считается база проекта. */
type BillingType = "FIXED" | "HOURLY";

type PaymentMethod = "TRANSFER" | "CASH" | "CRYPTO";
```

## ERD

```
Project 1 ──── * ProjectExtra   (доплаты)
    │
    ├── * Payment
    ├── * TimeEntry             (часы)
    └── * Revision              (журнал правок, без денег)
```

Клиенты как отдельная сущность не ведутся: у проекта есть необязательное текстовое поле `client_name`. Этапов отдельной таблицей нет: этап — это статус проекта. Сметы из позиций нет: база проекта задаётся типом оплаты.

## Таблицы

### `projects`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `title` | TEXT | да | Название проекта |
| `client_name` | TEXT | нет | Заказчик, свободный текст |
| `type` | TEXT | да | `ProjectType` |
| `status` | TEXT | да | `ProjectStatus`, по умолчанию `DISCUSSION` |
| `status_changed_at` | INTEGER | да | Когда сменился статус |
| `currency` | TEXT | да | Валюта договора |
| `entity_type` | TEXT | да | `EntityType`, по умолчанию `INDIVIDUAL` (4%); задаёт ставку налога |
| `billing_type` | TEXT | да | `BillingType`, по умолчанию `FIXED` |
| `fixed_amount_minor` | INTEGER | нет | Сумма для фикса |
| `hourly_rate_minor` | INTEGER | нет | Ставка за час для почасовой |
| `deadline` | TEXT | нет | Дедлайн; заполнен только при `deadline_mode = DATE` |
| `deadline_mode` | TEXT | да | `DateMode`, по умолчанию `UNKNOWN` |
| `payment_due_date` | TEXT | нет | Когда ожидается оплата; только при `payment_mode = DATE` |
| `payment_mode` | TEXT | да | `DateMode`, по умолчанию `UNKNOWN` |
| `duration_minutes` | INTEGER | нет | Хронометраж |
| `units_label` | TEXT | нет | Что считаем: «сниппетов», «серий» |
| `units_total` | INTEGER | нет | Сколько всего единиц |
| `units_done` | INTEGER | да | Сколько закрыто, по умолчанию 0; не больше `units_total` |
| `notes` | TEXT | нет | Заметки |
| `created_at` | INTEGER | да | Unix ms |
| `updated_at` | INTEGER | да | Unix ms |
| `archived_at` | INTEGER | нет | Метка закрытия/архивации (Unix ms): проект вне активной работы |
| `archive_reason` | TEXT | нет | Причина: `COMPLETED` (завершён) \| `CANCELLED` (отменён/архив) \| `null` |

Индексы: `status`, `deadline`.

### `project_extras`

Доплаты: доп. задачи, доп. минуты, пересъёмка.

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект, каскадное удаление |
| `title` | TEXT | да | За что доплата |
| `amount_minor` | INTEGER | да | Сумма |
| `date` | TEXT | да | Дата, `YYYY-MM-DD` |
| `note` | TEXT | нет | Заметка |
| `created_at` | INTEGER | да | Unix ms |

Индексы: `project_id`.

### `payments`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект, каскадное удаление |
| `amount_minor` | INTEGER | да | Сумма в валюте платежа |
| `currency` | TEXT | да | Валюта платежа |
| `fx_rate_to_project` | REAL | нет | Курс к валюте проекта; обязателен, если валюты различаются |
| `paid_at` | TEXT | да | Дата платежа, `YYYY-MM-DD` |
| `method` | TEXT | да | `PaymentMethod`, по умолчанию `TRANSFER` |
| `note` | TEXT | нет | Заметка |
| `created_at` | INTEGER | да | Unix ms |

Индексы: `project_id`, `paid_at`.

### `time_entries`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект, каскадное удаление |
| `date` | TEXT | да | Дата, `YYYY-MM-DD` |
| `hours` | REAL | да | Отработано часов (1, 0.5, 8…) |
| `note` | TEXT | нет | Заметка |
| `created_at` | INTEGER | да | Unix ms |

Индексы: `project_id`, `date`.

### `revisions`

Журнал кругов правок. Денег не хранит: платные правки оформляются доплатой.

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект, каскадное удаление |
| `round_number` | INTEGER | да | Номер круга |
| `is_paid` | INTEGER | да | 0/1 |
| `note` | TEXT | нет | Заметка |
| `created_at` | INTEGER | да | Unix ms |

Индексы: `project_id`.

## Расчёты

Все расчёты — чистые функции в `src/lib/derived.ts`, покрыты тестами.

### Часы

```
hours = Σ time_entries.hours
```

### База проекта

```
billingBaseMinor =
  billing_type = HOURLY ? round(hourly_rate_minor × hours)
                        : (fixed_amount_minor ?? 0)
```

### Стоимость проекта

```
extrasMinor = Σ project_extras.amount_minor
earnedMinor = billingBaseMinor + extrasMinor
```

### Оплачено (в валюте проекта)

```
paidInProjectCurrency = Σ payments:
  если payment.currency == project.currency → amount_minor
  иначе → round(amount_minor × fx_rate_to_project)
```

### Долг

```
debtMinor = earnedMinor − paidInProjectCurrency
```

Отрицательный долг = переплата.

### Статус оплаты

| Условие | Статус |
|---|---|
| `paid >= earned` и `earned > 0` или `paid > 0` | `PAID` |
| `0 < paid < earned` | `PARTIAL` |
| `paid == 0` | `UNPAID` |

`paymentState` вычисляется и в БД не хранится.

### Кто попадает в дебиторку

```
isBillable =
  если archived_at != null:
    archive_reason = CANCELLED → false
    archive_reason = COMPLETED → true
    иначе → status ∈ { IN_PROGRESS, REVIEW, REVISIONS, DELIVERY }
  иначе → status ∈ { IN_PROGRESS, REVIEW, REVISIONS, DELIVERY }
```

Проекты в «Обсуждении» и «Жду материал» показывают сумму в карточке, но не попадают в общий долг: деньги ещё не заработаны. Завершённые проекты (`COMPLETED`) с долгом остаются в дебиторке, а отменённые (`CANCELLED`) в дебиторку не попадают.

### Просрочка

```
dueDate = payment_mode = DATE и payment_due_date задан ? payment_due_date
        : payment_mode = FLOATING                       ? null
        : deadline_mode = DATE и deadline задан         ? deadline
        : null
isOverdue = debtMinor > 0 AND dueDate != null AND dueDate < today
overdueDays = differenceInCalendarDays(today, dueDate)
```

Режим `FLOATING` не привязывается к дедлайну и не уходит в просрочку. Режим `UNKNOWN` без даты оплаты берёт дату дедлайна (если у дедлайна режим `DATE`).

### Налог НПД

```
taxRate = entity_type = INDIVIDUAL ? 4 : 6      (проценты)
taxMinor(amount, entityType) = round(amount × taxRate / 100)
```

- В карточке проекта налог считается с оплаченной суммы.
- В «Финансах» — с поступивших платежей за выбранный месяц, раздельно по валютам платежей.
- Это оценка: расходы не вычитаются, валюты не конвертируются.

### Объём проекта

```
unitsTotal  — план (например, 6 сниппетов)
unitsDone   — закрыто, 0 ≤ unitsDone ≤ unitsTotal
progress    = unitsTotal > 0 ? round(unitsDone / unitsTotal × 100) : 0
```

Объём не связан с оплатой: это отдельный счётчик готовности.

### Сортировка таблицы проектов

Чистые функции в `src/lib/sorting.ts`, покрыты тестами. Работают на уже
прочитанных строках: запрос в БД не меняется.

| Колонка | Ключ | Правило |
|---|---|---|
| Проект | `title` | По алфавиту, `ru`, без учёта регистра |
| Заказчик | `client` | То же; проекты без заказчика — в конце |
| Статус | `status` | По шкале работы (`DISCUSSION` → `DELIVERY`), не по алфавиту |
| Дедлайн | `deadline` | Только при `deadline_mode = DATE`; `FLOATING`/`UNKNOWN` — в конце |
| Дата закрытия | `archivedAt` | На вкладках «Завершённые» и «Архив», по `archived_at` |
| Объём | `units` | По доле `units_done / units_total`; без объёма — в конце |
| Стоимость | `earned` | Сначала группировка по валюте, внутри — по сумме |
| Оплачено | `paid` | То же |
| Долг | `debt` | То же |

Общие правила:

- **Пустое значение — всегда в конце**, независимо от направления. Иначе при
  сортировке «по возрастанию» первыми шли бы проекты без дедлайна.
- **Валюты не смешиваются**: суммы разных валют не сравниваются между собой,
  порядок валют — `RUB`, `USD`, `EUR`, неизвестные — после них. Это то же
  правило, что в ADR-007.
- **При равных значениях** порядок стабилизируется по названию проекта, чтобы
  строки не «прыгали» между запросами.
- **Направление по умолчанию**: текст — по возрастанию, числа и даты — по убыванию.
- Без параметра `sort` сохраняется исходный порядок — `updatedAt` убыв.

### Показатели дашборда

Чистая группировка и сортировка реализованы в `src/lib/dashboard-logic.ts` (`buildDashboardData`, `sortDebtors`) и покрыты тестами.

| Блок | Правило |
|---|---|
| «Требует внимания» | горящие дедлайны (`deadline_mode = DATE`, `≤ 3` дн. или просрочен) и просроченные оплаты по `isBillable` |
| «В работе и правки» | активные со статусом `IN_PROGRESS`, `REVISIONS` (сортировка: просроченные → близкие → `REVISIONS` раньше `IN_PROGRESS`) |
| «Можно закрыть» | активные со статусом `DELIVERY` и `debtMinor ≤ 0` |
| «Обсуждение» | активные со статусом `DISCUSSION` |
| «Ждут заказчика» | активные со статусом `AWAITING_MATERIAL`, `REVIEW` |
| «Ждут оплаты» | сданные (`DELIVERY`) и завершённые (`COMPLETED`) проекты с `debtMinor > 0` |
| «К получению» | `Σ debtMinor` по всем `isBillable` с долгом, раздельно по валютам, с суммой просрочки и числом проектов |

В карточке проекта `status_changed_at` и `created_at` выводятся справочной строкой в шапке шкалы статуса («Создан … · В статусе с …»); в списках и на дашборде возраст статуса не показывается.

### Годовая сводка

```text
для каждого payment с paid_at, начинающимся на выбранный год:
  month = MM − 1
  received[currency][month] += amount_minor
  tax[currency][month]      += taxMinor(amount_minor, entity_type проекта)
```

Всегда 12 месяцев на валюту, включая пустые; валюты не складываются между собой.
Порядок валют — как в `CURRENCIES` (RUB, USD, EUR), неизвестные — в конце.

Архивные проекты в «Ждут меня», «Ждут заказчика» и «Горит» не попадают. В годовую
сводку архивные проекты попадают: деньги по ним получены, налог с них платится.

## Мультивалютность

1. У проекта одна валюта договора — `projects.currency`.
2. Платёж по умолчанию в валюте проекта.
3. Если валюты различаются, `fx_rate_to_project` обязателен.
4. Долг проекта считается в валюте проекта.
5. Итоги на дашборде — раздельно по валютам проектов.
6. Журнал платежей — раздельно по валютам платежей.
7. Автоматических курсов нет. Пользователь вводит курс сам.

### Границы сумм

Деньги хранятся как `INTEGER`, а SQLite держит 64-битные целые: за пределами 2^53
JS уже не представляет число точно, а большее SQLite молча сохранит как `REAL`.
Поэтому в `money.ts` заданы потолки, и ввод за ними отклоняется:

| Константа | Значение | Что ограничивает |
|---|---|---|
| `MAX_AMOUNT_MINOR` | 10¹² копеек (10 млрд ₽) | одна сумма, доплата, платёж |
| `MAX_HOURS_PER_ENTRY` | 1000 | часы в одной записи |
| `MAX_FX_RATE` | 1000 | курс валюты к валюте проекта |

Произведения, которые считаются в `derived.ts`, остаются точными:
`MAX_AMOUNT_MINOR × MAX_HOURS_PER_ENTRY` и `MAX_AMOUNT_MINOR × MAX_FX_RATE`
оба меньше 2^53. Это закреплено тестом в `money.test.ts`.

## Миграции

- Схема описывается в `src/lib/db/schema.ts` (Drizzle).
- `npm run db:generate` создаёт SQL в `drizzle/`.
- `npm run db:migrate` применяет.
- При старте приложение проверяет и применяет миграции автоматически.
- Миграции только вперёд; откат — через бэкап.
- Миграции выполняются с `PRAGMA foreign_keys = OFF` (переключается до транзакции в `migrate.ts`), после — `PRAGMA foreign_key_check`. Это нужно для пересборки таблиц: SQLite не умеет удалять колонку с внешним ключом.
- `0003` переносит старые данные: сумма позиций сметы → `fixed_amount_minor`, дни → часы (×8), старые статусы → новые, способы оплаты → новые. `0004` удаляет `stages`, `quote_items`, `amount_minor` у правок и колонку `days`. `0005_add-archive-reason.sql` добавляет колонку `archive_reason` в `projects` и проставляет `'COMPLETED'` для уже закрытых проектов со статусом `DELIVERY`.

## Целостность

- `PRAGMA foreign_keys = ON` в рабочем режиме.
- `PRAGMA journal_mode = WAL`.
- Удаление проекта удаляет связанные `project_extras`, `payments`, `time_entries`, `revisions` (каскад).
- `units_done` не может превышать `units_total`: ограничение проверяется в Server Action.
- Даты хранятся только для режима `DATE`; при других режимах — `NULL`.
- `fixed_amount_minor` и `hourly_rate_minor` — `NULL`, если не заданы; пустая строка формы в `NULL` не превращается сама, это делает action.
