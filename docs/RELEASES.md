# Ветки и релизы

## Модель веток

| Ветка | Что это | Правила |
|---|---|---|
| `dev` | Рабочая ветка | Здесь идёт разработка и проверки. В `origin` не пушится |
| `main` | Стабильное состояние | Только проверенные изменения, прошедшие `npm run verify` и Docker-проверку |

Начиная с **v4.0.0**, артефакт релиза — **multi-arch Docker-образ** (`linux/amd64`, `linux/arm64`) в **GitHub Container Registry**: `ghcr.io/cracsant/colorcrm`. Портативные ZIP-сборки для Windows больше не выпускаются.

## Повседневный цикл

```bash
git switch dev              # работаем здесь
# ... правки ...
npm run verify              # типы, линт, тесты, сборка
npm run audit:exports       # проверка мёртвого кода
git commit -am "что сделано"

# когда релиз готов и проверен в Docker
git switch main
git merge --ff-only dev
git tag -a vX.Y.Z -m "vX.Y.Z: краткое описание релиза"
git push origin main
git push origin vX.Y.Z
git switch dev
```

## Версии

- `package.json` → `version` — версия приложения (отображается в «Настройках»).
- Тег `vX.Y.Z` на `main` — зафиксированное состояние кода и триггер сборки Docker-образа.

Схема: `MAJOR.MINOR.PATCH`.

- `PATCH` — исправления, полировка, мобильные правки.
- `MINOR` — новые возможности и улучшения UX.
- `MAJOR` — смена модели данных или способа поставки (`v4.0.0` — переход на Docker-only).

## Что не попадает в git и Docker-образ

- В `.gitignore`: `node_modules/`, `.next/`, `dist/`, `data/`, `.tmp-*/`, `*.db*`, `.env*`, реальный `docker-compose.yml` с паролем.
- В `.dockerignore`: `.git`, `node_modules`, `.next`, `data`, `*.db*`, `.env*`, `docker-compose*.yml`, `docs`, `AGENTS.md`, `LICENSE`, `scripts`. В образ никогда не попадают пользовательские базы, бэкапы и секреты.

## GitHub Actions и `ghcr.io`

Удалённый репозиторий (`origin`): `https://github.com/cracsant/colorcrm`.

На каждый `push` в `main` и `pull_request` запускается `.github/workflows/ci.yml` (`format:check` + `verify`).

При пуше тега `vX.Y.Z` автоматически запускается `.github/workflows/docker-publish.yml`:
1. Джоба `verify` прогоняет `npm ci --ignore-scripts`, `npm run format:check` и `npm run verify` (typecheck + lint + test + build).
2. Джоба `docker` (после зелёного `verify`) собирает multi-arch образ (`linux/amd64`, `linux/arm64`) и публикует в **`ghcr.io/cracsant/colorcrm`** с тегами:
   - `:vX.Y.Z`
   - `:vX.Y`
   - `:latest` (для стабильных тегов без пререлизного суффикса)

Также предусмотрен ручной запуск через `workflow_dispatch`.

### Оформление GitHub Release

После того как workflow `Publish Docker Image` завершится успешно:
1. Открыть **Releases → Draft a new release** и выбрать тег `vX.Y.Z`.
2. Описать список изменений (changelog), указать ссылку на образ `ghcr.io/cracsant/colorcrm:vX.Y.Z`, команду обновления на сервере и актуальный пример `docker-compose.yml`:
   ```bash
   docker compose pull && docker compose up -d
   ```
3. Архивы прикреплять не нужно — весь рантайм поставляется через `ghcr.io`.
