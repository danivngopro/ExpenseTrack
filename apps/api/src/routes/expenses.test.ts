import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  AuthResponseSchema,
  CategoryListResponseSchema,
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
    expect(ownerExpenses).toHaveLength(1);
    expect(ownerExpenses[0]?.merchant).toBe('Corner Cafe');
    expect(ownerExpenses[0]?.categoryId).toBe(categoryId);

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
});
