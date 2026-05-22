import { z } from 'zod';

export const APP_NAME = 'ExpenseQuest';
export const API_VERSION = 'v1';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  appName: z.literal(APP_NAME),
  environment: z.string().min(1),
  timestamp: z.string().datetime(),
  version: z.literal(API_VERSION)
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const UsernameSchema = z
  .string()
  .min(3, 'Username must be at least 3 characters')
  .max(32, 'Username must be at most 32 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores');

export const PasswordSchema = z.string().min(8, 'Password must be at least 8 characters');

export const RegisterRequestSchema = z.object({
  email: z.string().email(),
  username: UsernameSchema,
  password: PasswordSchema,
  displayName: z.string().min(1).max(80).optional()
});

export const LoginRequestSchema = z.object({
  emailOrUsername: z.string().min(1),
  password: PasswordSchema
});

export const SafeUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  username: UsernameSchema,
  displayName: z.string().nullable(),
  avatarUrl: z.string().url().nullable(),
  level: z.number().int().positive(),
  totalExp: z.number().int().nonnegative(),
  currentStreak: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export const AuthResponseSchema = z.object({
  token: z.string().min(1),
  user: SafeUserSchema
});

export const HexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex color')
  .optional();

const NullableHexColorSchema = z
  .union([
    z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex color'),
    z.null()
  ])
  .optional();

export const IdParamSchema = z.object({
  id: z.string().min(1, 'ID is required')
});

export const CategorySchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string().min(1).max(80),
  color: z.string().nullable(),
  icon: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export const CreateCategoryRequestSchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(80),
  color: HexColorSchema,
  icon: z.string().trim().min(1).max(50).optional()
});

export const UpdateCategoryRequestSchema = z
  .object({
    name: z.string().trim().min(1, 'Category name is required').max(80).optional(),
    color: NullableHexColorSchema,
    icon: z.union([z.string().trim().min(1).max(50), z.null()]).optional()
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one category field is required');

export const ExpenseSchema = z.object({
  id: z.string(),
  userId: z.string(),
  amount: z.string(),
  currency: z.string().length(3),
  date: z.string().datetime(),
  merchant: z.string().min(1),
  description: z.string().nullable(),
  categoryId: z.string().nullable(),
  notes: z.string().nullable(),
  paymentMethod: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});

export const CreateExpenseRequestSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  currency: z
    .string()
    .trim()
    .length(3, 'Currency must be a 3-letter code')
    .transform((value) => value.toUpperCase())
    .default('ILS'),
  date: z.string().min(1, 'Date is required'),
  merchant: z.string().trim().min(1, 'Merchant is required').max(120),
  description: z.string().trim().max(240).optional(),
  categoryId: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(1000).optional(),
  paymentMethod: z.string().trim().max(80).optional()
});

export const UpdateExpenseRequestSchema = z
  .object({
    amount: z.coerce.number().positive('Amount must be greater than 0').optional(),
    currency: z
      .string()
      .trim()
      .length(3, 'Currency must be a 3-letter code')
      .transform((value) => value.toUpperCase())
      .optional(),
    date: z.string().min(1, 'Date is required').optional(),
    merchant: z.string().trim().min(1, 'Merchant is required').max(120).optional(),
    description: z.union([z.string().trim().max(240), z.null()]).optional(),
    categoryId: z.union([z.string().trim().min(1), z.null()]).optional(),
    notes: z.union([z.string().trim().max(1000), z.null()]).optional(),
    paymentMethod: z.union([z.string().trim().max(80), z.null()]).optional()
  })
  .refine((value) => Object.keys(value).length > 0, 'At least one expense field is required');

export const ExpenseFilterQuerySchema = z.object({
  from: z.string().min(1).optional(),
  to: z.string().min(1).optional(),
  categoryId: z.string().min(1).optional(),
  merchant: z.string().trim().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  minAmount: z.coerce.number().nonnegative().optional(),
  maxAmount: z.coerce.number().nonnegative().optional(),
  paymentMethod: z.string().trim().min(1).optional(),
  sortBy: z.enum(['date', 'amount']).default('date'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().default(20).transform((value) => Math.min(value, 100))
});

export const CategoryListResponseSchema = z.object({
  categories: z.array(CategorySchema)
});

export const ExpenseListResponseSchema = z.object({
  expenses: z.array(ExpenseSchema),
  pagination: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive().max(100),
    totalItems: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative()
  })
});

export const CategorySpendSummarySchema = z.object({
  categoryId: z.string().nullable(),
  name: z.string(),
  color: z.string().nullable(),
  total: z.string()
});

export const MonthlyTrendPointSchema = z.object({
  month: z.string(),
  total: z.string()
});

export const AnalyticsSummaryResponseSchema = z.object({
  currency: z.string().length(3),
  mixedCurrencies: z.boolean(),
  totalSpentThisMonth: z.string(),
  expenseCountThisMonth: z.number().int().nonnegative(),
  topCategoryThisMonth: CategorySpendSummarySchema.nullable(),
  recentExpenses: z.array(ExpenseSchema),
  spendingByCategory: z.array(CategorySpendSummarySchema),
  monthlyTrend: z.array(MonthlyTrendPointSchema)
});

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type SafeUser = z.infer<typeof SafeUserSchema>;
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
export type Category = z.infer<typeof CategorySchema>;
export type CreateCategoryRequest = z.infer<typeof CreateCategoryRequestSchema>;
export type UpdateCategoryRequest = z.infer<typeof UpdateCategoryRequestSchema>;
export type Expense = z.infer<typeof ExpenseSchema>;
export type CreateExpenseRequest = z.infer<typeof CreateExpenseRequestSchema>;
export type UpdateExpenseRequest = z.infer<typeof UpdateExpenseRequestSchema>;
export type ExpenseFilterQuery = z.infer<typeof ExpenseFilterQuerySchema>;
export type CategoryListResponse = z.infer<typeof CategoryListResponseSchema>;
export type ExpenseListResponse = z.infer<typeof ExpenseListResponseSchema>;
export type CategorySpendSummary = z.infer<typeof CategorySpendSummarySchema>;
export type AnalyticsSummaryResponse = z.infer<typeof AnalyticsSummaryResponseSchema>;
