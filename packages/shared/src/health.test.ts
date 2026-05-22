import { describe, expect, it } from 'vitest';
import {
  APP_NAME,
  API_VERSION,
  AuthResponseSchema,
  CreateCategoryRequestSchema,
  CreateExpenseRequestSchema,
  HealthResponseSchema,
  RegisterRequestSchema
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
  it('validates category and expense create requests', () => {
    const category = CreateCategoryRequestSchema.parse({
      name: 'Groceries',
      color: '#16A34A',
      icon: 'shopping-basket'
    });

    expect(category.name).toBe('Groceries');

    const expense = CreateExpenseRequestSchema.parse({
      amount: 42.75,
      currency: 'USD',
      date: '2026-05-22',
      merchant: 'Local Market',
      description: 'Weekly groceries',
      categoryId: 'category-id',
      notes: 'Includes pantry items',
      paymentMethod: 'Credit card'
    });

    expect(expense.currency).toBe('USD');
    expect(expense.amount).toBe(42.75);
  });
});
