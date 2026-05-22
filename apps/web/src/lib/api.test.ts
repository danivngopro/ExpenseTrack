import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildHealthUrl, updateExpense } from './api';

describe('buildHealthUrl', () => {
  it('builds the health URL from VITE_API_URL without changing ports', () => {
    expect(buildHealthUrl('http://localhost:4001/api')).toBe('http://localhost:4001/api/health');
    expect(buildHealthUrl('http://localhost:4001/api/')).toBe('http://localhost:4001/api/health');
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('updateExpense', () => {
  const expenseResponse = {
    id: 'expense-id',
    userId: 'user-id',
    amount: '111',
    currency: 'ILS',
    date: new Date('2026-05-22').toISOString(),
    merchant: 'cornor coffee',
    description: 'lunch',
    categoryId: 'category-id',
    notes: null,
    paymentMethod: 'credic card',
    createdAt: new Date('2026-05-22').toISOString(),
    updatedAt: new Date('2026-05-22').toISOString()
  };

  it('sends nullable update fields without failing client-side validation', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(expenseResponse), {
        status: 200,
        headers: {
          'Content-Type': 'application/json'
        }
      })
    );

    await expect(
      updateExpense('token', 'expense-id', {
        amount: 111,
        currency: 'ILS',
        date: '2026-05-22',
        merchant: 'cornor coffee',
        description: 'lunch',
        categoryId: 'category-id',
        notes: null,
        paymentMethod: 'credic card'
      })
    ).resolves.toMatchObject({
      id: 'expense-id',
      notes: null
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(JSON.parse(String(init?.body))).toEqual({
      amount: 111,
      currency: 'ILS',
      date: '2026-05-22',
      merchant: 'cornor coffee',
      description: 'lunch',
      categoryId: 'category-id',
      notes: null,
      paymentMethod: 'credic card'
    });
  });

  it('surfaces the actual API error message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            message: 'Category does not exist'
          }
        }),
        {
          status: 400,
          headers: {
            'Content-Type': 'application/json'
          }
        }
      )
    );

    await expect(
      updateExpense('token', 'expense-id', {
        categoryId: 'other-user-category'
      })
    ).rejects.toThrow('Category does not exist');
  });
});
