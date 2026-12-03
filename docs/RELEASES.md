# Ветки и релизы

## Модель

| Ветка | Что это | Правила |
|---|---|---|
| `dev` | Рабочая ветка | Здесь идёт разработка. Можно ломать, коммитить часто |
| `main` | Стабильное состояние | Только проверенные изменения, прошедшие `npm run verify` |

Релизы — это **собранные папки `dist\ColorCRM`**, а не ветка. Сборка весит ~157 МБ (внутри `node.exe`), хранить её в git бессмысленно: она полностью воспроизводится командой `npm run package:portable`.

## Повседневный цикл

```bash
git switch dev              # работаем здесь
# ... правки ...
npm run verify              # типы, линт, тесты, сборка
git commit -am "что сделано"

# когда версия готова к использованию
git switch main
git merge dev
npm run package:portable    # собрать dist\ColorCRM (ярлык не трогает)
git tag v2.1.0
git switch dev
```

## Версии

- `package.json` → `version` — версия приложения.
- Тег `vX.Y.Z` на `main` — зафиксированное состояние кода.
- `dist\ColorCRM\version.txt` — дата сборки, версия Node и Next.js. Пишется автоматически при `npm run package:portable`.

Схема: `MAJOR.MINOR.PATCH`.

- `PATCH` — исправления, полировка.
- `MINOR` — новые возможности (например, редактор шаблонов этапов).
- `MAJOR` — смена модели данных или переезд на Tauri.

## Что не попадает в git

`dist/`, `node_modules/`, `.next/`, базы `*.db`, логи, состояние лаунчера — всё в `.gitignore`.

## GitHub и публикация релизов

Удалённый репозиторий (`origin`): `https://github.com/cracsant/colorcrm`.

- На GitHub публикуется **только ветка `main`** и теги версий `vX.Y.Z` (`git push origin main && git push origin --tags`).
- Ветка `dev` остаётся локальной (при желании для небольших правок допустимо работать в `main` напрямую, если пройдены проверки `npm run verify`).
- Внешних зависимостей приложение от GitHub не получает: туда уезжает только исходный код, пользовательские базы (`*.db`, `data\`) и логи закрыты `.gitignore`.

### Публикация портативной сборки в GitHub Releases

Готовая сборка для Windows прикрепляется как ZIP-архив к релизу на теге `vX.Y.Z` (раздел **Releases**, не Packages):

1. Пересобрать `dist\ColorCRM` командой `npm run package:portable`.
2. Убедиться, что в `dist\ColorCRM\data\` нет пользовательских баз (`*.db`, `*.db-wal`, `*.db-shm`), логов и профиля Edge — только `README.txt`.
3. Упаковать папку `dist\ColorCRM` в `ColorCRM-vX.Y.Z-win-x64.zip` (с корневой папкой `ColorCRM/` внутри архива) и посчитать SHA-256.
4. Создать Release на теге `vX.Y.Z` в GitHub и прикрепить ZIP-архив.
