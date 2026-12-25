# Задачи

**Текущая версия:** `v4.7.0` · **Статус:** все запланированные вехи закрыты.

---

## Текущие задачи

Открытых задач нет. Возможные будущие улучшения зафиксированы в [docs/ROADMAP.md](docs/ROADMAP.md), полная хронология всех релизов (`v1.0.0` – `v4.7.0`) — в [docs/JOURNAL.md](docs/JOURNAL.md).

---

## Последние закрытые вехи

### M24 — Мобильный канбан, экспорт проектов CSV, оптимизация и полировка UI (`v4.7.0`)

- [x] Мобильный канбан (`ProjectsKanban`): симметричная full-bleed `snap-center` карусель (`-mx-4 px-4 gap-3`, `w-[calc(100%-16px)]`, без скроллбара на `< sm`) + верхняя полоса пиллов-колонок со счётчиками и плавным переходом в 1 тап
- [x] Баги и краевые случаи: округление `hoursTotal()` в `byProject` на `/time` (устранён float-дрейф), валидаторы `parseMonthIso()` / `parseYearParam()` для URL на `/finance`, `/time` и `/api/export/payments`, закрытие меню `TopBar` / `ProjectMoreMenu` по `pointerdown` (iOS Safari), год `useTodayIso()` в `ProjectStatusBar`, скролл `/login` через `my-auto` без обрезки верха, `earnedMinor` в fallback-опциях `PaymentDialog`
- [x] Функциональность и UI: экспорт проектов в CSV (`/api/export/projects`, с учётом фильтров/сортировки и `RU/EN`), контекстные кнопки `+ Часы` (`/time`) и `+ Платёж` (`/finance`) с датой выбранного месяца, сводка состояния бэкапов в «Настройках» (число, размер, предупреждение при возрасте > 48 ч), кастомный `<Select>` со стрелкой Lucide, контрастный трек баров (`bg-surface-3`), вертикальная акцентная полоска в `AppSidebar`, убран дубль `CloseProjectDialog` на «Сдаче», KPI «Ждут оплаты» → `#awaiting-payment` + сворачивание полосы «Требует внимания» (`limit={6}`)
- [x] Оптимизация и структура кода: убрана 3-кратная сериализация проектов `AppLayout → AppShell` (`src/lib/project-options.ts`), вынесен единый `computeProjectMetrics()` в `derived.ts`, добавлены `getAllExtrasCached()` / `getAllTimeEntriesCached()`, запросы на `/finance` разделены по вкладкам, декомпозированы 4 крупные страницы (`page.tsx`, `projects/page.tsx`, `projects/[id]/page.tsx`, `finance/page.tsx`) на модульные `_components/`, добавлены тесты (`dates.test.ts`, `derived.test.ts`, `project-options.test.ts`)

### Репозиторий, документация, Docker-конфиг и CI (`v4.6.1`)

- [x] Переход с `CLAUDE.md` на кросс-агентный стандарт `AGENTS.md`, `create_host_path: false` в `docker-compose.example.yml`, чистка неиспользуемых иконок `public/ColorCRM.{ico,svg}`, единые `LF`, `LICENSE` (MIT), CI (`ci.yml`), `dependabot.yml` и синхронизация документации
