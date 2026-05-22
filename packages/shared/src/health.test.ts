import { describe, expect, it } from 'vitest';
import {
  APP_NAME,
  API_VERSION,
  AuthResponseSchema,
  AnalyticsSummaryResponseSchema,
  CreateCategoryRequestSchema,
  CreateExpenseRequestSchema,
  ExpenseFilterQuerySchema,
  HealthResponseSchema,
  RegisterRequestSchema,
  UpdateCategoryRequestSchema,
  UpdateExpenseRequestSchema
} from './index.js';

describe('HealthResponseSchema', () => {
  it('accepts the API health response shape', () => {
    const response = HealthResponseSchema.parse({
      status: 'ok',
      appName: APP_NAME,
      environment: 'test',
      timestamp: new Date().toISOString(),
      version: API_VERSION
    });

    expect(response.status).toBe('ok');
    expect(response.appName).toBe('ExpenseQuest');
  });
});

describe('auth schemas', () => {
  it('validates register requests and safe auth responses', () => {
    const register = RegisterRequestSchema.parse({
      email: 'user@example.com',
      username: 'spender_1',
      password: 'strong-password',
      displayName: 'Careful Spender'
    });

    expect(register.username).toBe('spender_1');

    const auth = AuthResponseSchema.parse({
      token: 'jwt-token',
      user: {
        id: 'user-id',
        email: 'user@example.com',
        username: 'spender_1',
        displayName: 'Careful Spender',
        avatarUrl: null,
        level: 1,
        totalExp: 0,
        currentStreak: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    });

    expect(auth.user.level).toBe(1);
  });
});

describe('expense domain schemas', () => {
  it('validates category and expense create/update requests', () => {
    const category = CreateCategoryRequestSchema.parse({
      name: 'Groceries',
      color: '#16A34A',
      icon: 'shopping-basket'
    });

    expect(category.name).toBe('Groceries');

    const categoryUpdate = UpdateCategoryRequestSchema.parse({
      name: 'Food',
      color: '#2563EB',
      icon: null
    });

    expect(categoryUpdate.icon).toBeNull();

    const expense = CreateExpenseRequestSchema.parse({
      amount: 42.75,
      date: '2026-05-22',
      merchant: 'Local Market',
      description: 'Weekly groceries',
      categoryId: 'category-id',
      notes: 'Includes pantry items',
      paymentMethod: 'Credit card'
    });

    expect(expense.currency).toBe('ILS');
    expect(expense.amount).toBe(42.75);

    const expenseUpdate = UpdateExpenseRequestSchema.parse({
      amount: 40,
      categoryId: null,
      notes: null
    });

    expect(expenseUpdate.categoryId).toBeNull();
  });

  it('validates expense filters and analytics summary responses', () => {
    const filters = ExpenseFilterQuerySchema.parse({
      from: '2026-05-01',
      to: '2026-05-31',
      categoryId: 'category-id',
      merchant: 'market',
      search: 'weekly',
      minAmount: '10',
      maxAmount: '100',
      paymentMethod: 'Credit',
      sortBy: 'amount',
      sortDirection: 'asc',
      page: '2',
      pageSize: '50'
    });

    expect(filters.minAmount).toBe(10);
    expect(filters.sortBy).toBe('amount');
    expect(filters.page).toBe(2);
    expect(filters.pageSize).toBe(50);

    const cappedFilters = ExpenseFilterQuerySchema.parse({
      pageSize: '500'
    });

    expect(cappedFilters.pageSize).toBe(100);

    const summary = AnalyticsSummaryResponseSchema.parse({
      currency: 'USD',
      mixedCurrencies: false,
      totalSpentThisMonth: '120.50',
      expenseCountThisMonth: 2,
      topCategoryThisMonth: {
        categoryId: 'category-id',
        name: 'Groceries',
        color: '#16A34A',
        total: '90.50'
      },
      recentExpenses: [],
      spendingByCategory: [],
      monthlyTrend: [
        {
          month: '2026-05',
          total: '120.50'
        }
      ]
    });

    expect(summary.expenseCountThisMonth).toBe(2);
  });
});
