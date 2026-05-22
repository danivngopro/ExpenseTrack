import {
  AuthResponseSchema,
  CategoryListResponseSchema,
  CategorySchema,
  CreateCategoryRequestSchema,
  CreateExpenseRequestSchema,
  AnalyticsSummaryResponseSchema,
  ExpenseListResponseSchema,
  ExpenseSchema,
  ExpenseFilterQuerySchema,
  HealthResponseSchema,
  SafeUserSchema,
  UpdateCategoryRequestSchema,
  UpdateExpenseRequestSchema,
  type AnalyticsSummaryResponse,
  type AuthResponse,
  type Category,
  type CategoryListResponse,
  type CreateCategoryRequest,
  type CreateExpenseRequest,
  type Expense,
  type ExpenseFilterQuery,
  type ExpenseListResponse,
  type HealthResponse,
  type LoginRequest,
  type RegisterRequest,
  type SafeUser,
  type UpdateCategoryRequest,
  type UpdateExpenseRequest
} from '@expensequest/shared';

export const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4001/api';

const buildApiUrl = (baseUrl: string, path: string) => `${baseUrl.replace(/\/$/, '')}${path}`;

export const buildHealthUrl = (baseUrl: string) => buildApiUrl(baseUrl, '/health');

type ApiErrorBody = {
  error?: {
    message?: string;
    issues?: Array<{
      path?: Array<string | number>;
      message?: string;
    }>;
  };
};

const parseApiError = async (response: Response) => {
  try {
    const body = (await response.json()) as ApiErrorBody;
    const issueSummary = body.error?.issues
      ?.map((issue) => {
        const path = issue.path && issue.path.length > 0 ? issue.path.join('.') : 'body';
        return issue.message ? `${path}: ${issue.message}` : null;
      })
      .filter(Boolean)
      .join('; ');

    if (body.error?.message && issueSummary && !body.error.message.includes(issueSummary)) {
      return `${body.error.message} (${issueSummary})`;
    }

    return body.error?.message ?? `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
};

const requestJson = async <T>(
  path: string,
  schema: { parse: (value: unknown) => T },
  options: RequestInit = {}
) => {
  const response = await fetch(buildApiUrl(apiBaseUrl, path), {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return schema.parse(await response.json());
};

const requestNoContent = async (path: string, options: RequestInit = {}) => {
  const response = await fetch(buildApiUrl(apiBaseUrl, path), {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
};

const buildQueryString = (filters: Partial<ExpenseFilterQuery> = {}) => {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : '';
};

export const fetchHealth = async (baseUrl = apiBaseUrl): Promise<HealthResponse> => {
  const response = await fetch(buildHealthUrl(baseUrl), {
    headers: {
      Accept: 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return HealthResponseSchema.parse(await response.json());
};

export const register = (input: RegisterRequest): Promise<AuthResponse> =>
  requestJson('/auth/register', AuthResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input)
  });

export const login = (input: LoginRequest): Promise<AuthResponse> =>
  requestJson('/auth/login', AuthResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input)
  });

export const fetchCurrentUser = (token: string): Promise<SafeUser> =>
  requestJson('/users/me', SafeUserSchema, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

export const fetchCategories = (token: string): Promise<CategoryListResponse> =>
  requestJson('/categories', CategoryListResponseSchema, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

export const createCategory = (
  token: string,
  input: CreateCategoryRequest
): Promise<Category> =>
  requestJson('/categories', CategorySchema, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(CreateCategoryRequestSchema.parse(input))
  });

export const updateCategory = (
  token: string,
  id: string,
  input: UpdateCategoryRequest
): Promise<Category> =>
  requestJson(`/categories/${id}`, CategorySchema, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(UpdateCategoryRequestSchema.parse(input))
  });

export const deleteCategory = (token: string, id: string): Promise<void> =>
  requestNoContent(`/categories/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

export const fetchExpenses = (
  token: string,
  filters: Partial<ExpenseFilterQuery> = {}
): Promise<ExpenseListResponse> =>
  requestJson(`/expenses${buildQueryString(ExpenseFilterQuerySchema.partial().parse(filters))}`, ExpenseListResponseSchema, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

export const createExpense = (token: string, input: CreateExpenseRequest): Promise<Expense> =>
  requestJson('/expenses', ExpenseSchema, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(CreateExpenseRequestSchema.parse(input))
  });

export const fetchExpense = (token: string, id: string): Promise<Expense> =>
  requestJson(`/expenses/${id}`, ExpenseSchema, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

export const updateExpense = (
  token: string,
  id: string,
  input: UpdateExpenseRequest
): Promise<Expense> =>
  requestJson(`/expenses/${id}`, ExpenseSchema, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(UpdateExpenseRequestSchema.parse(input))
  });

export const deleteExpense = (token: string, id: string): Promise<void> =>
  requestNoContent(`/expenses/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

export const fetchAnalyticsSummary = (token: string): Promise<AnalyticsSummaryResponse> =>
  requestJson('/analytics/summary', AnalyticsSummaryResponseSchema, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
