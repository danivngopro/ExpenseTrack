import { Router } from 'express';
import { CreateExpenseRequestSchema } from '@expensequest/shared';
import { requireAuth } from '../auth/middleware.js';
import { prisma } from '../db/prisma.js';
import { ApiError } from '../http/api-error.js';

export const expensesRouter = Router();

expensesRouter.use(requireAuth);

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

expensesRouter.get('/', async (_req, res, next) => {
  try {
    const expenses = await prisma.expense.findMany({
      where: {
        userId: res.locals.userId
      },
      orderBy: {
        date: 'desc'
      }
    });

    res.json({
      expenses: expenses.map(toExpenseDto)
    });
  } catch (error) {
    next(error);
  }
});

expensesRouter.post('/', async (req, res, next) => {
  try {
    const input = CreateExpenseRequestSchema.parse(req.body);

    if (input.categoryId) {
      const category = await prisma.category.findFirst({
        where: {
          id: input.categoryId,
          userId: res.locals.userId
        },
        select: {
          id: true
        }
      });

      if (!category) {
        throw new ApiError(400, 'Category does not exist');
      }
    }

    const expense = await prisma.expense.create({
      data: {
        userId: res.locals.userId,
        amount: input.amount,
        currency: input.currency,
        date: new Date(input.date),
        merchant: input.merchant,
        description: input.description,
        categoryId: input.categoryId,
        notes: input.notes,
        paymentMethod: input.paymentMethod
      }
    });

    res.status(201).json(toExpenseDto(expense));
  } catch (error) {
    next(error);
  }
});
