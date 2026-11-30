// src/pages/PDFToJPG.jsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { ArrowLeft, FileText, Image as ImageIcon, Loader2, Download } from 'lucide-react';

// Configure worker for PDF.js using CDN matching version
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

export default function PDFToJPG() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [convertedImages, setConvertedImages] = useState([]);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setConvertedImages([]);
      setProgress(0);
    }
  };

  const handleConvert = async () => {
    if (!file) return;
    setLoading(true);
    setProgress(0);
    setConvertedImages([]);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdfDoc = await loadingTask.promise;
      const numPages = pdfDoc.numPages;

      const imagesArray = [];

      for (let i = 1; i <= numPages; i++) {
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 }); // High-res render

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({ canvasContext: context, viewport }).promise;

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        imagesArray.push({ pageNum: i, url: dataUrl });

        setProgress(Math.round((i / numPages) * 100));
      }

      setConvertedImages(imagesArray);
    } catch (err) {
      console.error('PDF to JPG Detailed Error:', err);
      alert(`Failed to convert PDF to JPG: ${err.message || 'Invalid or encrypted file'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Link to="/" className="inline-flex items-center space-x-2 text-slate-500 hover:text-slate-800 font-medium text-sm mb-4">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </Link>

      <h1 className="text-3xl font-bold text-slate-800">PDF to JPG Converter</h1>
      <p className="text-slate-500 mt-1 mb-6">Render PDF pages as crisp high-resolution JPG images and download them individually.</p>

      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-5">
        <label className="border-2 border-dashed border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer hover:border-blue-500 transition-colors">
          <FileText className="w-10 h-10 text-blue-500 mb-3" />
          <span className="font-semibold text-slate-700">{file ? file.name : 'Choose PDF File'}</span>
          <input type="file" accept=".pdf" onChange={handleFileChange} className="hidden" />
        </label>

        {file && convertedImages.length === 0 && !loading && (
          <button
            onClick={handleConvert}
            className="w-full py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2"
          >
            <ImageIcon className="w-5 h-5" />
            <span>Convert Pages to JPG</span>
          </button>
        )}

        {loading && (
          <div className="space-y-2 py-4">
            <div className="flex justify-between text-sm text-slate-600">
              <span className="flex items-center space-x-2">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                <span>Rendering pages to JPG...</span>
              </span>
              <span>{progress}%</span>
            </div>
            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
              <div className="bg-blue-600 h-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
            </div>
          </div>
        )}

        {convertedImages.length > 0 && (
          <div className="space-y-6 pt-4">
            <h3 className="font-bold text-lg text-slate-800">Conversion Successful ({convertedImages.length} Pages)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {convertedImages.map((img) => (
                <div key={img.pageNum} className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3 flex flex-col items-center">
                  <span className="font-semibold text-sm text-slate-700">Page {img.pageNum}</span>
                  <img src={img.url} alt={`Page ${img.pageNum}`} className="w-full h-48 object-contain rounded border bg-white" />
                  <a
                    href={img.url}
                    download={`page_${img.pageNum}.jpg`}
                    className="w-full py-2 bg-emerald-600 text-white text-center font-medium rounded-lg hover:bg-emerald-700 transition-colors flex items-center justify-center space-x-2 text-sm"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Page {img.pageNum}</span>
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
