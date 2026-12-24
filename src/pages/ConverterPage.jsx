import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  File as FileIcon,
} from 'lucide-react';
import { CONVERTER_CATEGORIES } from '../convertersData';
import { runConversion } from '../utils/converterEngine';

export default function ConverterPage() {
  const { categoryId, slug } = useParams();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const category = CONVERTER_CATEGORIES.find((c) => c.id === categoryId);
  const tool = category?.tools.find((t) => t.slug === slug);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [quality, setQuality] = useState(0.9);
  const [progress, setProgress] = useState(0);
  const [converting, setConverting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!category || !tool) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <p className="text-slate-700 font-medium mb-4">Converter tool not found.</p>
        <button
          onClick={() => navigate('/converters')}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium"
        >
          Back to Converters
        </button>
      </div>
    );
  }

  const handleSelectFile = (selected) => {
    if (!selected) return;
    setFile(selected);
    setResult(null);
    setError('');
    setProgress(0);

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (selected.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(selected));
    } else {
      setPreviewUrl('');
    }
  };

  const handleConvert = async () => {
    if (!file) return;
    setConverting(true);
    setError('');
    setResult(null);
    setProgress(5);

    try {
      const output = await runConversion(file, tool, { quality }, setProgress);
      setResult(output);
    } catch (err) {
      setError(err?.message || 'Conversion failed.');
      setProgress(0);
    } finally {
      setConverting(false);
    }
  };

  const handleDownload = () => {
    if (!result?.blob) return;
    const url = URL.createObjectURL(result.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename || `converted.${tool.to}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const showQualitySlider =
    tool.engine === 'image' || tool.engine === 'pdf-to-image';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between">
        <button
          onClick={() => navigate(`/converters/${category.id}`)}
          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 border border-slate-200"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{category.name}</span>
        </button>
        <h1 className="font-bold text-slate-900 text-sm truncate">{tool.label}</h1>
        <div className="w-16" />
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{tool.label}</h2>
            <p className="text-xs text-slate-500 mt-0.5 uppercase">
              {tool.from} &rarr; {tool.to}
            </p>
            {tool.engine === 'unsupported' && tool.note && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5 mt-3">
                {tool.note}
              </p>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={tool.accept}
            onChange={(e) => {
              handleSelectFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-xl p-6 text-center transition flex flex-col items-center gap-2"
          >
            <Upload className="w-6 h-6 text-blue-600" />
            <span className="text-sm font-medium text-slate-700">
              {file ? file.name : 'Choose a file to convert'}
            </span>
          </button>

          {previewUrl && (
            <div className="flex justify-center">
              <img
                src={previewUrl}
                alt="Selected file preview"
                className="max-h-48 rounded-lg border border-slate-200 object-contain"
              />
            </div>
          )}

          {file && !previewUrl && (
            <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <FileIcon className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="truncate">{file.name}</span>
            </div>
          )}

          {showQualitySlider && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Output Quality</span>
                <span>{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          {converting && (
            <div className="space-y-1">
              <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-blue-600 h-2 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 text-right">{progress}%</p>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleConvert}
              disabled={!file || converting}
              className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl text-xs font-medium flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${converting ? 'animate-spin' : ''}`} />
              <span>{converting ? 'Converting...' : 'Convert File'}</span>
            </button>

            {result?.blob && (
              <button
                type="button"
                onClick={handleDownload}
                className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-medium flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Download ({result.filename})</span>
              </button>
            )}
          </div>

          {result?.blob && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Converted and ready to download.</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
