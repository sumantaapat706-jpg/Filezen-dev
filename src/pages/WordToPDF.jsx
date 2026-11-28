// src/pages/WordToPDF.jsx
import React, { useState, useRef, useEffect } from 'react';
import {
  FileText,
  Upload,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { convertDocxToPdf, formatFileSize } from '../utils/documentConverter';

export default function WordToPDF() {
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [converting, setConverting] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [warningMsg, setWarningMsg] = useState('');

  const fileInputRef = useRef(null);

  // Release temporary Object URL on unmount or reset
  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const resetAll = () => {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setFile(null);
    setPdfUrl(null);
    setProgress(0);
    setStatusText('');
    setErrorMsg('');
    setWarningMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSelectedFile = async (selected) => {
    if (!selected) return;
    resetAll();

    const nameLower = selected.name.toLowerCase();
    const isDoc = nameLower.endsWith('.doc') && !nameLower.endsWith('.docx');
    const isDocx = nameLower.endsWith('.docx');

    if (!isDoc && !isDocx) {
      setErrorMsg('Unsupported file type. Please upload a .DOCX or .DOC Word document.');
      return;
    }

    if (selected.size > 50 * 1024 * 1024) {
      setErrorMsg('File exceeds the 50 MB browser processing limit.');
      return;
    }

    setFile(selected);

    if (isDoc) {
      setWarningMsg(
        'Legacy binary .DOC (Word 97–2003) files cannot be rendered directly in the browser without a LibreOffice server. Please open the file in Word or Google Docs, save it as .DOCX, and upload it here for full layout preservation.'
      );
      return;
    }

    setConverting(true);
    try {
      const buffer = await selected.arrayBuffer();
      const blob = await convertDocxToPdf(buffer, (pct, msg) => {
        setProgress(pct);
        setStatusText(msg);
      });
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setProgress(100);
      setStatusText('Conversion complete!');
    } catch (err) {
      console.error(err);
      setErrorMsg(
        'Failed to convert this DOCX file. Ensure the document is not corrupted or password-protected.'
      );
    } finally {
      setConverting(false);
    }
  };

  const handleDownload = () => {
    if (!pdfUrl || !file) return;
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = `${file.name.replace(/\.docx?$/i, '')}.pdf`;
    a.click();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>100% Client-Side Conversion — Private & Free</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Word to PDF Converter
        </h1>
        <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-xl mx-auto">
          Convert DOCX documents into crisp, multi-page PDFs while preserving headings,
          tables, margins, fonts, and embedded images.
        </p>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        {!file ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleSelectedFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition ${
              isDragging
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300 hover:border-blue-500 hover:bg-slate-50/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => handleSelectedFile(e.target.files?.[0])}
              className="hidden"
            />
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
              <Upload className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-1">
              Drag & drop your Word file here
            </h2>
            <p className="text-sm text-slate-500 mb-5">
              Supports <strong>.DOCX</strong> (recommended) and <strong>.DOC</strong> up to 50 MB
            </p>
            <button
              type="button"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl shadow-sm transition"
            >
              Browse Files
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Uploaded File Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-slate-500">{formatFileSize(file.size)}</p>
                </div>
              </div>

              <button
                onClick={resetAll}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Convert Another File</span>
              </button>
            </div>

            {/* Progress Bar */}
            {converting && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>{statusText}</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Legacy .DOC Warning */}
            {warningMsg && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold mb-1">Legacy .DOC Format Detected</p>
                  <p className="text-xs leading-relaxed">{warningMsg}</p>
                </div>
              </div>
            )}

            {/* Success & PDF Preview */}
            {pdfUrl && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="font-medium">
                      Your Word document has been converted to PDF!
                    </span>
                  </div>
                  <button
                    onClick={handleDownload}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl shadow-sm flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download PDF</span>
                  </button>
                </div>

                {/* Live PDF Preview */}
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100">
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Converted PDF Preview</span>
                  </div>
                  <iframe
                    src={pdfUrl}
                    title="Converted PDF Preview"
                    className="w-full h-[460px] bg-white"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error Message */}
        {errorMsg && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}