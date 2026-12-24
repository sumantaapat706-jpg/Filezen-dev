import React, { useState, useRef } from 'react';
import {
  Upload,
  ArrowLeft,
  Layers,
  Repeat,
  ChevronLeft,
  ChevronRight,
  Download,
  AlertCircle,
  Shuffle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export default function StudyDeckMaker() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [deck, setDeck] = useState([]);
  const [index, setIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [sourceName, setSourceName] = useState('');

  const buildDeckFromPdf = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSourceName(file.name);
    setBusy(true);
    setNotice('');

    try {
      const arrayBuffer = await file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

      const extractedLines = [];
      const pagesToScan = Math.min(doc.numPages, 15);

      for (let pageNum = 1; pageNum <= pagesToScan; pageNum++) {
        const page = await doc.getPage(pageNum);
        const content = await page.getTextContent();

        const rowsByY = {};
        content.items.forEach((item) => {
          const piece = (item.str || '').trim();
          if (!piece) return;
          const bucketY = Math.round(item.transform[5] / 5) * 5;
          if (!rowsByY[bucketY]) rowsByY[bucketY] = [];
          rowsByY[bucketY].push({ x: item.transform[4], piece });
        });

        const orderedYs = Object.keys(rowsByY)
          .map(Number)
          .sort((a, b) => b - a);

        orderedYs.forEach((yKey) => {
          const merged = rowsByY[yKey]
            .sort((a, b) => a.x - b.x)
            .map((entry) => entry.piece)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();

          if (merged.length > 3) {
            extractedLines.push(merged);
          }
        });
      }

      const cards = [];
      for (let i = 0; i < extractedLines.length; i++) {
        const current = extractedLines[i];

        if (current.includes('=') && current.split('=')[0].trim().length > 1) {
          const [left, ...right] = current.split('=');
          cards.push({
            id: cards.length + 1,
            tag: 'Equation',
            prompt: left.trim(),
            answer: `${left.trim()} = ${right.join('=').trim()}`,
          });
        } else if (
          current.includes(':') &&
          current.split(':')[0].trim().length > 1 &&
          current.split(':')[1].trim().length > 2
        ) {
          const [keyTerm, ...rest] = current.split(':');
          cards.push({
            id: cards.length + 1,
            tag: 'Definition',
            prompt: keyTerm.trim(),
            answer: rest.join(':').trim(),
          });
        } else if (i + 1 < extractedLines.length) {
          cards.push({
            id: cards.length + 1,
            tag: 'Concept',
            prompt: current,
            answer: extractedLines[i + 1],
          });
          i++;
        }
      }

      const trimmedDeck = cards.slice(0, 30);

      if (trimmedDeck.length === 0) {
        const visualLimit = Math.min(doc.numPages, 10);
        for (let p = 1; p <= visualLimit; p++) {
          const page = await doc.getPage(p);
          const viewport = page.getViewport({ scale: 1.2 });
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          await page.render({ canvasContext: ctx, viewport }).promise;
          const previewData = canvas.toDataURL('image/jpeg', 0.8);

          trimmedDeck.push({
            id: p,
            tag: 'Visual Page',
            prompt: `Page ${p} of ${doc.numPages} — Review the key points before revealing.`,
            answer: `Page ${p} Snapshot`,
            previewData,
          });
        }
      }

      setDeck(trimmedDeck);
      setIndex(0);
      setShowAnswer(false);
    } catch (err) {
      console.error('Deck generation failed:', err);
      setNotice('Unable to read that PDF. Make sure it is not password-protected.');
    } finally {
      setBusy(false);
      event.target.value = '';
    }
  };

  const shuffleDeck = () => {
    if (deck.length <= 1) return;
    const copy = [...deck].sort(() => Math.random() - 0.5);
    setDeck(copy);
    setIndex(0);
    setShowAnswer(false);
  };

  const exportDeckPdf = async () => {
    if (deck.length === 0) return;
    setExporting(true);

    try {
      const pdf = await PDFDocument.create();
      const headingFont = await pdf.embedFont(StandardFonts.HelveticaBold);
      const bodyFont = await pdf.embedFont(StandardFonts.Helvetica);

      const cleanAscii = (value) =>
        (value || '').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();

      let page = pdf.addPage([595, 842]);
      let cursorY = 790;

      page.drawText(cleanAscii(`Study Deck: ${sourceName}`), {
        x: 40,
        y: cursorY,
        size: 16,
        font: headingFont,
        color: rgb(0.18, 0.22, 0.52),
      });
      cursorY -= 32;

      deck.forEach((item, idx) => {
        if (cursorY < 140) {
          page = pdf.addPage([595, 842]);
          cursorY = 790;
        }

        page.drawRectangle({
          x: 40,
          y: cursorY - 96,
          width: 515,
          height: 106,
          borderColor: rgb(0.78, 0.82, 0.92),
          borderWidth: 1,
          color: rgb(0.99, 0.99, 1),
        });

        page.drawText(cleanAscii(`#${idx + 1} [${item.tag}] Prompt:`), {
          x: 52,
          y: cursorY - 14,
          size: 10,
          font: headingFont,
          color: rgb(0.31, 0.27, 0.72),
        });

        page.drawText(cleanAscii(item.prompt).slice(0, 85), {
          x: 52,
          y: cursorY - 30,
          size: 11,
          font: bodyFont,
          color: rgb(0.1, 0.12, 0.16),
        });

        page.drawText(cleanAscii('Answer:'), {
          x: 52,
          y: cursorY - 52,
          size: 10,
          font: headingFont,
          color: rgb(0.06, 0.5, 0.36),
        });

        page.drawText(cleanAscii(item.answer).slice(0, 85), {
          x: 52,
          y: cursorY - 68,
          size: 11,
          font: bodyFont,
          color: rgb(0.2, 0.23, 0.28),
        });

        cursorY -= 122;
      });

      const bytes = await pdf.save();
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${sourceName.replace(/\.pdf$/i, '') || 'study'}-deck.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error('Deck PDF export error:', err);
      setNotice('Could not export the study deck PDF.');
    } finally {
      setExporting(false);
    }
  };

  const activeCard = deck[index];

  return (
    <div className="min-h-screen bg-indigo-50/40 flex flex-col">
      <header className="bg-white border-b border-indigo-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-xl flex items-center gap-1.5 border border-slate-200 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>

        <h1 className="font-bold text-slate-900 text-sm truncate">
          Study Deck Maker
        </h1>

        {deck.length > 0 ? (
          <button
            type="button"
            onClick={exportDeckPdf}
            disabled={exporting}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-medium flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : 'Save PDF'}</span>
          </button>
        ) : (
          <div className="w-16" />
        )}
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 flex flex-col items-center justify-center">
        {notice && (
          <div className="mb-4 w-full p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{notice}</span>
          </div>
        )}

        {deck.length === 0 ? (
          <div className="bg-white rounded-3xl shadow-xs border border-indigo-100 p-6 sm:p-8 text-center w-full">
            <div className="w-14 h-14 bg-indigo-100 text-indigo-700 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Layers className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              Build a Study Card Deck from PDF
            </h2>
            <p className="text-slate-600 text-sm mb-6">
              Select a PDF document to turn formulas, terms, and notes into interactive study cards.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              onChange={buildDeckFromPdf}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition flex items-center justify-center gap-2 mx-auto text-sm"
            >
              <Upload className="w-4 h-4" />
              <span>{busy ? 'Scanning PDF...' : 'Choose PDF'}</span>
            </button>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center space-y-4">
            <div className="flex items-center justify-between w-full text-xs px-1">
              <span className="font-semibold text-slate-700 truncate max-w-[60%]">
                {sourceName} &middot; {deck.length} cards
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={shuffleDeck}
                  className="text-slate-700 hover:text-indigo-600 flex items-center gap-1 font-medium"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeck([]);
                    setNotice('');
                  }}
                  className="text-indigo-600 hover:underline font-medium"
                >
                  Change PDF
                </button>
              </div>
            </div>

            <div
              onClick={() => setShowAnswer((prev) => !prev)}
              className={`w-full min-h-[280px] rounded-3xl border-2 p-6 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer transition relative select-none ${
                showAnswer
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : 'bg-white border-indigo-200 hover:border-indigo-300'
              }`}
            >
              <div className="w-full flex items-center justify-between text-[11px] font-semibold mb-4">
                <span
                  className={`px-2.5 py-1 rounded-full ${
                    showAnswer
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {showAnswer ? `Answer · ${activeCard.tag}` : `Prompt · ${activeCard.tag}`}
                </span>
                <span className="text-slate-400 flex items-center gap-1">
                  <Repeat className="w-3.5 h-3.5" /> Tap card to flip
                </span>
              </div>

              {showAnswer && activeCard.previewData ? (
                <div className="flex flex-col items-center gap-2 w-full">
                  <img
                    src={activeCard.previewData}
                    alt={activeCard.answer}
                    className="max-h-64 w-auto rounded-xl border border-slate-200 object-contain"
                  />
                  <span className="text-xs text-slate-600">{activeCard.answer}</span>
                </div>
              ) : (
                <p className="text-base sm:text-lg font-medium text-slate-900 max-w-lg break-words">
                  {showAnswer ? activeCard.answer : activeCard.prompt}
                </p>
              )}
            </div>

            <div className="flex items-center justify-center gap-4 w-full pt-1">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => {
                  setShowAnswer(false);
                  setIndex((i) => i - 1);
                }}
                className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 min-w-[64px] text-center">
                {index + 1} / {deck.length}
              </span>
              <button
                type="button"
                disabled={index === deck.length - 1}
                onClick={() => {
                  setShowAnswer(false);
                  setIndex((i) => i + 1);
                }}
                className="p-2.5 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={exportDeckPdf}
              disabled={exporting}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition"
            >
              <Download className="w-4 h-4" />
              <span>
                {exporting
                  ? 'Creating Study PDF...'
                  : `Download All ${deck.length} Cards (.pdf)`}
              </span>
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
