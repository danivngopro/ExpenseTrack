# API

All protected routes require:

```http
Authorization: Bearer <jwt>
```

The local API base is `http://localhost:4001/api`.

## Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/users/me`

## Categories

- `GET /api/categories`
- `POST /api/categories`
- `PATCH /api/categories/:id`
- `DELETE /api/categories/:id`

Category create body:

```json
{
  "name": "Groceries",
  "color": "#16A34A",
  "icon": "shopping-basket"
}
```

Category update accepts any subset of `name`, `color`, and `icon`. Send `null` for `color` or `icon` to clear them.

Deleting a category returns `204` and leaves expenses intact with `categoryId` set to `null`.

## Expenses

- `GET /api/expenses`
- `POST /api/expenses`
- `GET /api/expenses/:id`
- `PATCH /api/expenses/:id`
- `DELETE /api/expenses/:id`

Expense create body:

```json
{
  "amount": 42.75,
  "currency": "ILS",
  "date": "2026-05-22",
  "merchant": "Local Market",
  "description": "Weekly groceries",
  "categoryId": "category-id",
  "notes": "Pantry items",
  "paymentMethod": "Credit card"
}
```

Expense update accepts any subset of those fields. Send `null` for optional fields such as `categoryId`, `description`, `notes`, or `paymentMethod` to clear them.

`GET /api/expenses` supports these query params:

- `from`: date lower bound
- `to`: date upper bound
- `categoryId`
- `merchant`: case-insensitive contains match
- `search`: case-insensitive match across merchant, description, notes, and payment method
- `minAmount`
- `maxAmount`
- `paymentMethod`: case-insensitive contains match
- `sortBy`: `date` or `amount`
- `sortDirection`: `asc` or `desc`
- `page`: positive integer, defaults to `1`
- `pageSize`: positive integer, defaults to `20`, capped at `100`

Expense list response:

```json
{
  "expenses": [],
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 0,
    "totalPages": 0
  }
}
```

If no currency is provided when creating an expense, the API defaults to `ILS`.

## Analytics

- `GET /api/analytics/summary`

Returns:

- `totalSpentThisMonth`
- `expenseCountThisMonth`
- `topCategoryThisMonth`
- `recentExpenses`
- `spendingByCategory`
- `monthlyTrend` for the last six months
- `currency`
- `mixedCurrencies`

All analytics are scoped to the authenticated user.

MVP analytics do not perform currency conversion. If the current month has mixed currencies, `mixedCurrencies` is `true` and totals are still simple numeric sums.
