import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import {
  CreateExpenseRequestSchema,
  ExpenseFilterQuerySchema,
  IdParamSchema,
  UpdateExpenseRequestSchema
} from '@expensequest/shared';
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

const parseDate = (value: string, fieldName: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, `${fieldName} must be a valid date`);
  }

  return date;
};

const parseDateEndOfDay = (value: string, fieldName: string) => {
  const date = parseDate(value, fieldName);
  date.setUTCHours(23, 59, 59, 999);
  return date;
};

const ensureCategoryBelongsToUser = async (categoryId: string, userId: string) => {
  const category = await prisma.category.findFirst({
    where: {
      id: categoryId,
      userId
    },
    select: {
      id: true
    }
  });

  if (!category) {
    throw new ApiError(400, 'Category does not exist');
  }
};

const hasOwn = <T extends object, K extends PropertyKey>(
  value: T,
  key: K
): value is T & Record<K, unknown> => Object.prototype.hasOwnProperty.call(value, key);

const buildExpenseUpdateData = (
  input: ReturnType<typeof UpdateExpenseRequestSchema.parse>
): Prisma.ExpenseUpdateInput => {
  const data: Prisma.ExpenseUpdateInput = {};

  if (hasOwn(input, 'amount')) {
    data.amount = input.amount;
  }

  if (hasOwn(input, 'currency')) {
    data.currency = input.currency;
  }

  if (hasOwn(input, 'date')) {
    data.date = input.date ? parseDate(input.date, 'date') : undefined;
  }

  if (hasOwn(input, 'merchant')) {
    data.merchant = input.merchant;
  }

  if (hasOwn(input, 'description')) {
    data.description = input.description;
  }

  if (hasOwn(input, 'categoryId')) {
    data.category = input.categoryId
      ? {
          connect: {
            id: input.categoryId
          }
        }
      : {
          disconnect: true
        };
  }

  if (hasOwn(input, 'notes')) {
    data.notes = input.notes;
  }

  if (hasOwn(input, 'paymentMethod')) {
    data.paymentMethod = input.paymentMethod;
  }

  return data;
};

const buildExpenseWhere = (
  userId: string,
  filters: ReturnType<typeof ExpenseFilterQuerySchema.parse>
): Prisma.ExpenseWhereInput => {
  const where: Prisma.ExpenseWhereInput = {
    userId
  };

  if (filters.from || filters.to) {
    where.date = {
      ...(filters.from ? { gte: parseDate(filters.from, 'from') } : {}),
      ...(filters.to ? { lte: parseDateEndOfDay(filters.to, 'to') } : {})
    };
  }

  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }

  if (filters.merchant) {
    where.merchant = {
      contains: filters.merchant,
      mode: 'insensitive'
    };
  }

  if (filters.paymentMethod) {
    where.paymentMethod = {
      contains: filters.paymentMethod,
      mode: 'insensitive'
    };
  }

  if (filters.minAmount !== undefined || filters.maxAmount !== undefined) {
    where.amount = {
      ...(filters.minAmount !== undefined ? { gte: filters.minAmount } : {}),
      ...(filters.maxAmount !== undefined ? { lte: filters.maxAmount } : {})
    };
  }

  if (filters.search) {
    where.OR = [
      {
        merchant: {
          contains: filters.search,
          mode: 'insensitive'
        }
      },
      {
        description: {
          contains: filters.search,
          mode: 'insensitive'
        }
      },
      {
        notes: {
          contains: filters.search,
          mode: 'insensitive'
        }
      },
      {
        paymentMethod: {
          contains: filters.search,
          mode: 'insensitive'
        }
      }
    ];
  }

  return where;
};

expensesRouter.get('/', async (req, res, next) => {
  try {
    const filters = ExpenseFilterQuerySchema.parse(req.query);
    const where = buildExpenseWhere(res.locals.userId, filters);
    const totalItems = await prisma.expense.count({ where });
    const expenses = await prisma.expense.findMany({
      where,
      orderBy: {
        [filters.sortBy]: filters.sortDirection
      },
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize
    });

    res.json({
      expenses: expenses.map(toExpenseDto),
      pagination: {
        page: filters.page,
        pageSize: filters.pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / filters.pageSize)
      }
    });
  } catch (error) {
    next(error);
  }
});

expensesRouter.get('/:id', async (req, res, next) => {
  try {
    const { id } = IdParamSchema.parse(req.params);
    const expense = await prisma.expense.findFirst({
      where: {
        id,
        userId: res.locals.userId
      }
    });

    if (!expense) {
      throw new ApiError(404, 'Expense not found');
    }

    res.json(toExpenseDto(expense));
  } catch (error) {
    next(error);
  }
});

expensesRouter.post('/', async (req, res, next) => {
  try {
    const input = CreateExpenseRequestSchema.parse(req.body);

    if (input.categoryId) {
      await ensureCategoryBelongsToUser(input.categoryId, res.locals.userId);
    }

    const expense = await prisma.expense.create({
      data: {
        userId: res.locals.userId,
        amount: input.amount,
        currency: input.currency,
        date: parseDate(input.date, 'date'),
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

expensesRouter.patch('/:id', async (req, res, next) => {
  try {
    const { id } = IdParamSchema.parse(req.params);
    const input = UpdateExpenseRequestSchema.parse(req.body);

    const existingExpense = await prisma.expense.findFirst({
      where: {
        id,
        userId: res.locals.userId
      },
      select: {
        id: true
      }
    });

    if (!existingExpense) {
      throw new ApiError(404, 'Expense not found');
    }

    if (input.categoryId) {
      await ensureCategoryBelongsToUser(input.categoryId, res.locals.userId);
    }

    const expense = await prisma.expense.update({
      where: {
        id
      },
      data: buildExpenseUpdateData(input)
    });

    res.json(toExpenseDto(expense));
  } catch (error) {
    next(error);
  }
});

expensesRouter.delete('/:id', async (req, res, next) => {
  try {
    const { id } = IdParamSchema.parse(req.params);
    const existingExpense = await prisma.expense.findFirst({
      where: {
        id,
        userId: res.locals.userId
      },
      select: {
        id: true
      }
    });

    if (!existingExpense) {
      throw new ApiError(404, 'Expense not found');
    }

    await prisma.expense.delete({
      where: {
        id
      }
    });

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
