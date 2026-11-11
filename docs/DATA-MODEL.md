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

type ClientKind = "STUDIO" | "PRODUCTION" | "DIRECTOR" | "BRAND" | "AGENCY" | "OTHER";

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

type TaxRegime = "SELF_EMPLOYED" | "IP" | "INDIVIDUAL";
```

## ERD

```
Client 1 ──── * Project 1 ──── * Stage
                   │
                   ├── * QuoteItem
                   ├── * Payment
                   ├── * TimeEntry
                   └── * Revision

Setting — отдельная key-value таблица
```

## Таблицы

### `clients`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `name` | TEXT | да | Название клиента / студии |
| `kind` | TEXT | да | `ClientKind` |
| `contact_name` | TEXT | нет | Контактное лицо |
| `email` | TEXT | нет | Почта |
| `phone` | TEXT | нет | Телефон |
| `telegram` | TEXT | нет | Telegram |
| `legal_name` | TEXT | нет | Юрлицо / ИП |
| `inn` | TEXT | нет | ИНН |
| `default_currency` | TEXT | да | Валюта по умолчанию, `RUB` |
| `note` | TEXT | нет | Заметка |
| `created_at` | INTEGER | да | Unix ms |
| `updated_at` | INTEGER | да | Unix ms |

Индексы: `name`.

### `projects`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `id` | TEXT PK | да | UUID |
| `client_id` | TEXT FK → clients.id | да | Клиент |
| `title` | TEXT | да | Название проекта |
| `type` | TEXT | да | `ProjectType` |
| `status` | TEXT | да | `ProjectStatus`, по умолчанию `LEAD` |
| `currency` | TEXT | да | Валюта договора |
| `deadline` | TEXT | нет | Дедлайн, `YYYY-MM-DD` |
| `payment_due_date` | TEXT | нет | Когда ожидается оплата; если нет — берётся `deadline` |
| `duration_minutes` | INTEGER | нет | Хронометраж для расчёта по минутам |
| `notes` | TEXT | нет | Заметки |
| `created_at` | INTEGER | да | Unix ms |
| `updated_at` | INTEGER | да | Unix ms |
| `archived_at` | INTEGER | нет | Архив |

Индексы: `client_id`, `status`, `deadline`.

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

### `settings`

| Поле | Тип | Обяз. | Описание |
|---|---|---|---|
| `key` | TEXT PK | да | Ключ |
| `value` | TEXT | да | JSON-значение |

Ключи v1: `baseCurrency`, `taxRegime`, `taxRate`, `stageTemplates`, `backupKeep`, `lastBackupAt`.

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
dueDate = payment_due_date ?? deadline
isOverdue = debtMinor > 0 AND dueDate < today
overdueDays = differenceInCalendarDays(today, dueDate)
```

### План и факт смен

```
planDays = Σ quote_items.qty WHERE kind = 'DAY'
factDays = Σ time_entries.days
```

### Показатели дашборда

| Блок | Правило |
|---|---|
| «Горит» | `deadline` в ближайшие 3 дня или просрочен, статус не `CLOSED`/`CANCELLED` |
| «Должны мне» | `Σ debtMinor` по проектам, сгруппировано по `project.currency` |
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

## Целостность

- `PRAGMA foreign_keys = ON`.
- `PRAGMA journal_mode = WAL`.
- Удаление клиента с проектами запрещено на уровне UI: сначала архивировать проекты.
- Удаление проекта удаляет связанные `stages`, `quote_items`, `payments`, `time_entries`, `revisions` (каскад).
