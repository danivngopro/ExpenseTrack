import { useEffect, useState } from 'react';
import type { AnalyticsSummaryResponse } from '@expensequest/shared';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useAuth } from '../auth/AuthContext';
import { apiBaseUrl, fetchAnalyticsSummary, fetchHealth } from '../lib/api';
import { AppShell } from './AppShell';

const formatCurrency = (amount: string, currency: string) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency
  }).format(Number(amount));

const chartCurrency = (value: number, currency: string) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0
  }).format(value);

export function DashboardPage() {
  const { token, user, authStatus } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummaryResponse | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState(true);
  const [apiStatus, setApiStatus] = useState<'idle' | 'checking' | 'connected' | 'disconnected'>('idle');

  useEffect(() => {
    if (!token) {
      return;
    }

    const loadSummary = async () => {
      setIsSummaryLoading(true);
      setSummaryError(null);

      try {
        setSummary(await fetchAnalyticsSummary(token));
      } catch (error) {
        setSummaryError(error instanceof Error ? error.message : 'Unable to load dashboard summary');
      } finally {
        setIsSummaryLoading(false);
      }
    };

    void loadSummary();
  }, [token]);

  const checkApi = async () => {
    setApiStatus('checking');

    try {
      await fetchHealth();
      setApiStatus('connected');
    } catch {
      setApiStatus('disconnected');
    }
  };

  const trend = summary?.monthlyTrend ?? [];
  const previousMonthTotal = Number(trend.at(-2)?.total ?? 0);
  const currentMonthTotal = Number(trend.at(-1)?.total ?? 0);
  const trendDelta = currentMonthTotal - previousMonthTotal;
  const trendLabel =
    trend.length < 2
      ? 'No trend yet'
      : trendDelta === 0
        ? 'Flat vs last month'
        : `${trendDelta > 0 ? '+' : ''}${formatCurrency(trendDelta.toFixed(2), summary?.currency ?? 'USD')} vs last month`;

  return (
    <AppShell>
      <section className="space-y-8">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-amber-300">Personal finance analytics</p>
            <h1 className="text-3xl font-bold text-white">Expense overview</h1>
            <p className="max-w-2xl text-sm leading-6 text-slate-400">
              Track spend, categorize transactions, and build the analysis layer one reliable module at a time.
            </p>
          </div>
          <div className="rounded-md border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-300">
            Signed in as <span className="font-medium text-slate-100">{user?.displayName || user?.username}</span>
          </div>
        </header>

        {summaryError ? (
          <div className="rounded-md border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
            {summaryError}
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Total spent this month</p>
            <p className="mt-3 text-3xl font-bold text-white">
              {isSummaryLoading || !summary
                ? 'Loading...'
                : formatCurrency(summary.totalSpentThisMonth, summary.currency)}
            </p>
            <p className="mt-2 text-xs text-slate-500">Current calendar month.</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Top category</p>
            <p className="mt-3 text-3xl font-bold text-blue-200">
              {isSummaryLoading ? 'Loading...' : summary?.topCategoryThisMonth?.name ?? 'None yet'}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {summary?.topCategoryThisMonth
                ? formatCurrency(summary.topCategoryThisMonth.total, summary.currency)
                : 'Create categories to classify spending.'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Transactions</p>
            <p className="mt-3 text-3xl font-bold text-emerald-200">
              {isSummaryLoading || !summary ? 'Loading...' : summary.expenseCountThisMonth}
            </p>
            <p className="mt-2 text-xs text-slate-500">Expenses this month.</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Monthly trend</p>
            <p className="mt-3 text-2xl font-bold text-amber-200">{isSummaryLoading ? 'Loading...' : trendLabel}</p>
            <p className="mt-2 text-xs text-slate-500">Compared with previous month.</p>
          </div>
        </div>

        {summary?.mixedCurrencies ? (
          <div className="rounded-md border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
            Analytics currently sums mixed currencies without conversion. Keep expenses in one currency for clean MVP
            totals.
          </div>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-lg border border-slate-800 bg-slate-900 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-white">Monthly spending trend</h2>
                <p className="mt-1 text-sm text-slate-500">Last six months</p>
              </div>
            </div>
            <div className="mt-5 h-72">
              {isSummaryLoading ? (
                <div className="flex h-full items-center justify-center rounded-lg bg-slate-950 text-sm text-slate-400">
                  Loading chart...
                </div>
              ) : !summary || summary.monthlyTrend.every((point) => Number(point.total) === 0) ? (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-950 px-6 text-center text-sm text-slate-400">
                  Add expenses across months to build a spending trend.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={summary.monthlyTrend.map((point) => ({ ...point, total: Number(point.total) }))}>
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                    <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} />
                    <YAxis
                      stroke="#94A3B8"
                      fontSize={12}
                      tickFormatter={(value) => chartCurrency(Number(value), summary.currency)}
                    />
                    <Tooltip
                      contentStyle={{
                        background: '#020617',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#E2E8F0'
                      }}
                      formatter={(value) => [formatCurrency(String(value), summary.currency), 'Spent']}
                    />
                    <Line type="monotone" dataKey="total" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold text-white">Category chart</h2>
            <p className="mt-1 text-sm text-slate-500">Current month</p>
            <div className="mt-5 h-72">
              {isSummaryLoading ? (
                <div className="flex h-full items-center justify-center rounded-lg bg-slate-950 text-sm text-slate-400">
                  Loading chart...
                </div>
              ) : !summary || summary.spendingByCategory.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-950 px-6 text-center text-sm text-slate-400">
                  Categorized spending appears here after expenses are added.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={summary.spendingByCategory.map((category) => ({
                      ...category,
                      total: Number(category.total)
                    }))}
                    layout="vertical"
                    margin={{ left: 16, right: 16 }}
                  >
                    <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" horizontal={false} />
                    <XAxis
                      type="number"
                      stroke="#94A3B8"
                      fontSize={12}
                      tickFormatter={(value) => chartCurrency(Number(value), summary.currency)}
                    />
                    <YAxis type="category" dataKey="name" stroke="#94A3B8" fontSize={12} width={90} />
                    <Tooltip
                      contentStyle={{
                        background: '#020617',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#E2E8F0'
                      }}
                      formatter={(value) => [formatCurrency(String(value), summary.currency), 'Spent']}
                    />
                    <Bar dataKey="total" radius={[0, 4, 4, 0]}>
                      {summary.spendingByCategory.map((category) => (
                        <Cell key={category.categoryId ?? category.name} fill={category.color ?? '#3B82F6'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="rounded-lg border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold text-white">Recent expenses</h2>
            <div className="mt-5 overflow-hidden rounded-lg border border-slate-800">
              {isSummaryLoading ? (
                <p className="bg-slate-950 p-5 text-sm text-slate-400">Loading recent expenses...</p>
              ) : !summary || summary.recentExpenses.length === 0 ? (
                <p className="bg-slate-950 p-5 text-sm text-slate-400">No expenses yet.</p>
              ) : (
                <ul className="divide-y divide-slate-800">
                  {summary.recentExpenses.map((expense) => (
                    <li key={expense.id} className="flex items-center justify-between gap-4 px-4 py-3">
                      <div>
                        <p className="font-medium text-white">{expense.merchant}</p>
                        <p className="text-xs text-slate-500">{new Date(expense.date).toLocaleDateString()}</p>
                      </div>
                      <p className="font-semibold text-white">{formatCurrency(expense.amount, expense.currency)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-xl font-semibold text-white">Spending by category</h2>
            <div className="mt-5 space-y-3">
              {isSummaryLoading ? (
                <p className="text-sm text-slate-400">Loading categories...</p>
              ) : !summary || summary.spendingByCategory.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-700 bg-slate-950 p-5 text-sm text-slate-400">
                  No category spending this month.
                </p>
              ) : (
                summary.spendingByCategory.map((category) => (
                  <div key={category.categoryId ?? 'uncategorized'} className="rounded-md bg-slate-950 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: category.color ?? '#64748B' }}
                        />
                        <p className="font-medium text-white">{category.name}</p>
                      </div>
                      <p className="font-semibold text-white">{formatCurrency(category.total, summary.currency)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <section className="rounded-lg border border-slate-800 bg-slate-900 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white">API/auth status</h2>
              <p className="mt-1 break-all text-sm text-slate-400">{apiBaseUrl}</p>
            </div>
            <span className="w-fit rounded-full bg-emerald-400/15 px-3 py-1 text-sm font-medium text-emerald-200">
              {authStatus}
            </span>
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => void checkApi()}
              disabled={apiStatus === 'checking'}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-wait disabled:opacity-70"
            >
              {apiStatus === 'checking' ? 'Checking...' : 'Check API'}
            </button>
            <p className="text-sm text-slate-300">
              {apiStatus === 'idle' ? 'Ready to verify the health endpoint.' : `API is ${apiStatus}.`}
            </p>
          </div>
        </section>
      </section>
    </AppShell>
  );
}
