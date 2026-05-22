import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { CreateCategoryRequestSchema } from '@expensequest/shared';
import { requireAuth } from '../auth/middleware.js';
import { prisma } from '../db/prisma.js';
import { ApiError } from '../http/api-error.js';

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

categoriesRouter.get('/', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      where: {
        userId: res.locals.userId
      },
      orderBy: {
        name: 'asc'
      }
    });

    res.json({
      categories: categories.map((category) => ({
        ...category,
        createdAt: category.createdAt.toISOString(),
        updatedAt: category.updatedAt.toISOString()
      }))
    });
  } catch (error) {
    next(error);
  }
});

categoriesRouter.post('/', async (req, res, next) => {
  try {
    const input = CreateCategoryRequestSchema.parse(req.body);

    const category = await prisma.category.create({
      data: {
        userId: res.locals.userId,
        name: input.name,
        color: input.color,
        icon: input.icon
      }
    });

    res.status(201).json({
      ...category,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString()
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      next(new ApiError(409, 'Category name already exists'));
      return;
    }

    next(error);
  }
});
