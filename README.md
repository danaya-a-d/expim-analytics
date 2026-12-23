# EXPIM Analytics

Прототип управленческой аналитики для продаж на Ozon и Wildberries.

**Демо: https://expim-analytics-eight.vercel.app/**

| Что | Где |
|---|---|
| Задание №1: архитектура и структура данных | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), SQL-описание базы — [prisma/migrations](prisma/migrations) |
| Задание №2: работающий прототип | [демо](https://expim-analytics-eight.vercel.app/) или [локальный запуск](#запуск), код — [src](src) |
| Задание №3: развитие и эксплуатация | [docs/ANSWERS.md](docs/ANSWERS.md) |
| Что сделано, ограничения и дальнейшие шаги | [docs/ANSWERS.md](docs/ANSWERS.md#что-сделано-и-что-дальше) |
| SQL-запрос для отчётности | [src/server/profit-report.ts](src/server/profit-report.ts) — прибыль, [src/server/stock-report.ts](src/server/stock-report.ts) — остатки |
| Тесты | [src/domain/fifo.test.ts](src/domain/fifo.test.ts) — FIFO, [tests/integration/reports.test.ts](tests/integration/reports.test.ts) — отчёты и операции на PostgreSQL; остальные — `*.test.ts` рядом с кодом |

Одна страница показывает прибыль, расходы и остатки за период. Из любого показателя прибыли можно дойти до отдельной продажи и формулы её расчёта.

Стек: Next.js (App Router), TypeScript, PostgreSQL 16, Prisma 7, Vitest.

## Запуск

Нужны Git, Node.js 22.12+ и запущенный Docker. Порты 5433 и 3000 должны быть свободны. Команды подходят для Bash и PowerShell.

```bash
git clone https://github.com/danaya-a-d/expim-analytics.git
cd expim-analytics
cp .env.example .env
docker compose up -d --wait   # PostgreSQL на порту 5433
npm ci
npm run db:migrate
npm run db:seed               # очищает все таблицы и загружает данные из задания
npm run dev                   # http://localhost:3000
```

На странице должны быть прибыль 1 610 ₽ и остатки 2 800 ₽.

Production-сборка: `npm run build`, затем `npm start`.

Проверки: `npm test`, `npm run typecheck`, `npm run lint`. Их же и production-сборку запускает GitHub Actions на каждый push и pull request: [.github/workflows/ci.yml](.github/workflows/ci.yml).

Интеграционные тесты работают с отдельной базой из `TEST_DATABASE_URL`. Она создаётся автоматически, её имя должно заканчиваться на `_test`. Без базы можно запустить `npm run test:unit`.

## Деплой на Vercel и Neon

Vercel запускает `npm run vercel-build`: сначала миграции, затем сборку. Функции работают в регионе `fra1` (Франкфурт, `vercel.json`), поэтому базу Neon создавайте в AWS Europe (Frankfurt).

Переменные окружения, только для Production:

- `DATABASE_URL` — строка с пулом соединений (`-pooler` в адресе), для приложения.
- `DIRECT_URL` — прямая строка, для миграций. Если не задана, миграции идут через `DATABASE_URL`.

База после первого деплоя пустая: откройте страницу и нажмите «Загрузить данные из задания».

## Устройство

- `src/domain/fifo.ts` — FIFO, чистая функция без зависимости от БД.
- `src/server/recalculate-fifo.ts` — пересчёт аллокаций товара в транзакции: сначала удаляет старые, затем создаёт новые.
- `src/domain/profit.ts` — группировка прибыли по товарам и площадкам.
- `src/app/page.tsx`, `src/app/actions.ts` — страница и Server Actions.
- `src/domain/expenses.ts` — текстовые выводы о расходах.
- `src/app/fonts/` — шрифт Golos Text и его лицензия (SIL OFL 1.1).
- `src/components/` — интерфейс, без UI-китов и библиотек графиков.
- `src/server/dashboard.ts` — все данные страницы из одного снимка базы.
- `src/server/lists.ts` — списки продаж и поступлений за период.
- `src/server/profit-report.ts` — SQL-отчёт по прибыли: товар + площадка и итог за период.
- `src/server/stock-report.ts` — остатки на дату по партиям и товарам.
- `src/server/sale-details.ts` — расшифровка прибыли одной продажи.
- `src/server/operations.ts` — `addPurchase` и `addSale`: проверка ввода, запись и пересчёт FIFO в одной транзакции.
- `src/lib/date.ts` — единственное место конвертации `Date` <-> `YYYY-MM-DD`, только через UTC.
- `prisma/` — схема, миграции, сид.

## Правила расчёта

- Деньги хранятся в копейках (`Int`).
- Дата операции — не позже сегодняшней по Москве.
- Поступление в тот же день идёт раньше продажи.
- Продажа списывает только партии, поступившие не позже её даты. Если товара не хватает, расчёт завершается ошибкой `InsufficientStockError`.
- Период, разрез прибыли и вкладка хранятся в URL. «7 дней» и «Этот месяц» считаются до сегодняшнего дня по Москве.
- Маржа — доля прибыли в выручке; итоговая считается из сумм. При нулевой выручке — `null`.
- Остаток на дату не учитывает более поздние поступления и продажи.
- Продажа задним числом отклоняется и тогда, когда из-за неё товара не хватит уже проведённой более поздней продаже.
- `fifo_allocations` — производные данные. После изменения поступлений или продаж товара их нужно пересчитать.
- Поступление, из которого уже списан товар, нельзя удалить, пока не удалены его аллокации (`onDelete: Restrict`).

## Ограничения

- **Возвраты не участвуют в FIFO.** Таблица `returns` есть, но возврат не увеличивает остаток и не уменьшает себестоимость продаж. Отчёты возвраты тоже не учитывают.
- Это публичное демо с тестовыми данными: входа нет, и любой посетитель может добавить операции или вернуть данные из задания. Для работы с реальными данными сначала нужен вход и права доступа.
- Операции нельзя изменить или удалить через интерфейс.
- Продажи за период загружаются целиком, без постраничной разбивки.
- Импорта из API Ozon и Wildberries нет. Схема к нему готова: повторно полученная продажа должна обновляться по ключу `(listingId, externalId)`.
