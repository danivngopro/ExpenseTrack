import { FormEvent, useEffect, useState } from 'react';
import type { Category } from '@expensequest/shared';
import { useAuth } from '../auth/AuthContext';
import { createCategory, deleteCategory, fetchCategories, updateCategory } from '../lib/api';
import { AppShell } from './AppShell';

export function CategoriesPage() {
  const { token } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#2563EB');
  const [icon, setIcon] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      return;
    }

    const loadCategories = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetchCategories(token);
        setCategories(response.categories);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load categories');
      } finally {
        setIsLoading(false);
      }
    };

    void loadCategories();
  }, [token]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!token) {
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      if (editingCategoryId) {
        const category = await updateCategory(token, editingCategoryId, {
          name,
          color,
          icon: icon || null
        });
        setCategories((current) =>
          current
            .map((item) => (item.id === category.id ? category : item))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      } else {
        const category = await createCategory(token, {
          name,
          color,
          icon: icon || undefined
        });
        setCategories((current) => [...current, category].sort((a, b) => a.name.localeCompare(b.name)));
      }

      setName('');
      setColor('#2563EB');
      setIcon('');
      setEditingCategoryId(null);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save category');
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEditing = (category: Category) => {
    setEditingCategoryId(category.id);
    setName(category.name);
    setColor(category.color ?? '#2563EB');
    setIcon(category.icon ?? '');
    setError(null);
  };

  const cancelEditing = () => {
    setEditingCategoryId(null);
    setName('');
    setColor('#2563EB');
    setIcon('');
    setError(null);
  };

  const handleDelete = async (category: Category) => {
    if (!token || !window.confirm(`Delete category "${category.name}"? Existing expenses will become uncategorized.`)) {
      return;
    }

    setError(null);

    try {
      await deleteCategory(token, category.id);
      setCategories((current) => current.filter((item) => item.id !== category.id));

      if (editingCategoryId === category.id) {
        cancelEditing();
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete category');
    }
  };

  return (
    <AppShell>
      <section className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="rounded-lg border border-slate-800 bg-slate-900 p-6">
          <p className="text-sm font-medium text-amber-300">Category management</p>
          <h1 className="mt-2 text-2xl font-bold text-white">
            {editingCategoryId ? 'Edit category' : 'Create a category'}
          </h1>
          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Name</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Groceries"
                maxLength={80}
                required
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Color</span>
              <input
                className="mt-2 h-12 w-full cursor-pointer rounded-md border border-slate-700 bg-slate-950 px-2 py-1"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                type="color"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-slate-200">Icon label</span>
              <input
                className="mt-2 w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-3 text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-blue-300 focus:ring-2 focus:ring-blue-300/20"
                value={icon}
                onChange={(event) => setIcon(event.target.value)}
                placeholder="shopping-basket"
                maxLength={50}
              />
            </label>
            {error ? (
              <div className="rounded-md border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-100">
                {error}
              </div>
            ) : null}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-md bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-300 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:cursor-wait disabled:opacity-70"
            >
              {isSubmitting ? 'Saving...' : editingCategoryId ? 'Save category' : 'Create category'}
            </button>
            {editingCategoryId ? (
              <button
                type="button"
                onClick={cancelEditing}
                className="w-full rounded-md border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
              >
                Cancel edit
              </button>
            ) : null}
          </form>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900 p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-white">Categories</h2>
              <p className="mt-1 text-sm text-slate-400">User-owned labels for expense analysis.</p>
            </div>
            <span className="rounded-full bg-slate-950 px-3 py-1 text-sm text-slate-300">{categories.length}</span>
          </div>

          <div className="mt-6">
            {isLoading ? (
              <p className="text-sm text-slate-400">Loading categories...</p>
            ) : categories.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950 p-8 text-center">
                <h3 className="text-lg font-semibold text-white">No categories yet</h3>
                <p className="mt-2 text-sm text-slate-400">
                  Add your first category to start grouping expenses by spending area.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-800">
                {categories.map((category) => (
                  <li key={category.id} className="flex items-center justify-between gap-4 py-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: category.color ?? '#64748B' }}
                      />
                      <div>
                        <p className="font-medium text-white">{category.name}</p>
                        <p className="text-sm text-slate-500">{category.icon ?? 'No icon label'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditing(category)}
                        className="rounded-md border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-blue-300 hover:text-blue-100"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(category)}
                        className="rounded-md border border-rose-400/30 px-3 py-2 text-xs font-medium text-rose-100 transition-colors hover:border-rose-300 hover:bg-rose-400/10"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
