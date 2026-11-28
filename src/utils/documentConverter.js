// src/utils/documentConverter.js
import * as pdfjsLib from 'pdfjs-dist';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ImageRun,
  PageBreak,
} from 'docx';
import { renderAsync } from 'docx-preview';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { createWorker } from 'tesseract.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

/**
 * Formats byte size into human-readable string
 */
export function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * WORD (.DOCX) -> PDF CONVERSION
 * Uses docx-preview to preserve margins, tables, headings, alignment, and images,
 * then renders each paginated sheet into a crisp multi-page jsPDF document.
 */
export async function convertDocxToPdf(arrayBuffer, onProgress) {
  onProgress?.(15, 'Parsing DOCX structure, styles, and embedded media...');

  // Create an off-screen container with clean print styling
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.width = '850px';
  host.style.background = '#ffffff';
  document.body.appendChild(host);

  try {
    await renderAsync(arrayBuffer, host, null, {
      className: 'filezen-docx',
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      breakPages: true,
      useBase64URL: true,
    });

    onProgress?.(45, 'Paginating document layout and tables...');

    // docx-preview renders each page as <section class="filezen-docx">
    const pageSections = host.querySelectorAll('section.filezen-docx');
    const targets = pageSections.length > 0 ? Array.from(pageSections) : [host];

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
      compress: true,
    });

    for (let i = 0; i < targets.length; i++) {
      const pct = 45 + Math.round(((i + 1) / targets.length) * 45);
      onProgress?.(pct, `Rendering page ${i + 1} of ${targets.length}...`);

      const section = targets[i];
      const rect = section.getBoundingClientRect();
      const isLandscape = rect.width > rect.height;

      const canvas = await html2canvas(section, {
        scale: 2, // High-DPI text & image clarity
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      const orientation = isLandscape ? 'landscape' : 'portrait';

      if (i > 0) {
        pdf.addPage('a4', orientation);
      } else if (isLandscape) {
        pdf.deletePage(1);
        pdf.addPage('a4', 'landscape');
      }

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const ratio = Math.min(pageW / canvas.width, pageH / canvas.height);
      const renderW = canvas.width * ratio;
      const renderH = canvas.height * ratio;

      pdf.addImage(imgData, 'JPEG', 0, 0, renderW, renderH, undefined, 'FAST');
    }

    onProgress?.(98, 'Finalizing PDF file...');
    const pdfBlob = pdf.output('blob');
    return pdfBlob;
  } finally {
    document.body.removeChild(host);
  }
}

/**
 * ANALYZE PDF FOR TEXT VS SCANNED (OCR NEEDED)
 */
export async function inspectPdfForConversion(arrayBuffer, password = '') {
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer.slice(0),
    password,
  });
  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  let totalChars = 0;
  const samplePages = Math.min(numPages, 5);

  for (let i = 1; i <= samplePages; i++) {
    const page = await pdfDoc.getPage(i);
    const tc = await page.getTextContent();
    totalChars += tc.items.reduce((sum, item) => sum + (item.str?.trim().length || 0), 0);
  }

  const requiresOcr = totalChars < 25;
  return { pdfDoc, numPages, requiresOcr };
}

/**
 * Reconstructs structured lines, headings, alignment, and basic tables from PDF.js items
 */
function structurePageTextItems(items, pageWidth) {
  const cleanItems = items
    .filter((it) => it.str && it.str.trim().length > 0)
    .map((it) => {
      const fontSize = Math.round(Math.hypot(it.transform[0], it.transform[1]) || 11);
      return {
        str: it.str,
        x: it.transform[4],
        y: it.transform[5], // PDF bottom-up Y
        width: it.width || it.str.length * (fontSize * 0.5),
        fontSize,
        bold: /bold|black|heavy/i.test(it.fontName || ''),
        italic: /italic|oblique/i.test(it.fontName || ''),
      };
    });

  // Sort top-to-bottom (descending Y), then left-to-right (ascending X)
  cleanItems.sort((a, b) => {
    if (Math.abs(b.y - a.y) > 4) return b.y - a.y;
    return a.x - b.x;
  });

  // Group items into visual rows
  const rows = [];
  for (const item of cleanItems) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(lastRow.y - item.y) <= 4.5) {
      lastRow.items.push(item);
    } else {
      rows.push({ y: item.y, items: [item] });
    }
  }

  // Compute median body font size to detect headings
  const sizes = cleanItems.map((i) => i.fontSize).sort((a, b) => a - b);
  const medianSize = sizes[Math.floor(sizes.length / 2)] || 11;

  return rows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    const minX = row.items[0].x;
    const maxRight = Math.max(...row.items.map((i) => i.x + i.width));
    const rowWidth = maxRight - minX;
    const centerOffset = Math.abs(minX + rowWidth / 2 - pageWidth / 2);

    // Detect table-like multi-column gaps (> 38pt gap between segments)
    const cells = [];
    let currentCell = [row.items[0]];
    for (let k = 1; k < row.items.length; k++) {
      const prev = row.items[k - 1];
      const curr = row.items[k];
      const gap = curr.x - (prev.x + prev.width);
      if (gap > 38) {
        cells.push(currentCell.map((c) => c.str).join(' '));
        currentCell = [curr];
      } else {
        currentCell.push(curr);
      }
    }
    cells.push(currentCell.map((c) => c.str).join(' '));

    const maxFont = Math.max(...row.items.map((i) => i.fontSize));
    let heading = null;
    if (maxFont >= medianSize * 1.45) heading = HeadingLevel.HEADING_1;
    else if (maxFont >= medianSize * 1.2) heading = HeadingLevel.HEADING_2;

    let alignment = AlignmentType.LEFT;
    if (centerOffset < 28 && rowWidth < pageWidth * 0.75) {
      alignment = AlignmentType.CENTER;
    } else if (minX > pageWidth * 0.55) {
      alignment = AlignmentType.RIGHT;
    }

    return {
      text: row.items.map((i) => i.str).join(' '),
      runs: row.items,
      cells,
      isTableRow: cells.length >= 2,
      heading,
      alignment,
      maxFont,
    };
  });
}

/**
 * Extracts embedded raster images from a PDF.js page via operator list
 */
async function extractPageImages(page) {
  const extracted = [];
  try {
    const ops = await page.getOperatorList();
    for (let i = 0; i < ops.fnArray.length; i++) {
      if (ops.fnArray[i] === pdfjsLib.OPS.paintImageXObject) {
        const imgName = ops.argsArray[i][0];
        const imgObj = await new Promise((resolve) => {
          page.objs.get(imgName, (obj) => resolve(obj));
        });
        if (imgObj && imgObj.width && imgObj.height && imgObj.data) {
          const canvas = document.createElement('canvas');
          canvas.width = imgObj.width;
          canvas.height = imgObj.height;
          const ctx = canvas.getContext('2d');
          const imgData = ctx.createImageData(imgObj.width, imgObj.height);

          if (imgObj.data.length === imgObj.width * imgObj.height * 4) {
            imgData.data.set(imgObj.data);
          } else if (imgObj.data.length === imgObj.width * imgObj.height * 3) {
            for (let p = 0, q = 0; p < imgObj.data.length; p += 3, q += 4) {
              imgData.data[q] = imgObj.data[p];
              imgData.data[q + 1] = imgObj.data[p + 1];
              imgData.data[q + 2] = imgObj.data[p + 2];
              imgData.data[q + 3] = 255;
            }
          } else {
            continue;
          }

          ctx.putImageData(imgData, 0, 0);
          const dataUrl = canvas.toDataURL('image/png');
          const base64 = dataUrl.split(',')[1];
          const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

          const maxDocWidth = 460;
          const scale = imgObj.width > maxDocWidth ? maxDocWidth / imgObj.width : 1;
          extracted.push({
            bytes,
            width: Math.round(imgObj.width * scale),
            height: Math.round(imgObj.height * scale),
          });
        }
      }
    }
  } catch {
    // Non-fatal if an image XObject uses an unsupported color space
  }
  return extracted;
}

/**
 * PDF -> WORD (.DOCX) CONVERSION
 * Supports both Native Text/Table/Image Extraction and Tesseract.js OCR for scanned PDFs.
 */
export async function convertPdfToDocx({
  pdfDoc,
  useOcr = false,
  includeImages = true,
  onProgress,
}) {
  const numPages = pdfDoc.numPages;
  const docChildren = [];
  const previewBlocks = [];
  let ocrWorker = null;

  if (useOcr) {
    onProgress?.(10, 'Initializing local OCR engine (Tesseract)...');
    ocrWorker = await createWorker('eng');
  }

  try {
    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      const pct = 15 + Math.round((pageNum / numPages) * 75);
      onProgress?.(
        pct,
        useOcr
          ? `Running OCR on scanned page ${pageNum} of ${numPages}...`
          : `Extracting text, layout, and media from page ${pageNum} of ${numPages}...`
      );

      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.5 });

      if (useOcr && ocrWorker) {
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;

        const { data } = await ocrWorker.recognize(canvas);
        const lines = (data.text || '')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);

        if (lines.length === 0) {
          docChildren.push(
            new Paragraph({
              children: [new TextRun({ text: `[Page ${pageNum}: No recognizable text found]`, italics: true })],
            })
          );
        } else {
          lines.forEach((line) => {
            previewBlocks.push({ page: pageNum, type: 'text', content: line });
            docChildren.push(
              new Paragraph({
                spacing: { after: 120 },
                children: [new TextRun({ text: line, size: 22 })],
              })
            );
          });
        }
      } else {
        const textContent = await page.getTextContent();
        const structuredRows = structurePageTextItems(textContent.items, viewport.width / 1.5);

        let pendingTableRows = [];
        const flushTable = () => {
          if (pendingTableRows.length === 0) return;
          const colCount = Math.max(...pendingTableRows.map((r) => r.cells.length));
          const table = new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: pendingTableRows.map(
              (r) =>
                new TableRow({
                  children: Array.from({ length: colCount }).map(
                    (_, cIdx) =>
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [new TextRun({ text: r.cells[cIdx] || '', size: 20 })],
                          }),
                        ],
                      })
                  ),
                })
            ),
          });
          docChildren.push(table);
          docChildren.push(new Paragraph({ text: '' }));
          pendingTableRows = [];
        };

        for (const row of structuredRows) {
          if (row.isTableRow) {
            pendingTableRows.push(row);
            previewBlocks.push({ page: pageNum, type: 'table', content: row.cells.join('  |  ') });
          } else {
            flushTable();
            previewBlocks.push({
              page: pageNum,
              type: row.heading ? 'heading' : 'text',
              content: row.text,
            });

            docChildren.push(
              new Paragraph({
                heading: row.heading || undefined,
                alignment: row.alignment,
                spacing: { after: 120 },
                children: row.runs.map(
                  (run) =>
                    new TextRun({
                      text: `${run.str} `,
                      bold: run.bold,
                      italics: run.italic,
                      size: Math.min(48, Math.max(16, run.fontSize * 2)),
                    })
                ),
              })
            );
          }
        }
        flushTable();

        // Embed extracted images if enabled
        if (includeImages) {
          const images = await extractPageImages(page);
          for (const img of images) {
            docChildren.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    data: img.bytes,
                    transformation: { width: img.width, height: img.height },
                  }),
                ],
              })
            );
          }
        }
      }

      if (pageNum < numPages) {
        docChildren.push(new Paragraph({ children: [new PageBreak()] }));
      }
    }

    onProgress?.(95, 'Building editable DOCX package...');
    const doc = new Document({
      sections: [{ children: docChildren }],
    });

    const docxBlob = await Packer.toBlob(doc);
    return { docxBlob, previewBlocks };
  } finally {
    if (ocrWorker) {
      await ocrWorker.terminate();
    }
  }
}