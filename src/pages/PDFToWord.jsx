// src/pages/PDFToWord.jsx
import React, { useState, useRef } from 'react';
import {
  FileType2,
  Upload,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ScanText,
  Lock,
  Eye,
} from 'lucide-react';
import {
  inspectPdfForConversion,
  convertPdfToDocx,
  formatFileSize,
} from '../utils/documentConverter';

export default function PDFToWord() {
  const [file, setFile] = useState(null);
  const [arrayBuffer, setArrayBuffer] = useState(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [numPages, setNumPages] = useState(0);
  const [requiresOcr, setRequiresOcr] = useState(false);
  const [useOcr, setUseOcr] = useState(false);
  const [includeImages, setIncludeImages] = useState(true);

  const [passwordNeeded, setPasswordNeeded] = useState(false);
  const [password, setPassword] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [docxBlob, setDocxBlob] = useState(null);
  const [previewBlocks, setPreviewBlocks] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);

  const resetAll = () => {
    if (pdfDoc) pdfDoc.destroy();
    setFile(null);
    setArrayBuffer(null);
    setPdfDoc(null);
    setNumPages(0);
    setRequiresOcr(false);
    setUseOcr(false);
    setPasswordNeeded(false);
    setPassword('');
    setConverting(false);
    setProgress(0);
    setStatusText('');
    setDocxBlob(null);
    setPreviewBlocks([]);
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const analyzeAndPrepare = async (buffer, selectedFile, pwd = '') => {
    setErrorMsg('');
    try {
      const result = await inspectPdfForConversion(buffer, pwd);
      setPdfDoc(result.pdfDoc);
      setNumPages(result.numPages);
      setRequiresOcr(result.requiresOcr);
      setUseOcr(result.requiresOcr);
      setPasswordNeeded(false);

      // Automatically start conversion if native text PDF; if scanned, let user confirm OCR
      if (!result.requiresOcr) {
        await runConversion(result.pdfDoc, false, true);
      }
    } catch (err) {
      if (err?.name === 'PasswordException') {
        setPasswordNeeded(true);
      } else {
        setErrorMsg(
          'Unable to read this PDF. The file may be corrupted or unsupported.'
        );
      }
    }
  };

  const handleSelectedFile = async (selected) => {
    if (!selected) return;
    resetAll();

    if (
      selected.type !== 'application/pdf' &&
      !selected.name.toLowerCase().endsWith('.pdf')
    ) {
      setErrorMsg('Please upload a valid .PDF document.');
      return;
    }

    setFile(selected);
    const buffer = await selected.arrayBuffer();
    setArrayBuffer(buffer);
    await analyzeAndPrepare(buffer, selected);
  };

  const runConversion = async (targetDoc = pdfDoc, ocrFlag = useOcr, imgFlag = includeImages) => {
    if (!targetDoc) return;
    setConverting(true);
    setErrorMsg('');
    setDocxBlob(null);

    try {
      const { docxBlob: generatedBlob, previewBlocks: blocks } =
        await convertPdfToDocx({
          pdfDoc: targetDoc,
          useOcr: ocrFlag,
          includeImages: imgFlag,
          onProgress: (pct, msg) => {
            setProgress(pct);
            setStatusText(msg);
          },
        });

      setDocxBlob(generatedBlob);
      setPreviewBlocks(blocks);
      setProgress(100);
      setStatusText('DOCX conversion complete!');
    } catch (err) {
      console.error(err);
      setErrorMsg('Conversion failed. Please try again with OCR mode enabled.');
    } finally {
      setConverting(false);
    }
  };

  const handleDownloadDocx = () => {
    if (!docxBlob || !file) return;
    const url = URL.createObjectURL(docxBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file.name.replace(/\.pdf$/i, '')}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-medium mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>100% Private Browser Processing + Built-in OCR</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          PDF to Word Converter
        </h1>
        <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-xl mx-auto">
          Transform PDF files into editable Microsoft Word (.DOCX) documents with
          headings, tables, images, and OCR support for scanned pages.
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
                ? 'border-indigo-600 bg-indigo-50/50'
                : 'border-slate-300 hover:border-indigo-500 hover:bg-slate-50/70'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => handleSelectedFile(e.target.files?.[0])}
              className="hidden"
            />
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
              <Upload className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-1">
              Drag & drop your PDF here
            </h2>
            <p className="text-sm text-slate-500 mb-5">
              Supports native text PDFs and scanned PDFs (<strong>.PDF</strong>)
            </p>
            <button
              type="button"
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl shadow-sm transition"
            >
              Browse Files
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* File Info Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                  <FileType2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatFileSize(file.size)}
                    {numPages > 0 ? ` • ${numPages} page${numPages > 1 ? 's' : ''}` : ''}
                  </p>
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

            {/* Password Prompt */}
            {passwordNeeded && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Lock className="w-4 h-4 text-amber-600" />
                  <span>Password-Protected PDF</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    placeholder="Enter PDF password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                  <button
                    onClick={() => analyzeAndPrepare(arrayBuffer, file, password)}
                    className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg"
                  >
                    Unlock
                  </button>
                </div>
              </div>
            )}

            {/* Scanned PDF / OCR Detection Alert */}
            {requiresOcr && !converting && !docxBlob && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-3">
                <div className="flex items-start gap-3">
                  <ScanText className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold">
                      Scanned PDF Detected — OCR Recommended
                    </h3>
                    <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                      This PDF contains little or no selectable text (likely scanned pages or images).
                      Standard extraction would produce an empty Word document. Run local OCR to
                      recognize and extract the text into an editable DOCX file.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => runConversion(pdfDoc, true, false)}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-medium rounded-xl shadow-sm"
                >
                  Convert with OCR (Local Browser Recognition)
                </button>
              </div>
            )}

            {/* Conversion Options Bar (when ready) */}
            {pdfDoc && !converting && !requiresOcr && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeImages}
                      onChange={(e) => setIncludeImages(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Preserve Embedded Images</span>
                  </label>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useOcr}
                      onChange={(e) => setUseOcr(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Force OCR Mode</span>
                  </label>
                </div>
                <button
                  onClick={() => runConversion(pdfDoc, useOcr, includeImages)}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg"
                >
                  Re-convert with Options
                </button>
              </div>
            )}

            {/* Progress Indicator */}
            {converting && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>{statusText}</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Success Banner + Extracted Content Preview */}
            {docxBlob && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="font-medium">
                      Editable Word (.DOCX) file is ready!
                    </span>
                  </div>
                  <button
                    onClick={handleDownloadDocx}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl shadow-sm flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download DOCX</span>
                  </button>
                </div>

                {/* Extracted Document Structure Preview */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-medium text-slate-600">
                    <div className="flex items-center gap-2">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Extracted Content Preview</span>
                    </div>
                    <span>{previewBlocks.length} blocks extracted</span>
                  </div>
                  <div className="p-4 max-h-72 overflow-y-auto space-y-2 text-xs bg-white">
                    {previewBlocks.length === 0 ? (
                      <p className="text-slate-400 italic">
                        No text blocks detected. Try enabling OCR mode above.
                      </p>
                    ) : (
                      previewBlocks.slice(0, 60).map((b, idx) => (
                        <div
                          key={idx}
                          className={`p-2 rounded ${
                            b.type === 'heading'
                              ? 'font-bold text-slate-900 bg-slate-50 text-sm'
                              : b.type === 'table'
                              ? 'font-mono text-indigo-800 bg-indigo-50/40'
                              : 'text-slate-700'
                          }`}
                        >
                          <span className="text-[10px] text-slate-400 mr-2">
                            P{b.page}
                          </span>
                          {b.content}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error Display */}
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