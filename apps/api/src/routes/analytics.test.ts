import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  AnalyticsSummaryResponseSchema,
  AuthResponseSchema,
  CategorySchema
} from '@expensequest/shared';
import { createApp } from '../app.js';
import { prisma } from '../db/prisma.js';

const app = createApp();

const registerUser = async (suffix: string) => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({
      email: `${suffix}@example.com`,
      username: `${suffix}_user`,
      password: 'password123',
      displayName: `${suffix} User`
    })
    .expect(201);

  return AuthResponseSchema.parse(response.body).token;
};

const createCategory = async (token: string, name: string, color = '#16A34A') => {
  const response = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name, color })
    .expect(201);

  return CategorySchema.parse(response.body);
};

const createExpense = async (
  token: string,
  input: {
    amount: number;
    date: string;
    merchant: string;
    categoryId?: string;
    paymentMethod?: string;
    currency?: string;
  }
) => {
  await request(app)
    .post('/api/expenses')
    .set('Authorization', `Bearer ${token}`)
    .send({
      amount: input.amount,
      ...(input.currency ? { currency: input.currency } : {}),
      date: input.date,
      merchant: input.merchant,
      categoryId: input.categoryId,
      paymentMethod: input.paymentMethod ?? 'Credit card'
    })
    .expect(201);
};

beforeEach(async () => {
  await prisma.expense.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('analytics summary route', () => {
  it('returns current-month summary, recent expenses, category totals, and six-month trend for one user', async () => {
    const ownerToken = await registerUser('owner');
    const otherToken = await registerUser('other');
    const groceries = await createCategory(ownerToken, 'Groceries', '#16A34A');
    const dining = await createCategory(ownerToken, 'Dining', '#F59E0B');

    await createExpense(ownerToken, {
      amount: 60,
      date: '2026-05-02',
      merchant: 'Local Market',
      categoryId: groceries.id
    });
    await createExpense(ownerToken, {
      amount: 40.5,
      date: '2026-05-12',
      merchant: 'Corner Cafe',
      categoryId: dining.id
    });
    await createExpense(ownerToken, {
      amount: 20,
      date: '2026-04-22',
      merchant: 'April Shop',
      categoryId: groceries.id
    });
    await createExpense(otherToken, {
      amount: 999,
      date: '2026-05-15',
      merchant: 'Other User Store'
    });

    const response = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    const summary = AnalyticsSummaryResponseSchema.parse(response.body);
    expect(summary.currency).toBe('ILS');
    expect(summary.mixedCurrencies).toBe(false);
    expect(summary.totalSpentThisMonth).toBe('100.50');
    expect(summary.expenseCountThisMonth).toBe(2);
    expect(summary.topCategoryThisMonth?.name).toBe('Groceries');
    expect(summary.recentExpenses.map((expense) => expense.merchant)).toContain('Corner Cafe');
    expect(summary.spendingByCategory[0]?.name).toBe('Groceries');
    expect(summary.monthlyTrend).toHaveLength(6);
    expect(summary.monthlyTrend.at(-1)).toEqual({ month: '2026-05', total: '100.50' });

    const otherResponse = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(200);

    const otherSummary = AnalyticsSummaryResponseSchema.parse(otherResponse.body);
    expect(otherSummary.totalSpentThisMonth).toBe('999.00');
    expect(otherSummary.recentExpenses).toHaveLength(1);
    expect(otherSummary.recentExpenses[0]?.merchant).toBe('Other User Store');
  });

  it('marks analytics as mixed currency when current-month expenses use multiple currencies', async () => {
    const token = await registerUser('owner');

    await createExpense(token, {
      amount: 100,
      date: '2026-05-04',
      merchant: 'Tel Aviv Market',
      currency: 'ILS'
    });
    await createExpense(token, {
      amount: 20,
      date: '2026-05-05',
      merchant: 'Online Service',
      currency: 'USD'
    });

    const response = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const summary = AnalyticsSummaryResponseSchema.parse(response.body);
    expect(summary.currency).toBe('ILS');
    expect(summary.mixedCurrencies).toBe(true);
  });
});
