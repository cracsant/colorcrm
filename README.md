<div align="center">

<img src="public/icon-192.png" width="80" height="80" alt="ColorCRM" />

# ColorCRM

**Self-hosted CRM для колориста-фрилансера.**  
Проекты, статусы готовности, оплата, дебиторка и учёт часов — на собственном сервере в Docker.  
Доступ с ПК и телефона (PWA), без сторонних облаков, телеметрии и подписок.

![Version](https://img.shields.io/badge/version-4.7.0-212126?style=flat-square)
![Next.js](https://img.shields.io/badge/Next.js-16-212126?style=flat-square&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-212126?style=flat-square&logo=typescript&logoColor=3178C6)
![SQLite](https://img.shields.io/badge/SQLite-WAL-212126?style=flat-square&logo=sqlite&logoColor=003B57)
![Docker](https://img.shields.io/badge/Docker-amd64%20%2F%20arm64-212126?style=flat-square&logo=docker&logoColor=2496ED)
![Self-Hosted](https://img.shields.io/badge/mode-self--hosted-212126?style=flat-square)

</div>

---

## Возможности

- **Проекты и канбан** — единая 6-шаговая шкала статусов (`Обсуждение → Жду материал → В работе → На проверке → Правки → Сдача`), канбан на 6 колонок в один экран на `1440 px` с drag-and-drop (и симметричной full-bleed `snap-center` каруселью с быстрой полосой колонок на смартфоне), прогрессом объёма («N из M») и быстрым `+1 ч`, таблица с сортировкой (включая мобильный селект и дату закрытия/архивации), экспорт выборки в CSV, дублирование проекта, три вкладки («Активные», «Завершённые», «Архив») и мгновенный многословный поиск по проектам, заказчикам и заметкам с ранжированием, подсветкой и сниппетами.
- **Сроки с режимами** — дедлайн и дата оплаты с режимом *Дата / Плавающий / Неизвестно*; просрочки считаются только по точным датам с учётом часового пояса (`TZ`).
- **Оплата и доплаты** — фикс за проект (с расчётом эффективной ставки ₽/ч) или почасовая (`ставка × часы`), отдельные записи доплат с датой, заказчик строкой с автоподсказкой и переходом к истории его проектов.
- **Платежи и дебиторка** — несколько платежей на проект в `RUB` / `USD` / `EUR`, ручной курс, запоминание последнего способа оплаты и подстановка остатка долга. В дебиторку попадают проекты от «В работе» и дальше + завершённые с неоплаченным остатком (отменённые в архиве не учитываются).
- **Учёт часов и правки** — журнал времени с навигацией по месяцам `← →`, пресетами `0.5 / 1 / 2 / 4 / 8 ч`, долями часов по проектам и журналом кругов правок.
- **Экран «Сегодня»** — единая сводная полоса (`В работе / Ждут клиента / Ждут оплаты / К получению`), компактная полоса срочных дедлайнов и просроченных оплат, разделение на производство («В работе и правки», «Можно закрыть», «Обсуждение») и ожидание от клиентов («Ждут заказчика», «Ждут оплаты») без дублей и сворачивание списков длиннее 5 строк.
- **Финансы и налоги** — вкладки «Обзор и дебиторка» и «Итоги года» с визуальной динамикой по месяцам, налог самозанятого 4% (физлицо) / 6% (юрлицо) с поступлений, экспорт в CSV за месяц или год (разделители `;` / `,` и заголовки автоматически подстраиваются под язык интерфейса `RU` / `EN`).
- **Интерфейс «Linear / Grading Suite» и iOS PWA** — глубокий нейтральный обсидиан (`#09090b / #0d0d10 / #131317`, `R≈G≈B` без цветового паразитного оттенка), двухъязычный интерфейс **RU / EN** (переключается мгновенно в Настройках и на `/login` через cookie `crm_locale`), жёсткий `h-dvh` каркас с непрозрачной верхней панелью и нативным нижним tab bar на смартфоне (без «наплывающего» iOS-размытия), режим скрытия сумм (`Shift+M`), горячие клавиши в EN/RU раскладках (`n`, `p`, `h`, `/`, `?`) и установка «На экран Домой» на iOS и Android.
- **Защита и надёжность 24/7** — однопользовательская авторизация через `CRM_USERNAME` + `CRM_PASSWORD` без таблиц пользователей и сторонних зависимостей, автосброс сессий при смене пароля, rate-limit, бэкап SQLite при старте и ежедневно в 04:00 (30 последних копий), скачивание текущей базы и любой копии в 1 клик, двухшаговый импорт `.db` с предпросмотром прямо из браузера (включая перенос с Windows без SSH), восстановление с автоперезапуском контейнера и корректный `SIGTERM` с `wal_checkpoint(TRUNCATE)`.

## Пять принципов

1. **Только на вашем сервере.** Никаких чужих облаков, внешних API, шрифтов с CDN и телеметрии.
2. **Долг считается, а не хранится.** `Σ стоимость и доплаты − Σ платежи` — рассинхрон невозможен.
3. **Валюты не смешиваются.** Итоги ведутся раздельно по `₽`, `$` и `€`; курс задаётся вручную.
4. **Деньги — целые копейки.** Все суммы хранятся в `INTEGER` в минорных единицах, без `float`.
5. **Один файл SQLite под страховкой.** Автобэкапы при старте и ежедневно в 04:00, мягкое закрытие при остановке контейнера.

## Быстрый старт

### 1. Docker Compose (продакшен)

Готовый multi-arch образ (`linux/amd64`, `linux/arm64`) публикуется в **GitHub Container Registry**: `ghcr.io/cracsant/colorcrm`.

1. Создайте папку и `docker-compose.yml` (образец — [`docker-compose.example.yml`](docker-compose.example.yml)):

```yaml
services:
  colorcrm:
    image: ghcr.io/cracsant/colorcrm:latest
    container_name: colorcrm
    restart: unless-stopped
    user: "1000:1000"
    read_only: true
    cap_drop:
      - ALL
    security_opt:
      - no-new-privileges:true
    tmpfs:
      - /tmp:size=128m,mode=1777
    environment:
      - TZ=Europe/Moscow
      - CRM_USERNAME=alex
      - CRM_PASSWORD=change-me-to-a-unique-password
    ports:
      - "127.0.0.1:3000:3000"
    volumes:
      - type: bind
        source: ./data
        target: /data
        bind:
          create_host_path: false
```

2. Заранее создайте папку данных и запустите контейнер (если разворачиваете в `/srv` или через `sudo`, выдайте права `sudo chown -R 1000:1000 ./data`; флаг `create_host_path: false` не даёт Docker молча создать `./data` от `root`):

```bash
mkdir -p ./data
chmod 600 docker-compose.yml
docker compose up -d
```

3. Опубликуйте `127.0.0.1:3000` наружу через reverse proxy с HTTPS (например, **Caddy**).

Подробная инструкция по развёртыванию, Caddy, бэкапам, обновлению и переносу базы с Windows — в **[docs/SELFHOST.md](docs/SELFHOST.md)**.

### 2. Обновление

```bash
docker compose pull && docker compose up -d
```

### 3. Локальная разработка

Требуется **Node.js ≥ 22**.

```bash
git clone https://github.com/cracsant/colorcrm.git
cd colorcrm
npm ci --ignore-scripts
npm run dev
```

Приложение откроется на `http://127.0.0.1:3000` (в локальной разработке без `CRM_PASSWORD` и `CRM_REQUIRE_AUTH` вход не требуется; для проверки авторизации передайте `CRM_PASSWORD=test npm run dev`).

## Хранение данных и бэкапы

| Режим | База SQLite | Бэкапы (последние 30) |
|---|---|---|
| Docker (`CRM_DATA_DIR=/data`) | `./data/crm.db` | `./data/backups/` |
| Локальная разработка | `Documents/ColorCRM/crm.db` | `Documents/ColorCRM/backups/` |

Автобэкап создаётся при каждом старте и ежедневно в 04:00 (по `TZ`). В разделе «Настройки» можно скачать свежий консистентный снимок базы или любую копию из списка, а также импортировать `.db` (например, со старой Windows-версии) с проверкой целостности, предпросмотром количества записей и автоперезапуском контейнера.

## Стек и структура

**Стек:** Next.js 16 (App Router) · React 19 · TypeScript (strict) · SQLite (`better-sqlite3`, WAL) · Drizzle ORM · Tailwind CSS · zod · date-fns · lucide-react · sonner · Vitest · Docker

```text
├── src/
│   ├── proxy.ts            # Node.js proxy: авторизация маршрутов, API и Server Actions
│   ├── instrumentation.ts  # Старт: .auth-secret, restore/backup, миграции, планировщик, SIGTERM
│   ├── app/
│   │   ├── (app)/          # Экраны: Сегодня, Проекты, Финансы, Часы, Настройки
│   │   ├── login/          # Экран входа
│   │   ├── api/            # /api/auth/*, /api/backup/*, /api/export/payments, /api/health
│   │   └── manifest.ts     # PWA-манифест
│   ├── components/         # UI-компоненты и доменные модули
│   └── lib/
│       ├── db/             # Схема Drizzle, подключение, PRAGMA, checkpoint/close, миграции
│       ├── actions/        # Server Actions (assertActionAuth + zod)
│       ├── queries/        # Серверные выборки и расчёты
│       └── auth.ts / money.ts / dates.ts / backup*.ts / restore.ts
├── drizzle/                # SQL-миграции
├── scripts/                # Иконки, аудит экспортов, бэкап, миграция, seed
├── Dockerfile              # Multi-stage образ (node:26-trixie-slim, non-root, a+rX /app)
├── docker-compose.example.yml  # Образец конфигурации (user: "1000:1000")
├── .github/workflows/      # CI verify + публикация multi-arch образа в ghcr.io
└── docs/                   # Self-hosted гайд, архитектура, модель данных, безопасность, ADR
```

## Команды

| Команда | Действие |
|---|---|
| `npm run dev` | Запуск в режиме разработки |
| `npm run build` | Production-сборка Next.js (`standalone`) |
| `npm run start` | Запуск production-сервера на `127.0.0.1` |
| `npm run verify` | Полная проверка: типы + линт + тесты + сборка |
| `npm run typecheck` | Проверка типов (`tsc --noEmit`) |
| `npm run lint` | Линтер (`eslint .`) |
| `npm run format` | Форматирование кода Prettier |
| `npm run format:check` | Проверка форматирования Prettier |
| `npm run test` | Юнит-тесты (Vitest) |
| `npm run audit:exports` | Поиск неиспользуемых экспортов |
| `npm run icons` | Пересобрать иконки и фавикон из SVG |
| `npm run db:generate` | Сгенерировать SQL-миграцию из схемы |
| `npm run db:migrate` | Применить миграции |
| `npm run backup` | Ручной бэкап базы |
| `npm run db:studio` | Drizzle Studio |

## Документация

| Файл | О чём |
|---|---|
| [docs/SELFHOST.md](docs/SELFHOST.md) | Развёртывание в Docker, Caddy, бэкапы, обновление, перенос базы с Windows |
| [docs/PRODUCT.md](docs/PRODUCT.md) | Продукт, границы, сценарии |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Архитектура, слои, авторизация, бэкапы и SIGTERM |
| [docs/RELEASES.md](docs/RELEASES.md) | Версионирование, GitHub Actions и релизы в `ghcr.io` |
| [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | Схема БД, поля и формулы расчётов |
| [docs/UI.md](docs/UI.md) | Экраны, дизайн-токены, горячие клавиши, PWA |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Пройденные этапы и возможные доработки |
| [docs/CONVENTIONS.md](docs/CONVENTIONS.md) | Соглашения по коду, деньгам, датам, тестам |
| [docs/QUALITY.md](docs/QUALITY.md) | Проверки, тесты и гейт `npm run verify` |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Журнал архитектурных решений (ADR) |
| [docs/SECURITY.md](docs/SECURITY.md) | Модель угроз, авторизация и аудит безопасности |
| [docs/JOURNAL.md](docs/JOURNAL.md) | Журнал изменений |
| [TASKS.md](TASKS.md) | Текущие задачи и последняя закрытая веха |
| [AGENTS.md](AGENTS.md) | Контекст проекта, правила и команды для агентов |
