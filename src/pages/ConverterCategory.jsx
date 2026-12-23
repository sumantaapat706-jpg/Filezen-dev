import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import * as Icons from 'lucide-react';
import { CONVERTER_CATEGORIES } from '../data/convertersData';

export default function ConverterCategory() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const category = CONVERTER_CATEGORIES.find((c) => c.id === categoryId);

  if (!category) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <p className="text-slate-700 font-medium mb-4">Converter category not found.</p>
        <button
          onClick={() => navigate('/converters')}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm"
        >
          Back to Converters
        </button>
      </div>
    );
  }

  const IconComp = Icons[category.icon] || Icons.Folder;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between">
        <button
          onClick={() => navigate('/converters')}
          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 border border-slate-200"
        >
          <Icons.ArrowLeft className="w-3.5 h-3.5" />
          <span>Converters</span>
        </button>
        <h1 className="font-bold text-slate-900 text-sm truncate">{category.name}</h1>
        <div className="w-16" />
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${category.bg} ${category.color}`}>
            <IconComp className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">{category.name}</h2>
            <p className="text-xs sm:text-sm text-slate-600">{category.description}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {category.tools.map((tool) => (
            <button
              key={tool.slug}
              onClick={() => navigate(`/converters/${category.id}/${tool.slug}`)}
              className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-blue-400 hover:shadow-sm transition flex items-center justify-between gap-2"
            >
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">{tool.label}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5 uppercase">
                  {tool.from} → {tool.to}
                  {tool.engine === 'unsupported' ? ' • Engine Pending' : ' • Ready'}
                </p>
              </div>
              <Icons.ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

