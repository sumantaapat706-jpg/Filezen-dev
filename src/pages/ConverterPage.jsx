import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Upload, Download, CheckCircle2, AlertTriangle, RefreshCw, File as FileIcon
} from 'lucide-react';
import { CONVERTER_CATEGORIES } from '../data/convertersData';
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
          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm"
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
      setError(err.message || 'Conversion failed.');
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
    a.download = result.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setError('');
    setProgress(0);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
  };

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(2)} MB`;
  };

  const showQuality = tool.engine === 'image' && ['jpg', 'jpeg', 'webp'].includes(tool.to);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
        <button
          onClick={() => navigate(`/converters/${category.id}`)}
          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 border border-slate-200 shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{category.name}</span>
        </button>
        <h1 className="font-bold text-slate-900 text-sm truncate">{tool.label}</h1>
        <div className="w-16" />
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="text-center space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{tool.label} Converter</h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Convert .{tool.from.toUpperCase()} files to .{tool.to.toUpperCase()} securely in your browser.
          </p>
        </div>

        {tool.engine === 'unsupported' && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{tool.note}</span>
          </div>
        )}

        {/* Upload / Dropzone */}
        {!file ? (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleSelectFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="w-full bg-white border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-8 text-center cursor-pointer transition space-y-3"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={tool.accept}
              onChange={(e) => handleSelectFile(e.target.files?.[0])}
              className="hidden"
            />
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mx-auto">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800">
                Tap to upload or drag &amp; drop a .{tool.from.toUpperCase()} file
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Files stay private on your device.
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            {/* File Info */}
            <div className="flex items-center gap-3">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                  <FileIcon className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 truncate">{file.name}</p>
                <p className="text-xs text-slate-500">
                  {formatBytes(file.size)} • {file.type || tool.from.toUpperCase()}
                </p>
              </div>
              <button
                onClick={handleReset}
                className="text-xs text-slate-500 hover:text-red-600 font-medium px-2 py-1"
              >
                Remove
              </button>
            </div>

            {/* Settings */}
            {showQuality && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>Output Quality</span>
                  <span>{Math.round(quality * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.3"
                  max="1"
                  step="0.05"
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
            )}

            {/* Progress */}
            {converting && (
              <div className="space-y-1">
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 text-right">{progress}%</p>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Success */}
            {result && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>
                  Converted successfully! Output: <strong>{result.filename}</strong> ({formatBytes(result.blob.size)})
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              {!result ? (
                <button
                  onClick={handleConvert}
                  disabled={converting}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-sm font-medium transition"
                >
                  {converting ? 'Converting...' : `Convert to .${tool.to.toUpperCase()}`}
                </button>
              ) : (
                <>
                  <button
                    onClick={handleDownload}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download .{tool.to.toUpperCase()}</span>
                  </button>
                  <button
                    onClick={handleReset}
                    className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Convert Another</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
