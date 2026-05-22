import { Router } from 'express';
import { Prisma } from '@prisma/client';
import {
  CreateCategoryRequestSchema,
  IdParamSchema,
  UpdateCategoryRequestSchema
} from '@expensequest/shared';
import { requireAuth } from '../auth/middleware.js';
import { prisma } from '../db/prisma.js';
import { ApiError } from '../http/api-error.js';

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

const toCategoryDto = (category: {
  id: string;
  userId: string;
  name: string;
  color: string | null;
  icon: string | null;
  createdAt: Date;
  updatedAt: Date;
}) => ({
  ...category,
  createdAt: category.createdAt.toISOString(),
  updatedAt: category.updatedAt.toISOString()
});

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
      categories: categories.map(toCategoryDto)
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

    res.status(201).json(toCategoryDto(category));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      next(new ApiError(409, 'Category name already exists'));
      return;
    }

    next(error);
  }
});

categoriesRouter.patch('/:id', async (req, res, next) => {
  try {
    const { id } = IdParamSchema.parse(req.params);
    const input = UpdateCategoryRequestSchema.parse(req.body);

    const existingCategory = await prisma.category.findFirst({
      where: {
        id,
        userId: res.locals.userId
      },
      select: {
        id: true
      }
    });

    if (!existingCategory) {
      throw new ApiError(404, 'Category not found');
    }

    const category = await prisma.category.update({
      where: {
        id
      },
      data: {
        name: input.name,
        color: input.color,
        icon: input.icon
      }
    });

    res.json(toCategoryDto(category));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      next(new ApiError(409, 'Category name already exists'));
      return;
    }

    next(error);
  }
});

categoriesRouter.delete('/:id', async (req, res, next) => {
  try {
    const { id } = IdParamSchema.parse(req.params);

    const existingCategory = await prisma.category.findFirst({
      where: {
        id,
        userId: res.locals.userId
      },
      select: {
        id: true
      }
    });

    if (!existingCategory) {
      throw new ApiError(404, 'Category not found');
    }

    await prisma.category.delete({
      where: {
        id
      }
    });

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
