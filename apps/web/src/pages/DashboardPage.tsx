import { apiBaseUrl, fetchHealth } from '../lib/api';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from './AppShell';
import { useState } from 'react';

export function DashboardPage() {
  const { user, authStatus } = useAuth();
  const [apiStatus, setApiStatus] = useState<'idle' | 'checking' | 'connected' | 'disconnected'>('idle');

  const checkApi = async () => {
    setApiStatus('checking');

    try {
      await fetchHealth();
      setApiStatus('connected');
    } catch {
      setApiStatus('disconnected');
    }
  };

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

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Total spent this month</p>
            <p className="mt-3 text-3xl font-bold text-white">$0.00</p>
            <p className="mt-2 text-xs text-slate-500">Connects to expense summaries next phase.</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Top category</p>
            <p className="mt-3 text-3xl font-bold text-blue-200">None yet</p>
            <p className="mt-2 text-xs text-slate-500">Create categories to classify spending.</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Transactions</p>
            <p className="mt-3 text-3xl font-bold text-emerald-200">0</p>
            <p className="mt-2 text-xs text-slate-500">Manual expense entry is available now.</p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 p-5">
            <p className="text-sm text-slate-400">Monthly trend</p>
            <p className="mt-3 text-3xl font-bold text-amber-200">Flat</p>
            <p className="mt-2 text-xs text-slate-500">Charts are intentionally deferred.</p>
          </div>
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
