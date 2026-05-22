import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import { requireAuth } from '../auth/middleware.js';
import { prisma } from '../db/prisma.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

const defaultCurrency = 'ILS';

const toExpenseDto = (expense: {
  id: string;
  userId: string;
  amount: { toString: () => string };
  currency: string;
  date: Date;
  merchant: string;
  description: string | null;
  categoryId: string | null;
  notes: string | null;
  paymentMethod: string | null;
  createdAt: Date;
  updatedAt: Date;
}) => ({
  ...expense,
  amount: expense.amount.toString(),
  date: expense.date.toISOString(),
  createdAt: expense.createdAt.toISOString(),
  updatedAt: expense.updatedAt.toISOString()
});

const monthStartUtc = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
const nextMonthStartUtc = (date: Date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));

const formatMoney = (value: Prisma.Decimal | number | null | undefined) =>
  Number(value ?? 0).toFixed(2);

const monthKey = (date: Date) =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;

analyticsRouter.get('/summary', async (_req, res, next) => {
  try {
    const now = new Date();
    const currentMonthStart = monthStartUtc(now);
    const nextMonthStart = nextMonthStartUtc(now);
    const trendStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

    const currentMonthWhere = {
      userId: res.locals.userId,
      date: {
        gte: currentMonthStart,
        lt: nextMonthStart
      }
    };

    const [currentAggregate, expenseCountThisMonth, recentExpenses, currentMonthExpenses, trendExpenses] =
      await Promise.all([
        prisma.expense.aggregate({
          where: currentMonthWhere,
          _sum: {
            amount: true
          }
        }),
        prisma.expense.count({
          where: currentMonthWhere
        }),
        prisma.expense.findMany({
          where: {
            userId: res.locals.userId
          },
          orderBy: {
            date: 'desc'
          },
          take: 5
        }),
        prisma.expense.findMany({
          where: currentMonthWhere,
          include: {
            category: true
          }
        }),
        prisma.expense.findMany({
          where: {
            userId: res.locals.userId,
            date: {
              gte: trendStart,
              lt: nextMonthStart
            }
          },
          select: {
            amount: true,
            date: true
          }
        })
      ]);

    const categoryTotals = new Map<
      string,
      { categoryId: string | null; name: string; color: string | null; total: number }
    >();

    for (const expense of currentMonthExpenses) {
      const key = expense.categoryId ?? 'uncategorized';
      const existing = categoryTotals.get(key);
      const nextTotal = (existing?.total ?? 0) + Number(expense.amount);

      categoryTotals.set(key, {
        categoryId: expense.categoryId,
        name: expense.category?.name ?? 'Uncategorized',
        color: expense.category?.color ?? null,
        total: nextTotal
      });
    }

    const currenciesThisMonth = new Set(currentMonthExpenses.map((expense) => expense.currency));
    const mixedCurrencies = currenciesThisMonth.size > 1;
    const currency = mixedCurrencies ? defaultCurrency : (currenciesThisMonth.values().next().value ?? defaultCurrency);

    const spendingByCategory = [...categoryTotals.values()]
      .sort((a, b) => b.total - a.total)
      .map((category) => ({
        categoryId: category.categoryId,
        name: category.name,
        color: category.color,
        total: category.total.toFixed(2)
      }));

    const monthlyTotals = new Map<string, number>();

    for (let index = 5; index >= 0; index -= 1) {
      const trendDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1));
      monthlyTotals.set(monthKey(trendDate), 0);
    }

    for (const expense of trendExpenses) {
      const key = monthKey(expense.date);
      monthlyTotals.set(key, (monthlyTotals.get(key) ?? 0) + Number(expense.amount));
    }

    res.json({
      currency,
      mixedCurrencies,
      totalSpentThisMonth: formatMoney(currentAggregate._sum.amount),
      expenseCountThisMonth,
      topCategoryThisMonth: spendingByCategory[0] ?? null,
      recentExpenses: recentExpenses.map(toExpenseDto),
      spendingByCategory,
      monthlyTrend: [...monthlyTotals.entries()].map(([month, total]) => ({
        month,
        total: total.toFixed(2)
      }))
    });
  } catch (error) {
    next(error);
  }
});
