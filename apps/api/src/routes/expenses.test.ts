import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  AuthResponseSchema,
  CategorySchema,
  CategoryListResponseSchema,
  ExpenseSchema,
  ExpenseListResponseSchema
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

const createCategory = async (token: string, name = 'Dining') => {
  const response = await request(app)
    .post('/api/categories')
    .set('Authorization', `Bearer ${token}`)
    .send({ name, color: '#F59E0B', icon: 'utensils' })
    .expect(201);

  return CategorySchema.parse(response.body);
};

const createExpense = async (
  token: string,
  input: {
    amount?: number;
    date?: string;
    merchant?: string;
    description?: string;
    categoryId?: string;
    paymentMethod?: string;
    currency?: string;
  } = {}
) => {
  const response = await request(app)
    .post('/api/expenses')
    .set('Authorization', `Bearer ${token}`)
    .send({
      amount: input.amount ?? 28.5,
      ...(input.currency ? { currency: input.currency } : {}),
      date: input.date ?? '2026-05-22',
      merchant: input.merchant ?? 'Corner Cafe',
      description: input.description ?? 'Lunch',
      categoryId: input.categoryId,
      paymentMethod: input.paymentMethod ?? 'Credit card'
    })
    .expect(201);

  return ExpenseSchema.parse(response.body);
};

beforeEach(async () => {
  await prisma.expense.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('expense and category routes', () => {
  it('creates and lists categories for the authenticated user only', async () => {
    const token = await registerUser('owner');
    const otherToken = await registerUser('other');

    await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Groceries', color: '#16A34A', icon: 'shopping-basket' })
      .expect(201);

    const ownerResponse = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const ownerCategories = CategoryListResponseSchema.parse(ownerResponse.body).categories;
    expect(ownerCategories).toHaveLength(1);
    expect(ownerCategories[0]?.name).toBe('Groceries');

    const otherResponse = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(200);

    expect(CategoryListResponseSchema.parse(otherResponse.body).categories).toHaveLength(0);
  });

  it('creates and lists expenses scoped to the authenticated user', async () => {
    const token = await registerUser('owner');
    const otherToken = await registerUser('other');

    const categoryResponse = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Dining', color: '#F59E0B' })
      .expect(201);

    const categoryId = CategoryListResponseSchema.parse({ categories: [categoryResponse.body] }).categories[0]?.id;

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: 28.5,
        currency: 'USD',
        date: '2026-05-22',
        merchant: 'Corner Cafe',
        description: 'Lunch',
        categoryId,
        paymentMethod: 'Credit card'
      })
      .expect(201);

    const ownerResponse = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const ownerExpenses = ExpenseListResponseSchema.parse(ownerResponse.body).expenses;
    const ownerPagination = ExpenseListResponseSchema.parse(ownerResponse.body).pagination;
    expect(ownerExpenses).toHaveLength(1);
    expect(ownerExpenses[0]?.merchant).toBe('Corner Cafe');
    expect(ownerExpenses[0]?.categoryId).toBe(categoryId);
    expect(ownerPagination.totalItems).toBe(1);

    const otherResponse = await request(app)
      .get('/api/expenses')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(200);

    expect(ExpenseListResponseSchema.parse(otherResponse.body).expenses).toHaveLength(0);
  });

  it('rejects an expense category owned by another user', async () => {
    const ownerToken = await registerUser('owner');
    const otherToken = await registerUser('other');

    const categoryResponse = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Travel' })
      .expect(201);

    const ownerCategoryId = CategoryListResponseSchema.parse({
      categories: [categoryResponse.body]
    }).categories[0]?.id;

    await request(app)
      .post('/api/expenses')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({
        amount: 120,
        currency: 'USD',
        date: '2026-05-22',
        merchant: 'Rail Co',
        categoryId: ownerCategoryId
      })
      .expect(400);
  });

  it('updates and deletes categories for the owner only without deleting expenses', async () => {
    const ownerToken = await registerUser('owner');
    const otherToken = await registerUser('other');
    const category = await createCategory(ownerToken, 'Travel');
    const expense = await createExpense(ownerToken, {
      merchant: 'Rail Co',
      categoryId: category.id
    });

    const updatedResponse = await request(app)
      .patch(`/api/categories/${category.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Transit', color: '#2563EB', icon: null })
      .expect(200);

    expect(CategorySchema.parse(updatedResponse.body).name).toBe('Transit');

    await request(app)
      .patch(`/api/categories/${category.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ name: 'Stolen' })
      .expect(404);

    await request(app)
      .delete(`/api/categories/${category.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(404);

    await request(app)
      .delete(`/api/categories/${category.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(204);

    const expenseResponse = await request(app)
      .get(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(ExpenseSchema.parse(expenseResponse.body).categoryId).toBeNull();
  });

  it('gets, updates, and deletes expenses for the owner only', async () => {
    const ownerToken = await registerUser('owner');
    const otherToken = await registerUser('other');
    const category = await createCategory(ownerToken, 'Groceries');
    const expense = await createExpense(ownerToken, {
      amount: 45,
      merchant: 'Local Market',
      categoryId: category.id
    });

    await request(app)
      .get(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(404);

    const getResponse = await request(app)
      .get(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(ExpenseSchema.parse(getResponse.body).merchant).toBe('Local Market');

    const updateResponse = await request(app)
      .patch(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amount: 50.25, merchant: 'Fresh Market', categoryId: null })
      .expect(200);

    const updatedExpense = ExpenseSchema.parse(updateResponse.body);
    expect(updatedExpense.amount).toBe('50.25');
    expect(updatedExpense.merchant).toBe('Fresh Market');
    expect(updatedExpense.categoryId).toBeNull();

    await request(app)
      .patch(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ merchant: 'Stolen' })
      .expect(404);

    await request(app)
      .delete(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(404);

    await request(app)
      .delete(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(204);

    await request(app)
      .get(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(404);
  });

  it('updates an expense with all normal editable fields and an owned category', async () => {
    const token = await registerUser('owner');
    const originalCategory = await createCategory(token, 'Dining');
    const nextCategory = await createCategory(token, 'Coffee');
    const expense = await createExpense(token, {
      amount: 42,
      merchant: 'Old Merchant',
      categoryId: originalCategory.id,
      paymentMethod: 'Cash'
    });

    const response = await request(app)
      .patch(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: 111,
        currency: 'ILS',
        date: '2026-05-22',
        merchant: 'cornor coffee',
        description: 'lunch',
        categoryId: nextCategory.id,
        notes: 'counter service',
        paymentMethod: 'credic card'
      })
      .expect(200);

    const updatedExpense = ExpenseSchema.parse(response.body);
    expect(updatedExpense.amount).toBe('111');
    expect(updatedExpense.currency).toBe('ILS');
    expect(updatedExpense.merchant).toBe('cornor coffee');
    expect(updatedExpense.description).toBe('lunch');
    expect(updatedExpense.categoryId).toBe(nextCategory.id);
    expect(updatedExpense.notes).toBe('counter service');
    expect(updatedExpense.paymentMethod).toBe('credic card');
  });

  it.each([
    ['notes', { notes: null }, 'notes'],
    ['payment method', { paymentMethod: null }, 'paymentMethod'],
    ['description', { description: null }, 'description']
  ] as const)('clears nullable expense field: %s', async (_label, patchBody, fieldName) => {
    const token = await registerUser(`owner_${fieldName}`);
    const expense = await createExpense(token, {
      merchant: 'Corner Cafe',
      description: 'Lunch',
      paymentMethod: 'Credit card'
    });

    await prisma.expense.update({
      where: {
        id: expense.id
      },
      data: {
        notes: 'receipt saved'
      }
    });

    const response = await request(app)
      .patch(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(patchBody)
      .expect(200);

    expect(ExpenseSchema.parse(response.body)[fieldName]).toBeNull();
  });

  it('clears categoryId with null and rejects another user category', async () => {
    const ownerToken = await registerUser('owner');
    const otherToken = await registerUser('other');
    const ownerCategory = await createCategory(ownerToken, 'Groceries');
    const otherCategory = await createCategory(otherToken, 'Travel');
    const expense = await createExpense(ownerToken, {
      merchant: 'Local Market',
      categoryId: ownerCategory.id
    });

    await request(app)
      .patch(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ categoryId: otherCategory.id })
      .expect(400);

    const response = await request(app)
      .patch(`/api/expenses/${expense.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ categoryId: null })
      .expect(200);

    expect(ExpenseSchema.parse(response.body).categoryId).toBeNull();
  });

  it('filters and sorts expenses for the authenticated user', async () => {
    const token = await registerUser('owner');
    const otherToken = await registerUser('other');
    const groceries = await createCategory(token, 'Groceries');
    const travel = await createCategory(token, 'Travel');

    await createExpense(token, {
      amount: 35.1,
      date: '2026-05-02',
      merchant: 'Local Market',
      description: 'Weekly pantry',
      categoryId: groceries.id,
      paymentMethod: 'Credit card'
    });
    await createExpense(token, {
      amount: 120,
      date: '2026-05-10',
      merchant: 'Rail Co',
      description: 'Train ticket',
      categoryId: travel.id,
      paymentMethod: 'Debit card'
    });
    await createExpense(token, {
      amount: 8,
      date: '2026-04-28',
      merchant: 'Coffee Bar',
      description: 'Coffee',
      paymentMethod: 'Cash'
    });
    await createExpense(otherToken, {
      amount: 999,
      date: '2026-05-05',
      merchant: 'Other User Market',
      description: 'Should not leak',
      paymentMethod: 'Credit card'
    });

    const response = await request(app)
      .get('/api/expenses')
      .query({
        from: '2026-05-01',
        to: '2026-05-31',
        categoryId: groceries.id,
        merchant: 'market',
        search: 'pantry',
        minAmount: '10',
        maxAmount: '50',
        paymentMethod: 'credit',
        sortBy: 'amount',
        sortDirection: 'asc'
      })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const expenses = ExpenseListResponseSchema.parse(response.body).expenses;
    expect(expenses).toHaveLength(1);
    expect(expenses[0]?.merchant).toBe('Local Market');
  });

  it('paginates expenses with metadata and caps page size', async () => {
    const token = await registerUser('owner');

    for (let index = 1; index <= 25; index += 1) {
      await createExpense(token, {
        amount: index,
        date: `2026-05-${String(index).padStart(2, '0')}`,
        merchant: `Merchant ${index}`
      });
    }

    const pageTwoResponse = await request(app)
      .get('/api/expenses')
      .query({ page: '2', pageSize: '10', sortBy: 'amount', sortDirection: 'asc' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const pageTwo = ExpenseListResponseSchema.parse(pageTwoResponse.body);
    expect(pageTwo.expenses).toHaveLength(10);
    expect(pageTwo.expenses[0]?.amount).toBe('11');
    expect(pageTwo.pagination).toEqual({
      page: 2,
      pageSize: 10,
      totalItems: 25,
      totalPages: 3
    });

    const cappedResponse = await request(app)
      .get('/api/expenses')
      .query({ pageSize: '500' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(ExpenseListResponseSchema.parse(cappedResponse.body).pagination.pageSize).toBe(100);
  });

  it('keeps pagination metadata scoped to filters', async () => {
    const token = await registerUser('owner');

    for (let index = 1; index <= 12; index += 1) {
      await createExpense(token, {
        amount: index,
        merchant: index <= 7 ? `Market ${index}` : `Cafe ${index}`,
        description: index <= 7 ? 'grocery run' : 'coffee'
      });
    }

    const response = await request(app)
      .get('/api/expenses')
      .query({ search: 'grocery', page: '2', pageSize: '3', sortBy: 'amount', sortDirection: 'asc' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const parsed = ExpenseListResponseSchema.parse(response.body);
    expect(parsed.expenses).toHaveLength(3);
    expect(parsed.expenses[0]?.amount).toBe('4');
    expect(parsed.pagination).toEqual({
      page: 2,
      pageSize: 3,
      totalItems: 7,
      totalPages: 3
    });
  });

  it('defaults new expenses to ILS when no currency is provided', async () => {
    const token = await registerUser('owner');
    const expense = await createExpense(token, {
      amount: 12,
      merchant: 'Falafel Shop'
    });

    expect(expense.currency).toBe('ILS');
  });
});
