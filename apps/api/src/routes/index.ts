import { Router } from 'express';
import { analyticsRouter } from './analytics.js';
import { authRouter } from './auth.js';
import { categoriesRouter } from './categories.js';
import { expensesRouter } from './expenses.js';
import { healthRouter } from './health.js';
import { usersRouter } from './users.js';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/categories', categoriesRouter);
apiRouter.use('/expenses', expensesRouter);
apiRouter.use('/health', healthRouter);
apiRouter.use('/users', usersRouter);
