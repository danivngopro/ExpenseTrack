import { FormEvent, useEffect, useState } from 'react';
import type { Category, Expense } from '@expensequest/shared';
import { useAuth } from '../auth/AuthContext';
import { createExpense, fetchCategories, fetchExpenses } from '../lib/api';
import { AppShell } from './AppShell';

const today = () => new Date().toISOString().slice(0, 10);

const formatAmount = (expense: Expense) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: expense.currency
  }).format(Number(expense.amount));

export function ExpensesPage() {
  const { token } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [date, setDate] = useState(today());
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      return;
    }

    const loadData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [expenseResponse, categoryResponse] = await Promise.all([
          fetchExpenses(token),
          fetchCategories(token)
        ]);
        setExpenses(expenseResponse.expenses);
        setCategories(categoryResponse.categories);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load expenses');
      } finally {
        setIsLoading(false);
      }
    };

    void loadData();
  }, [token]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!token) {
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const expense = await createExpense(token, {
        amount: Number(amount),
        currency,
        date,
        merchant,
        description: description || undefined,
        categoryId: categoryId || undefined,
        paymentMethod: paymentMethod || undefined
      });
      setExpenses((current) => [expense, ...current]);
      setAmount('');
      setMerchant('');
      setDescription('');
      setCategoryId('');
      setPaymentMethod('');
      setDate(today());
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to create expense');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryNameById = new Map(categories.map((category) => [category.id, category.name]));

  return (
    <AppShell>
      <section className="space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-amber-300">Manual entry MVP</p>
            <h1 className="mt-2 text-2xl font-bold text-white">Expenses</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Add transactions now; filters, summaries, imports, and richer analysis are staged for later phases.
            </p>
          </div>
          <span className="rounded-md border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-300">
            {expenses.length} transactions
          </span>
        </header>

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.4fr]">
          <form className="rounded-lg border border-slate-800 bg-slate-900 p-6" onSubmit={handleSubmit}>
            <h2 className="text-xl font-semibold text-white">Add expense</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-200">Amount</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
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
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value.toUpperCase())}
                  maxLength={3}
                  required
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-200">Date</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  type="date"
                  required
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-200">Merchant</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={merchant}
                  onChange={(event) => setMerchant(event.target.value)}
                  placeholder="Corner Cafe"
                  required
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-200">Category</span>
                <select
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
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
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Lunch"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-200">Payment method</span>
                <input
                  className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  placeholder="Credit card"
                />
              </label>
            </div>
            {error ? (
              <div className="mt-4 rounded-md border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-100">
                {error}
              </div>
            ) : null}
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-5 w-full rounded-md bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-wait disabled:opacity-70"
            >
              {isSubmitting ? 'Adding...' : 'Add expense'}
            </button>
          </form>

          <div className="rounded-lg border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold text-white">Transactions</h2>
            <div className="mt-5 overflow-hidden rounded-lg border border-slate-800">
              {isLoading ? (
                <p className="bg-slate-950 p-5 text-sm text-slate-400">Loading expenses...</p>
              ) : expenses.length === 0 ? (
                <div className="bg-slate-950 p-8 text-center">
                  <h3 className="text-lg font-semibold text-white">No expenses yet</h3>
                  <p className="mt-2 text-sm text-slate-400">
                    Add your first transaction to start building your spending history.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="bg-slate-950 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium">Merchant</th>
                        <th className="px-4 py-3 font-medium">Category</th>
                        <th className="px-4 py-3 font-medium">Payment</th>
                        <th className="px-4 py-3 text-right font-medium">Amount</th>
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
                            {expense.categoryId ? categoryNameById.get(expense.categoryId) ?? 'Category' : 'Uncategorized'}
                          </td>
                          <td className="px-4 py-4 text-slate-400">{expense.paymentMethod ?? 'Not set'}</td>
                          <td className="px-4 py-4 text-right font-semibold text-white">
                            {formatAmount(expense)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
