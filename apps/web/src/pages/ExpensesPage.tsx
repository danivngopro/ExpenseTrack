import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import type { Category, Expense, ExpenseFilterQuery } from '@expensequest/shared';
import { useAuth } from '../auth/AuthContext';
import {
  createExpense,
  deleteExpense,
  fetchCategories,
  fetchExpenses,
  updateExpense
} from '../lib/api';
import { AppShell } from './AppShell';

const today = () => new Date().toISOString().slice(0, 10);

const formatAmount = (expense: Expense) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: expense.currency
  }).format(Number(expense.amount));

type ExpenseFormState = {
  amount: string;
  currency: string;
  date: string;
  merchant: string;
  description: string;
  categoryId: string;
  paymentMethod: string;
  notes: string;
};

type FilterState = {
  search: string;
  from: string;
  to: string;
  categoryId: string;
  merchant: string;
  minAmount: string;
  maxAmount: string;
  paymentMethod: string;
  sortBy: 'date' | 'amount';
  sortDirection: 'asc' | 'desc';
  page: number;
  pageSize: number;
};

const emptyForm = (): ExpenseFormState => ({
  amount: '',
  currency: 'ILS',
  date: today(),
  merchant: '',
  description: '',
  categoryId: '',
  paymentMethod: '',
  notes: ''
});

const emptyFilters = (): FilterState => ({
  search: '',
  from: '',
  to: '',
  categoryId: '',
  merchant: '',
  minAmount: '',
  maxAmount: '',
  paymentMethod: '',
  sortBy: 'date',
  sortDirection: 'desc',
  page: 1,
  pageSize: 20
});

const toFilters = (filters: FilterState): Partial<ExpenseFilterQuery> => ({
  search: filters.search || undefined,
  from: filters.from || undefined,
  to: filters.to || undefined,
  categoryId: filters.categoryId || undefined,
  merchant: filters.merchant || undefined,
  minAmount: filters.minAmount ? Number(filters.minAmount) : undefined,
  maxAmount: filters.maxAmount ? Number(filters.maxAmount) : undefined,
  paymentMethod: filters.paymentMethod || undefined,
  sortBy: filters.sortBy,
  sortDirection: filters.sortDirection,
  page: filters.page,
  pageSize: filters.pageSize
});

export function ExpensesPage() {
  const { token } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<ExpenseFormState>(() => emptyForm());
  const [filters, setFilters] = useState<FilterState>(() => emptyFilters());
  const [activeFilters, setActiveFilters] = useState<FilterState>(() => emptyFilters());
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    totalItems: 0,
    totalPages: 0
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  );

  const loadData = useCallback(async () => {
    if (!token) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const [expenseResponse, categoryResponse] = await Promise.all([
        fetchExpenses(token, toFilters(activeFilters)),
        fetchCategories(token)
      ]);
      setExpenses(expenseResponse.expenses);
      setPagination(expenseResponse.pagination);
      setCategories(categoryResponse.categories);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load expenses');
    } finally {
      setIsLoading(false);
    }
  }, [activeFilters, token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateForm = <K extends keyof ExpenseFormState>(field: K, value: ExpenseFormState[K]) => {
    setForm((current) => ({
      ...current,
      [field]: value
    }));
  };

  const updateFilter = <K extends keyof FilterState>(field: K, value: FilterState[K]) => {
    setFilters((current) => ({
      ...current,
      [field]: value
    }));
  };

  const resetForm = () => {
    setForm(emptyForm());
    setEditingExpenseId(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!token) {
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      if (editingExpenseId) {
        const expense = await updateExpense(token, editingExpenseId, {
          amount: Number(form.amount),
          currency: form.currency,
          date: form.date,
          merchant: form.merchant,
          description: form.description || null,
          categoryId: form.categoryId || null,
          paymentMethod: form.paymentMethod || null,
          notes: form.notes || null
        });
        setExpenses((current) => current.map((item) => (item.id === expense.id ? expense : item)));
      } else {
        const expense = await createExpense(token, {
          amount: Number(form.amount),
          currency: form.currency,
          date: form.date,
          merchant: form.merchant,
          description: form.description || undefined,
          categoryId: form.categoryId || undefined,
          paymentMethod: form.paymentMethod || undefined,
          notes: form.notes || undefined
        });
        setExpenses((current) => [expense, ...current]);
      }

      resetForm();
      await loadData();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save expense');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFiltersSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActiveFilters({ ...filters, page: 1 });
    setFilters((current) => ({ ...current, page: 1 }));
  };

  const clearFilters = () => {
    const nextFilters = emptyFilters();
    setFilters(nextFilters);
    setActiveFilters(nextFilters);
  };

  const goToPage = (page: number) => {
    const nextPage = Math.max(1, Math.min(page, Math.max(pagination.totalPages, 1)));
    setFilters((current) => ({ ...current, page: nextPage }));
    setActiveFilters((current) => ({ ...current, page: nextPage }));
  };

  const changePageSize = (pageSize: number) => {
    setFilters((current) => ({ ...current, page: 1, pageSize }));
    setActiveFilters((current) => ({ ...current, page: 1, pageSize }));
  };

  const startEditing = (expense: Expense) => {
    setEditingExpenseId(expense.id);
    setForm({
      amount: expense.amount,
      currency: expense.currency,
      date: expense.date.slice(0, 10),
      merchant: expense.merchant,
      description: expense.description ?? '',
      categoryId: expense.categoryId ?? '',
      paymentMethod: expense.paymentMethod ?? '',
      notes: expense.notes ?? ''
    });
    setError(null);
  };

  const handleDelete = async (expense: Expense) => {
    if (!token || !window.confirm(`Delete ${formatAmount(expense)} expense from "${expense.merchant}"?`)) {
      return;
    }

    setError(null);

    try {
      await deleteExpense(token, expense.id);
      setExpenses((current) => current.filter((item) => item.id !== expense.id));

      if (editingExpenseId === expense.id) {
        resetForm();
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete expense');
    }
  };

  return (
    <AppShell>
      <section className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-amber-300">Expense operations</p>
            <h1 className="mt-2 text-2xl font-bold text-white">Expenses</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Add, filter, edit, and delete transactions while keeping every result scoped to your account.
            </p>
          </div>
          <span className="rounded-md border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-300">
            {pagination.totalItems} total
          </span>
        </header>

        {error ? (
          <div className="rounded-md border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-100">
            {error}
          </div>
        ) : null}

        <form className="rounded-lg border border-slate-800 bg-slate-900 p-5" onSubmit={handleFiltersSubmit}>
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">Filters</h2>
              <p className="text-sm text-slate-500">Narrow results without leaving the page.</p>
            </div>
            <label className="block w-full sm:w-36">
              <span className="text-sm font-medium text-slate-200">Rows</span>
              <select
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.pageSize}
                onChange={(event) => changePageSize(Number(event.target.value))}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
            <label className="block md:col-span-2">
              <span className="text-sm font-medium text-slate-200">Search</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.search}
                onChange={(event) => updateFilter('search', event.target.value)}
                placeholder="Merchant, notes, description"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">From</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.from}
                onChange={(event) => updateFilter('from', event.target.value)}
                type="date"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">To</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.to}
                onChange={(event) => updateFilter('to', event.target.value)}
                type="date"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Category</span>
              <select
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.categoryId}
                onChange={(event) => updateFilter('categoryId', event.target.value)}
              >
                <option value="">All</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Merchant</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.merchant}
                onChange={(event) => updateFilter('merchant', event.target.value)}
                placeholder="market"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Min</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.minAmount}
                onChange={(event) => updateFilter('minAmount', event.target.value)}
                type="number"
                min="0"
                step="0.01"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Max</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.maxAmount}
                onChange={(event) => updateFilter('maxAmount', event.target.value)}
                type="number"
                min="0"
                step="0.01"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Payment</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.paymentMethod}
                onChange={(event) => updateFilter('paymentMethod', event.target.value)}
                placeholder="credit"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Sort</span>
              <select
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.sortBy}
                onChange={(event) => updateFilter('sortBy', event.target.value as FilterState['sortBy'])}
              >
                <option value="date">Date</option>
                <option value="amount">Amount</option>
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Direction</span>
              <select
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2.5 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={filters.sortDirection}
                onChange={(event) =>
                  updateFilter('sortDirection', event.target.value as FilterState['sortDirection'])
                }
              >
                <option value="desc">Desc</option>
                <option value="asc">Asc</option>
              </select>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="submit"
              className="rounded-md bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Apply filters
            </button>
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-md border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
            >
              Clear filters
            </button>
          </div>
        </form>

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.4fr]">
          <form className="rounded-lg border border-slate-800 bg-slate-900 p-6" onSubmit={handleSubmit}>
            <h2 className="text-xl font-semibold text-white">
              {editingExpenseId ? 'Edit expense' : 'Add expense'}
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-200">Amount</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={form.amount}
                  onChange={(event) => updateForm('amount', event.target.value)}
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-200">Currency</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 uppercase text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={form.currency}
                  onChange={(event) => updateForm('currency', event.target.value.toUpperCase())}
                  maxLength={3}
                  placeholder="ILS"
                  required
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-200">Date</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={form.date}
                  onChange={(event) => updateForm('date', event.target.value)}
                  type="date"
                  required
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-200">Merchant</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={form.merchant}
                  onChange={(event) => updateForm('merchant', event.target.value)}
                  placeholder="Corner Cafe"
                  required
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-200">Category</span>
                <select
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={form.categoryId}
                  onChange={(event) => updateForm('categoryId', event.target.value)}
                >
                  <option value="">Uncategorized</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-200">Description</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={form.description}
                  onChange={(event) => updateForm('description', event.target.value)}
                  placeholder="Lunch"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-200">Payment method</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={form.paymentMethod}
                  onChange={(event) => updateForm('paymentMethod', event.target.value)}
                  placeholder="Credit card"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-200">Notes</span>
                <textarea
                  className="mt-2 min-h-24 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={form.notes}
                  onChange={(event) => updateForm('notes', event.target.value)}
                  placeholder="Optional context"
                />
              </label>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-md bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-wait disabled:opacity-70"
              >
                {isSubmitting ? 'Saving...' : editingExpenseId ? 'Save expense' : 'Add expense'}
              </button>
              {editingExpenseId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-md border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  Cancel edit
                </button>
              ) : null}
            </div>
          </form>

          <div className="rounded-lg border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold text-white">Transactions</h2>
            <div className="mt-5 overflow-hidden rounded-lg border border-slate-800">
              {isLoading ? (
                <p className="bg-slate-950 p-5 text-sm text-slate-400">Loading expenses...</p>
              ) : expenses.length === 0 ? (
                <div className="bg-slate-950 p-8 text-center">
                  <h3 className="text-lg font-semibold text-white">No matching expenses</h3>
                  <p className="mt-2 text-sm text-slate-400">
                    Add a transaction or clear filters to broaden the results.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-slate-950 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium">Merchant</th>
                        <th className="px-4 py-3 font-medium">Category</th>
                        <th className="px-4 py-3 font-medium">Payment</th>
                        <th className="px-4 py-3 text-right font-medium">Amount</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {expenses.map((expense) => (
                        <tr key={expense.id} className="transition-colors hover:bg-slate-800/50">
                          <td className="px-4 py-4 text-slate-300">
                            {new Date(expense.date).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-4">
                            <p className="font-medium text-white">{expense.merchant}</p>
                            <p className="text-xs text-slate-500">{expense.description ?? 'No description'}</p>
                          </td>
                          <td className="px-4 py-4 text-slate-300">
                            {expense.categoryId && categoryById.get(expense.categoryId) ? (
                              <span className="inline-flex items-center gap-2 rounded-full bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-100">
                                <span
                                  className="h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: categoryById.get(expense.categoryId)?.color ?? '#64748B' }}
                                />
                                {categoryById.get(expense.categoryId)?.name}
                              </span>
                            ) : (
                              <span className="text-slate-500">Uncategorized</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-slate-400">{expense.paymentMethod ?? 'Not set'}</td>
                          <td className="px-4 py-4 text-right font-semibold text-white">
                            {formatAmount(expense)}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => startEditing(expense)}
                                className="rounded-md border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-blue-300 hover:text-blue-100"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(expense)}
                                className="rounded-md border border-rose-400/30 px-3 py-2 text-xs font-medium text-rose-100 transition-colors hover:border-rose-300 hover:bg-rose-400/10"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-400">
                Page {pagination.totalPages === 0 ? 0 : pagination.page} of {pagination.totalPages} ·{' '}
                {pagination.totalItems} total
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goToPage(pagination.page - 1)}
                  disabled={pagination.page <= 1 || isLoading}
                  className="rounded-md border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-blue-300 hover:text-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => goToPage(pagination.page + 1)}
                  disabled={pagination.page >= pagination.totalPages || pagination.totalPages === 0 || isLoading}
                  className="rounded-md border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-blue-300 hover:text-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
