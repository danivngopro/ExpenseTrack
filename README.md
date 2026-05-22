# ExpenseQuest

ExpenseQuest is a personal expense tracking app for viewing, categorizing, and understanding spending. This pivot keeps the existing monorepo, API, web app, auth, Prisma, and PostgreSQL foundation while changing the product domain from the previous concept to personal finance analytics.

## Stack

- Monorepo with npm workspaces
- API: Node.js, TypeScript, Express, Zod, Prisma, PostgreSQL, Argon2, JWT, pino, helmet, cors
- Web: React, TypeScript, Vite, React Router, Tailwind
- Shared: DTO/schema constants in `packages/shared`
- Local database: PostgreSQL through Docker Compose

## Local Defaults

- API: `http://localhost:4001`
- API health: `http://localhost:4001/api/health`
- Web: `http://localhost:5173`
- Web API base: `VITE_API_URL=http://localhost:4001/api`

## Environment Files

Create local env files from the examples:

```powershell
Copy-Item apps\api\.env.example apps\api\.env
Copy-Item apps\web\.env.example apps\web\.env
```

## Windows PowerShell Commands

Install dependencies:

```powershell
npm install
```

Start PostgreSQL:

```powershell
npm run docker:up
```

Run Prisma migration:

```powershell
npm run prisma:migrate
```

Start the API in one terminal:

```powershell
npm run dev:api
```

Start the web app in another terminal:

```powershell
npm run dev:web
```

Open:

```powershell
Start-Process http://localhost:4001/api/health
Start-Process http://localhost:5173
```

Manual test flow:

1. Open `http://localhost:5173`.
2. Register a user with email, username, optional display name, and password of at least 8 characters.
3. Confirm the app redirects to `/dashboard`.
4. Open `/categories` and create a category such as `Groceries`.
5. Open `/expenses` and create an expense assigned to that category.
6. Return to `/dashboard` and confirm the finance-focused overview loads.
7. Click `Logout`, then log back in at `/login` using either the email or username.

## Verification

```powershell
npm run prisma:validate
npm run prisma:migrate
npm run build
npm test
npm run typecheck
npm run lint
```

If the local database volume was created before a database credential change, Postgres may still contain the old local role. For a throwaway local dev database, reset it with:

```powershell
docker compose down -v
npm run docker:up
npm run prisma:migrate
```

## Current Scope

Implemented in this pivot pass:

- Existing email/password auth
- JWT auth middleware
- Protected `GET /api/users/me`
- Prisma `User`, `Category`, and `Expense` models
- Protected `GET /api/categories`
- Protected `POST /api/categories`
- Protected `GET /api/expenses`
- Protected `POST /api/expenses`
- Shared Zod schemas and DTO types for auth, health, categories, and expenses
- React status page, login page, register page, protected dashboard, expenses page, and categories page
- Finance-focused dashboard placeholder cards
- PostgreSQL Compose service
- Updated architecture documentation

Not implemented yet:

- Bank or credit-card CSV import
- Budgets
- Recurring expenses
- AI-assisted categorization
- Charts and advanced trend analytics
- Category edit/delete
- Expense edit/delete
- Production deployment
