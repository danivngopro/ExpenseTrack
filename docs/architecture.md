# Architecture

## Current Shape

ExpenseQuest is a modular monolith for personal expense tracking. The product now focuses on manual expense entry, categories, and finance analytics foundations while preserving the existing auth, API, web, shared package, Prisma, and PostgreSQL setup.

The backend starts as one API service in `apps/api`. Feature areas should be organized internally by module as the product grows, but they should still deploy as one service until there is a concrete operational reason to split them.

This keeps the current implementation simple:

- one Express API
- one React web client
- one shared package for constants, DTOs, schemas, and types where useful
- one local PostgreSQL service through Docker Compose

## Why Not Microservices Yet

The early product needs fast iteration and reliable local development more than service boundaries. Auth, expenses, categories, summaries, imports, budgets, and categorization can all live in one backend process with clear module boundaries. Splitting into microservices now would add deployment, networking, observability, and data-consistency work before the domain has proven where boundaries should exist.

## Auth

Authentication is part of the modular monolith API in `apps/api`. The app uses email/password registration and login:

- Argon2 stores password hashes.
- JWTs authenticate API requests.
- `GET /api/users/me` returns the current safe user DTO.
- Password hashes are never returned from the API.

The existing routes remain:

- `/login`
- `/register`
- `/dashboard`

## Expense Domain

The pivot adds two user-owned domain models:

- `Category`: user-created spending labels with optional color and icon fields.
- `Expense`: user-created transactions with amount, currency, date, merchant, optional description, optional category, notes, and payment method.

Current protected API routes:

- `GET /api/categories`
- `POST /api/categories`
- `PATCH /api/categories/:id`
- `DELETE /api/categories/:id`
- `GET /api/expenses`
- `POST /api/expenses`
- `GET /api/expenses/:id`
- `PATCH /api/expenses/:id`
- `DELETE /api/expenses/:id`
- `GET /api/analytics/summary`

Every query is scoped by the authenticated user id from the JWT. Category assignment on expense create/update checks ownership before writing, so one user cannot attach another user's category or read another user's rows.

Deleting a category does not delete expenses. The Prisma relation uses `onDelete: SetNull`, so those expenses become uncategorized.

`GET /api/expenses` accepts simple filters for date range, category, merchant, search text, amount range, payment method, date/amount sorting, and page/page-size pagination. The dashboard uses `GET /api/analytics/summary` for current-month totals, top category, recent expenses, category totals, and a six-month monthly trend.

Expense creation defaults to `ILS` when a request omits currency. Analytics currently assume a single currency and do not perform conversion. If current-month expenses contain multiple currencies, the API returns `mixedCurrencies: true` so the UI can warn that totals are simple numeric sums.

## Packages

- `apps/api`: Node.js TypeScript Express API.
- `apps/web`: React TypeScript Vite web app.
- `packages/shared`: shared constants, schemas, DTOs, and types.
- `docs`: architecture and project documentation.

## Environment Routing

The frontend must not assume the Vite dev server is the API server. API calls use `VITE_API_URL`, which defaults to `http://localhost:4001/api`.

The backend CORS origin defaults to `http://localhost:5173`.

## Future Mobile Path

Mobile can be added later as:

```text
apps/mobile
```

The expected stack is React Native with Expo. Mobile should use the same backend API and can reuse shared types and schemas from `packages/shared` where practical.

Token storage is abstracted in the web app. The current web implementation uses `localStorage`; a future `apps/mobile` client can swap that abstraction for Expo SecureStore or AsyncStorage without changing the API DTOs.

## Deferred Product Areas

These are intentionally out of scope for the pivot foundation:

- Bank and credit-card CSV import
- Budgets
- Recurring expenses
- AI-assisted categorization
- Advanced trend analytics beyond the six-month summary
- Currency conversion
- Production deployment

## UI Tooling

The local `ui-ux-pro-max` guidance is the primary design reference for this pivot. It recommended a data-dense finance dashboard direction with blue data surfaces, amber highlights, high-contrast cards, compact tables, and clear hover/focus states.

21st.dev is not required for this app and should not block implementation.
