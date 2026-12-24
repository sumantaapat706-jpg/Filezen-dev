import React, { useState, useRef } from 'react';
import {
  Upload, ArrowLeft, Sparkles, RotateCw,
  ChevronLeft, ChevronRight, Download, AlertTriangle, Shuffle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

// Reliable local worker setup for Vite + Vercel deployments
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export default function PdftoFlashcards() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cards, setCards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [fileName, setFileName] = useState('');
  const fileInputRef = useRef(null);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setLoading(true);
    setErrorMsg('');

    try {
      const buffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: buffer });
      const pdfDoc = await loadingTask.promise;

      let allLines = [];
      const maxPages = Math.min(pdfDoc.numPages, 15);

      for (let i = 1; i <= maxPages; i++) {
        const page = await pdfDoc.getPage(i);
        const textContent = await page.getTextContent();

        const lineMap = {};
        textContent.items.forEach((item) => {
          const text = (item.str || '').trim();
          if (!text) return;
          const y = Math.round(item.transform[5] / 5) * 5;
          if (!lineMap[y]) lineMap[y] = [];
          lineMap[y].push({ x: item.transform[4], text });
        });

        const sortedY = Object.keys(lineMap)
          .map(Number)
          .sort((a, b) => b - a);

        sortedY.forEach((y) => {
          const lineText = lineMap[y]
            .sort((a, b) => a.x - b.x)
            .map((part) => part.text)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();

          if (lineText.length > 3) {
            allLines.push(lineText);
          }
        });
      }

      let generatedCards = [];

      // Extract text-based formula & definition pairs
      for (let i = 0; i < allLines.length; i++) {
        const line = allLines[i];

        if (line.includes('=') && line.split('=')[0].trim().length > 1) {
          const [lhs, ...rhs] = line.split('=');
          generatedCards.push({
            id: generatedCards.length + 1,
            front: `Formula / Expression: ${lhs.trim()}`,
            back: `${lhs.trim()} = ${rhs.join('=').trim()}`,
          });
        } else if (
          line.includes(':') &&
          line.split(':')[0].trim().length > 1 &&
          line.split(':')[1].trim().length > 2
        ) {
          const [term, ...desc] = line.split(':');
          generatedCards.push({
            id: generatedCards.length + 1,
            front: term.trim(),
            back: desc.join(':').trim(),
          });
        } else if (i + 1 < allLines.length) {
          generatedCards.push({
            id: generatedCards.length + 1,
            front: line,
            back: allLines[i + 1],
          });
          i++;
        }
      }

      generatedCards = generatedCards.slice(0, 30);

      // If scanned/image PDF has no selectable text, render each page as a visual flashcard
      if (generatedCards.length === 0) {
        const pageLimit = Math.min(pdfDoc.numPages, 10);
        for (let p = 1; p <= pageLimit; p++) {
          const page = await pdfDoc.getPage(p);
          const viewport = page.getViewport({ scale: 1.2 });
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          await page.render({ canvasContext: ctx, viewport }).promise;
          const imgDataUrl = canvas.toDataURL('image/jpeg', 0.8);

          generatedCards.push({
            id: p,
            front: `Page ${p} of ${pdfDoc.numPages} — Recall the formulas/notes on this page before flipping!`,
            back: `Page ${p} Reference Sheet`,
            image: imgDataUrl,
          });
        }
      }

      setCards(generatedCards);
      setCurrentIndex(0);
      setIsFlipped(false);
    } catch (err) {
      console.error('PDF parsing error:', err);
      setErrorMsg('Could not parse this PDF. Please check if the file is password-protected.');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleShuffle = () => {
    if (cards.length <= 1) return;
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  // Generate a clean, printable PDF Flashcard Deck using pdf-lib
  const handleDownloadPdf = async () => {
    if (cards.length === 0) return;
    setDownloading(true);

    try {
      const outPdf = await PDFDocument.create();
      const boldFont = await outPdf.embedFont(StandardFonts.HelveticaBold);
      const regularFont = await outPdf.embedFont(StandardFonts.Helvetica);

      // Helper to remove unsupported Unicode glyphs for WinAnsi standard fonts
      const sanitize = (str) =>
        (str || '').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();

      let page = outPdf.addPage([595, 842]); // A4
      let y = 790;

      page.drawText(sanitize(`Flashcards Deck: ${fileName}`), {
        x: 40,
        y,
        size: 16,
        font: boldFont,
        color: rgb(0.11, 0.23, 0.54),
      });
      y -= 30;

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];

        if (y < 140) {
          page = outPdf.addPage([595, 842]);
          y = 790;
        }

        // Card border box
        page.drawRectangle({
          x: 40,
          y: y - 95,
          width: 515,
          height: 105,
          borderColor: rgb(0.8, 0.84, 0.9),
          borderWidth: 1,
          color: rgb(0.98, 0.99, 1),
        });

        page.drawText(sanitize(`Card ${i + 1} - Question:`), {
          x: 52,
          y: y - 12,
          size: 10,
          font: boldFont,
          color: rgb(0.15, 0.38, 0.92),
        });

        page.drawText(sanitize(card.front).slice(0, 85), {
          x: 52,
          y: y - 28,
          size: 11,
          font: regularFont,
          color: rgb(0.1, 0.1, 0.12),
        });

        page.drawText(sanitize(`Answer:`), {
          x: 52,
          y: y - 50,
          size: 10,
          font: boldFont,
          color: rgb(0.05, 0.55, 0.35),
        });

        page.drawText(sanitize(card.back).slice(0, 85), {
          x: 52,
          y: y - 66,
          size: 11,
          font: regularFont,
          color: rgb(0.2, 0.22, 0.25),
        });

        y -= 120;
      }

      const pdfBytes = await outPdf.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName.replace(/\.pdf$/i, '') || 'study'}-flashcards.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error('PDF export error:', err);
      setErrorMsg('Failed to generate downloadable PDF.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-2 shrink-0">
        <button
          onClick={() => navigate('/')}
          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 border border-slate-200 transition shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        <h1 className="font-bold text-slate-900 text-sm truncate">
          PDF to Flashcards
        </h1>

        {cards.length > 0 ? (
          <button
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 shadow-sm transition shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{downloading ? 'Saving...' : 'Download PDF'}</span>
          </button>
        ) : (
          <div className="w-16" />
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 flex flex-col items-center justify-center">
        {errorMsg && (
          <div className="mb-4 w-full p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {cards.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 text-center w-full">
            <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Sparkles className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              Turn Any PDF into Flashcards
            </h2>
            <p className="text-slate-600 text-sm mb-6">
              Upload your study notes, formula sheets, or textbook chapters to instantly generate active-recall flashcards.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-sm transition flex items-center justify-center gap-2 mx-auto text-sm"
            >
              <Upload className="w-4 h-4" />
              <span>{loading ? 'Creating Flashcards...' : 'Select PDF File'}</span>
            </button>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center space-y-5">
            {/* Top Deck Info Bar */}
            <div className="flex items-center justify-between w-full text-xs">
              <span className="font-semibold text-slate-600 truncate max-w-[60%]">
                {fileName} ({cards.length} Cards)
              </span>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleShuffle}
                  className="text-slate-600 hover:text-blue-600 flex items-center gap-1 font-medium"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>
                <button
                  onClick={() => {
                    setCards([]);
                    setErrorMsg('');
                  }}
                  className="text-blue-600 hover:underline font-medium"
                >
                  New PDF
                </button>
              </div>
            </div>

            {/* Interactive Flip Card */}
            <div
              onClick={() => setIsFlipped(!isFlipped)}
              className={`w-full min-h-[280px] rounded-2xl shadow-md border p-6 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all relative select-none ${
                isFlipped
                  ? 'bg-blue-50/40 border-blue-200'
                  : 'bg-white border-slate-200 hover:shadow-lg'
              }`}
            >
              <span
                className={`absolute top-4 left-4 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                  isFlipped
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-blue-50 text-blue-600'
                }`}
              >
                {isFlipped ? 'Answer (Back)' : 'Question (Front)'}
              </span>
              <span className="absolute top-4 right-4 text-slate-400 flex items-center gap-1 text-xs">
                <RotateCw className="w-3.5 h-3.5" /> Tap to flip
              </span>

              {isFlipped && cards[currentIndex].image ? (
                <div className="mt-6 flex flex-col items-center gap-2 w-full">
                  <img
                    src={cards[currentIndex].image}
                    alt={cards[currentIndex].back}
                    className="max-h-64 w-auto rounded-lg border border-slate-200 shadow-xs object-contain"
                  />
                  <span className="text-xs text-slate-500">{cards[currentIndex].back}</span>
                </div>
              ) : (
                <p className="text-base sm:text-lg font-medium text-slate-800 max-w-lg mt-4 break-words">
                  {isFlipped ? cards[currentIndex].back : cards[currentIndex].front}
                </p>
              )}
            </div>

            {/* Bottom Controls */}
            <div className="flex items-center justify-center gap-3 w-full pt-1">
              <button
                disabled={currentIndex === 0}
                onClick={() => {
                  setIsFlipped(false);
                  setCurrentIndex((c) => c - 1);
                }}
                className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 shadow-xs"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 min-w-[60px] text-center">
                {currentIndex + 1} / {cards.length}
              </span>
              <button
                disabled={currentIndex === cards.length - 1}
                onClick={() => {
                  setIsFlipped(false);
                  setCurrentIndex((c) => c + 1);
                }}
                className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 shadow-xs"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Download Deck Full Button */}
            <button
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloading
                  ? 'Building PDF Study Sheet...'
                  : `Download All ${cards.length} Flashcards (.pdf)`}
              </span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
