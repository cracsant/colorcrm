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
| Часовой пояс | локальный, Europe/Moscow |

## Перечисления

```ts
type Currency = "RUB" | "USD" | "EUR";

type ProjectType = "AD" | "MUSIC_VIDEO" | "FILM" | "SERIES" | "YOUTUBE" | "OTHER";

type ProjectStatus =
  | "LEAD" | "QUOTED" | "APPROVED" | "IN_PROGRESS"
  | "REVIEW" | "REVISIONS" | "DELIVERED" | "PAID" | "CLOSED"
  | "ON_HOLD" | "CANCELLED";

type StageKind =
  | "CONFORM" | "PRIMARY" | "SECONDARY" | "LOOK_DEV"
  | "REVIEW" | "REVISIONS" | "FINAL" | "DELIVERY";

type StageStatus = "PENDING" | "ACTIVE" | "DONE";

type QuoteItemKind = "FIXED" | "DAY" | "HOUR" | "MINUTE" | "CUSTOM";

type PaymentMethod = "BANK" | "CARD" | "CASH" | "CRYPTO" | "OTHER";

/** Срок: конкретная дата, плавающий (без даты) или неизвестен. */
type DateMode = "DATE" | "FLOATING" | "UNKNOWN";

/** Заказчик: физлицо (НПД 4%) или юрлицо (НПД 6%). */
type EntityType = "INDIVIDUAL" | "LEGAL";
```

## ERD

```
Project 1 ──── * Stage
    │
    ├── * QuoteItem
    ├── * Payment
    ├── * TimeEntry
    └── * Revision
```

Клиенты как отдельная сущность не ведутся: у проекта есть необязательное текстовое поле `client_name`. Отдельной таблицы настроек нет — все параметры проекта живут в самом проекте.

## Таблицы

### `projects`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `title` | TEXT | да | Название проекта |
| `client_name` | TEXT | нет | Заказчик, свободный текст |
| `type` | TEXT | да | `ProjectType` |
| `status` | TEXT | да | `ProjectStatus`, по умолчанию `LEAD` |
| `currency` | TEXT | да | Валюта договора |
| `entity_type` | TEXT | да | `EntityType`, по умолчанию `LEGAL`; задаёт ставку налога |
| `deadline` | TEXT | нет | Дедлайн, `YYYY-MM-DD`; заполнен только при `deadline_mode = DATE` |
| `deadline_mode` | TEXT | да | `DateMode`, по умолчанию `UNKNOWN` |
| `payment_due_date` | TEXT | нет | Когда ожидается оплата; заполнен только при `payment_mode = DATE` |
| `payment_mode` | TEXT | да | `DateMode`, по умолчанию `UNKNOWN` |
| `duration_minutes` | INTEGER | нет | Хронометраж для расчёта по минутам |
| `units_label` | TEXT | нет | Что считаем: «сниппетов», «серий» |
| `units_total` | INTEGER | нет | Сколько всего единиц |
| `units_done` | INTEGER | да | Сколько закрыто, по умолчанию 0; не больше `units_total` |
| `notes` | TEXT | нет | Заметки |
| `created_at` | INTEGER | да | Unix ms |
| `updated_at` | INTEGER | да | Unix ms |
| `archived_at` | INTEGER | нет | Архив |

Индексы: `status`, `deadline`.

### `stages`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект |
| `kind` | TEXT | да | `StageKind` |
| `status` | TEXT | да | `StageStatus`, по умолчанию `PENDING` |
| `order_index` | INTEGER | да | Порядок в цепочке |
| `due_date` | TEXT | нет | Срок этапа |
| `completed_at` | INTEGER | нет | Когда завершён |
| `note` | TEXT | нет | Заметка |

Индексы: `project_id`.

### `quote_items`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект |
| `title` | TEXT | да | Название позиции |
| `kind` | TEXT | да | `QuoteItemKind` |
| `qty` | REAL | да | Количество (дни, минуты, штуки) |
| `unit_price_minor` | INTEGER | да | Цена за единицу, минорные |
| `amount_minor` | INTEGER | да | `round(qty × unit_price_minor)`, хранится для стабильности |
| `order_index` | INTEGER | да | Порядок |
| `note` | TEXT | нет | Заметка |

Индексы: `project_id`.

### `payments`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект |
| `amount_minor` | INTEGER | да | Сумма в валюте платежа |
| `currency` | TEXT | да | Валюта платежа |
| `fx_rate_to_project` | REAL | нет | Курс к валюте проекта; обязателен, если валюты различаются |
| `paid_at` | TEXT | да | Дата платежа, `YYYY-MM-DD` |
| `method` | TEXT | да | `PaymentMethod` |
| `note` | TEXT | нет | Заметка |
| `created_at` | INTEGER | да | Unix ms |

Индексы: `project_id`, `paid_at`.

### `time_entries`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект |
| `date` | TEXT | да | Дата, `YYYY-MM-DD` |
| `days` | REAL | да | Количество смен (1, 0.5 и т.д.) |
| `note` | TEXT | нет | Заметка |
| `created_at` | INTEGER | да | Unix ms |

Индексы: `project_id`, `date`.

### `revisions`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `project_id` | TEXT FK → projects.id | да | Проект |
| `round_number` | INTEGER | да | Номер круга |
| `is_paid` | INTEGER | да | 0/1 |
| `amount_minor` | INTEGER | нет | Сумма, если платный |
| `note` | TEXT | нет | Заметка |
| `created_at` | INTEGER | да | Unix ms |

Индексы: `project_id`.

## Расчёты

Все расчёты — чистые функции в `src/lib/derived.ts`, покрыты тестами.

### Сумма договора

```
contractAmountMinor = Σ quote_items.amount_minor
```

### Оплачено (в валюте проекта)

```
paidInProjectCurrency = Σ payments:
  если payment.currency == project.currency → amount_minor
  иначе → round(amount_minor × fx_rate_to_project)
```

### Долг

```
debtMinor = contractAmountMinor − paidInProjectCurrency
```

Отрицательный долг = переплата, показывается отдельно.

### Статус оплаты

| Условие | Статус |
|---|---|
| `debt == 0` | `PAID` |
| `0 < paid < contract` | `PARTIAL` |
| `paid == 0` | `UNPAID` |

> `projects.status` — рабочий статус, который пользователь двигает вручную (в нём есть `PAID` как этап закрытия). `paymentState` — вычисляемый и в БД не хранится. Если рабочий статус `PAID`, а долг больше нуля, интерфейс показывает расхождение, а не скрывает его.

### Просрочка

```
dueDate = payment_mode = DATE и payment_due_date задан ? payment_due_date
        : deadline_mode = DATE и deadline задан      ? deadline
        : null
isOverdue = debtMinor > 0 AND dueDate != null AND dueDate < today
overdueDays = differenceInCalendarDays(today, dueDate)
```

Режимы `FLOATING` и `UNKNOWN` не создают дату: такие проекты не попадают в просрочку и в блок «Горит». При смене режима дата очищается (`null`), чтобы в базе не оставался устаревший срок.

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

Объём не связан со сметой и этапами: это отдельный счётчик готовности.

### План и факт смен

```
planDays = Σ quote_items.qty WHERE kind = 'DAY'
factDays = Σ time_entries.days
```

### Показатели дашборда

| Блок | Правило |
|---|---|
| «Горит» | `deadline_mode = DATE`, `deadline` в ближайшие 3 дня или просрочен, статус не `CLOSED`/`CANCELLED` |
| «Должны мне» | `Σ debtMinor` по проектам, сгруппировано по `project.currency`, с числом проектов |
| «Сдано, но не оплачено» | `status = DELIVERED AND debtMinor > 0` |
| «На ревью» | `status = REVIEW`, сортировка по давности |

## Мультивалютность

1. У проекта одна валюта договора — `projects.currency`.
2. Платёж по умолчанию в валюте проекта.
3. Если валюты различаются, `fx_rate_to_project` обязателен.
4. Долг проекта считается в валюте проекта.
5. Итоги на дашборде — раздельно по валютам проектов.
6. Журнал платежей — раздельно по валютам платежей.
7. Автоматических курсов нет. Пользователь вводит курс сам.

## Миграции

- Схема описывается в `src/lib/db/schema.ts` (Drizzle).
- `npm run db:generate` создаёт SQL в `drizzle/`.
- `npm run db:migrate` применяет.
- При старте приложение проверяет и применяет миграции автоматически.
- Миграции только вперёд; откат — через бэкап.
- Миграции выполняются с `PRAGMA foreign_keys = OFF` (переключается до транзакции в `migrate.ts`), после — `PRAGMA foreign_key_check`. Это нужно для пересборки таблиц: SQLite не умеет удалять колонку с внешним ключом.

## Целостность

- `PRAGMA foreign_keys = ON` в рабочем режиме.
- `PRAGMA journal_mode = WAL`.
- Удаление проекта удаляет связанные `stages`, `quote_items`, `payments`, `time_entries`, `revisions` (каскад).
- `units_done` не может превышать `units_total`: ограничение проверяется в Server Action.
- Даты хранятся только для режима `DATE`; при других режимах — `NULL`.
