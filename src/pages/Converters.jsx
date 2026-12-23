import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Icons from 'lucide-react';
import { CONVERTER_CATEGORIES, POPULAR_CONVERTERS } from '../data/convertersData';

export default function Converters() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return CONVERTER_CATEGORIES;
    return CONVERTER_CATEGORIES.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.description.toLowerCase().includes(q) ||
        cat.tools.some((t) => t.label.toLowerCase().includes(q))
    );
  }, [search]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between">
        <button
          onClick={() => navigate('/')}
          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 border border-slate-200"
        >
          <Icons.ArrowLeft className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>
        <h1 className="font-bold text-slate-900 text-sm">Filezen Converters</h1>
        <div className="w-16" />
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <h2 className="text-2xl font-bold text-slate-900">All File Converters</h2>
          <p className="text-sm text-slate-600">
            Fast, privacy-first file conversion tools organized by category.
          </p>
        </div>

        {/* Search */}
        <div className="relative max-w-lg mx-auto">
          <Icons.Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search converters (e.g., JPG to PNG, PDF, JSON)..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Popular Converters */}
        {!search && (
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Popular Converters
            </h3>
            <div className="flex flex-wrap gap-2">
              {POPULAR_CONVERTERS.map((item) => (
                <button
                  key={item.slug}
                  onClick={() => navigate(`/converters/${item.categoryId}/${item.slug}`)}
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 hover:border-blue-400 hover:text-blue-600 transition shadow-xs"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Categories Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCategories.map((cat) => {
            const IconComp = Icons[cat.icon] || Icons.Folder;
            return (
              <button
                key={cat.id}
                onClick={() => navigate(`/converters/${cat.id}`)}
                className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-blue-400 hover:shadow-md transition flex items-start gap-3.5"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${cat.bg} ${cat.color}`}>
                  <IconComp className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900 text-sm truncate">{cat.name}</h3>
                    <Icons.ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{cat.description}</p>
                  <span className="inline-block mt-2 text-[11px] font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                    {cat.tools.length} tools
                  </span>
                </div>
              </button>
            );
          })}
        </section>
      </main>
    </div>
  );
}

