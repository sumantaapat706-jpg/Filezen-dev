import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib';

// Configure PDF.js worker using Vite-compatible URL resolution
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

/**
 * Loads a PDF ArrayBuffer into PDF.js and extracts page metadata + text items
 */
export async function loadPdfDocument(arrayBuffer, password = '') {
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer.slice(0),
    password,
  });

  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;
  const pagesData = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale: 1.0 });
    const textContent = await page.getTextContent();

    const extractedText = textContent.items
      .filter((item) => item.str && item.str.trim().length > 0)
      .map((item, idx) => {
        // item.transform: [scaleX, skewY, skewX, scaleY, x, y]
        const fontSize = Math.hypot(item.transform[0], item.transform[1]) || 12;
        const x = item.transform[4];
        // Convert PDF bottom-left Y to top-left Y for DOM positioning
        const y = viewport.height - item.transform[5] - fontSize;

        return {
          id: `orig-${i}-${idx}`,
          type: 'existing-text',
          pageIndex: i - 1,
          originalText: item.str,
          text: item.str,
          x,
          y,
          width: item.width || item.str.length * (fontSize * 0.55),
          height: fontSize * 1.2,
          fontSize: Math.round(fontSize),
          fontFamily: 'Helvetica',
          color: '#000000',
          bold: item.fontName?.toLowerCase().includes('bold') || false,
          italic: item.fontName?.toLowerCase().includes('italic') || false,
          underline: false,
          align: 'left',
          lineHeight: 1.2,
          isModified: false,
          isDeleted: false,
        };
      });

    pagesData.push({
      pageNumber: i,
      width: viewport.width,
      height: viewport.height,
      isScanned: extractedText.length === 0,
      textItems: extractedText,
    });
  }

  return { pdfDoc, numPages, pagesData };
}

/**
 * Renders a specific PDF.js page onto an HTMLCanvasElement
 */
export async function renderPageToCanvas(pdfDoc, pageNumber, canvas, scale = 1.2) {
  const page = await pdfDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const context = canvas.getContext('2d');

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({
    canvasContext: context,
    viewport,
  }).promise;

  return viewport;
}

/**
 * Helper to convert hex color (#RRGGBB) to pdf-lib rgb()
 */
function hexToPdfRgb(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) / 255 || 0;
  const g = parseInt(clean.substring(2, 4), 16) / 255 || 0;
  const b = parseInt(clean.substring(4, 6), 16) / 255 || 0;
  return rgb(r, g, b);
}

/**
 * Maps UI font selection + weight/style to pdf-lib StandardFonts
 */
async function resolvePdfFont(pdfLibDoc, family, bold, italic) {
  if (family === 'Times-Roman') {
    if (bold && italic) return pdfLibDoc.embedFont(StandardFonts.TimesRomanBoldItalic);
    if (bold) return pdfLibDoc.embedFont(StandardFonts.TimesRomanBold);
    if (italic) return pdfLibDoc.embedFont(StandardFonts.TimesRomanItalic);
    return pdfLibDoc.embedFont(StandardFonts.TimesRoman);
  }
  if (family === 'Courier') {
    if (bold && italic) return pdfLibDoc.embedFont(StandardFonts.CourierBoldOblique);
    if (bold) return pdfLibDoc.embedFont(StandardFonts.CourierBold);
    if (italic) return pdfLibDoc.embedFont(StandardFonts.CourierOblique);
    return pdfLibDoc.embedFont(StandardFonts.Courier);
  }
  // Default Helvetica
  if (bold && italic) return pdfLibDoc.embedFont(StandardFonts.HelveticaBoldOblique);
  if (bold) return pdfLibDoc.embedFont(StandardFonts.HelveticaBold);
  if (italic) return pdfLibDoc.embedFont(StandardFonts.HelveticaOblique);
  return pdfLibDoc.embedFont(StandardFonts.Helvetica);
}

/**
 * Exports the edited PDF using pdf-lib while preserving original pages, dimensions, and quality
 */
export async function exportEditedPdf({
  originalBuffer,
  elements,
  watermark,
  headerFooter,
  password = '',
}) {
  const pdfLibDoc = await PDFDocument.load(originalBuffer, {
    ignoreEncryption: Boolean(password),
  });

  const pages = pdfLibDoc.getPages();
  const totalPages = pages.length;

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const page = pages[pageIdx];
    const { width: pageWidth, height: pageHeight } = page.getSize();
    const pageElements = elements.filter((el) => el.pageIndex === pageIdx);

    // 1. Process Text Elements (Modified Existing Text, Deleted Text, and New Text)
    for (const item of pageElements) {
      if (item.type === 'existing-text') {
        if (!item.isModified && !item.isDeleted) continue;

        // Clear original glyph footprint cleanly before writing replacement text
        const pdfY = pageHeight - item.y - item.height;
        page.drawRectangle({
          x: Math.max(0, item.x - 1),
          y: Math.max(0, pdfY),
          width: item.width + 4,
          height: item.height + 2,
          color: rgb(1, 1, 1),
        });

        if (item.isDeleted || !item.text.trim()) continue;
      }

      if (item.type === 'existing-text' || item.type === 'new-text') {
        const font = await resolvePdfFont(
          pdfLibDoc,
          item.fontFamily,
          item.bold,
          item.italic
        );
        const fontColor = hexToPdfRgb(item.color || '#000000');
        const lines = item.text.split('\n');
        const lineHeightPx = item.fontSize * (item.lineHeight || 1.2);

        lines.forEach((line, lineIdx) => {
          const textWidth = font.widthOfTextAtSize(line, item.fontSize);
          let drawX = item.x;

          if (item.align === 'center' && item.width) {
            drawX = item.x + (item.width - textWidth) / 2;
          } else if (item.align === 'right' && item.width) {
            drawX = item.x + (item.width - textWidth);
          }

          const drawY =
            pageHeight - item.y - item.fontSize - lineIdx * lineHeightPx;

          page.drawText(line, {
            x: drawX,
            y: drawY,
            size: item.fontSize,
            font,
            color: fontColor,
          });

          if (item.underline) {
            page.drawLine({
              start: { x: drawX, y: drawY - 2 },
              end: { x: drawX + textWidth, y: drawY - 2 },
              thickness: Math.max(1, item.fontSize * 0.07),
              color: fontColor,
            });
          }
        });
      }

      // 2. Process Inserted Images (PNG / JPG)
      if (item.type === 'image' && item.imageDataUrl) {
        const isPng = item.imageDataUrl.startsWith('data:image/png');
        const embeddedImg = isPng
          ? await pdfLibDoc.embedPng(item.imageDataUrl)
          : await pdfLibDoc.embedJpg(item.imageDataUrl);

        const drawY = pageHeight - item.y - item.height;
        page.drawImage(embeddedImg, {
          x: item.x,
          y: drawY,
          width: item.width,
          height: item.height,
          rotate: degrees(-(item.rotation || 0)),
        });
      }
    }

    // 3. Process Watermarks
    if (watermark?.enabled) {
      const appliesToPage =
        watermark.scope === 'all' ||
        watermark.selectedPages.includes(pageIdx + 1);

      if (appliesToPage) {
        if (watermark.mode === 'text' && watermark.text) {
          const wmFont = await resolvePdfFont(
            pdfLibDoc,
            watermark.fontFamily || 'Helvetica',
            true,
            false
          );
          const wmSize = watermark.fontSize || 48;
          const wmWidth = wmFont.widthOfTextAtSize(watermark.text, wmSize);

          let wmX = (pageWidth - wmWidth) / 2;
          let wmY = pageHeight / 2;

          if (watermark.position === 'top-left') {
            wmX = 40;
            wmY = pageHeight - 80;
          } else if (watermark.position === 'bottom-right') {
            wmX = pageWidth - wmWidth - 40;
            wmY = 60;
          }

          page.drawText(watermark.text, {
            x: wmX,
            y: wmY,
            size: wmSize,
            font: wmFont,
            color: hexToPdfRgb(watermark.color || '#64748b'),
            opacity: watermark.opacity ?? 0.25,
            rotate: degrees(watermark.rotation ?? -35),
          });
        } else if (watermark.mode === 'image' && watermark.imageDataUrl) {
          const isPng = watermark.imageDataUrl.startsWith('data:image/png');
          const wmImg = isPng
            ? await pdfLibDoc.embedPng(watermark.imageDataUrl)
            : await pdfLibDoc.embedJpg(watermark.imageDataUrl);

          const wmW = watermark.imageWidth || 180;
          const wmH = (wmImg.height / wmImg.width) * wmW;

          page.drawImage(wmImg, {
            x: (pageWidth - wmW) / 2,
            y: (pageHeight - wmH) / 2,
            width: wmW,
            height: wmH,
            opacity: watermark.opacity ?? 0.25,
            rotate: degrees(watermark.rotation ?? 0),
          });
        }
      }
    }

    // 4. Process Headers & Footers
    if (headerFooter?.enabled) {
      const appliesToPage =
        headerFooter.scope === 'all' ||
        headerFooter.selectedPages.includes(pageIdx + 1);

      if (appliesToPage) {
        const hfFont = await resolvePdfFont(
          pdfLibDoc,
          headerFooter.fontFamily || 'Helvetica',
          false,
          false
        );
        const hfSize = headerFooter.fontSize || 10;
        const hfColor = hexToPdfRgb(headerFooter.color || '#334155');
        const dateStr = new Date().toLocaleDateString();

        const formatTokens = (raw) =>
          (raw || '')
            .replace(/\{page\}/g, String(pageIdx + 1))
            .replace(/\{total\}/g, String(totalPages))
            .replace(/\{date\}/g, dateStr);

        const drawSlot = (text, align, isHeader) => {
          if (!text) return;
          const w = hfFont.widthOfTextAtSize(text, hfSize);
          let x = 36;
          if (align === 'center') x = (pageWidth - w) / 2;
          if (align === 'right') x = pageWidth - w - 36;
          const y = isHeader ? pageHeight - 28 : 20;

          page.drawText(text, { x, y, size: hfSize, font: hfFont, color: hfColor });
        };

        drawSlot(formatTokens(headerFooter.headerLeft), 'left', true);
        drawSlot(formatTokens(headerFooter.headerCenter), 'center', true);
        drawSlot(formatTokens(headerFooter.headerRight), 'right', true);

        drawSlot(formatTokens(headerFooter.footerLeft), 'left', false);
        drawSlot(formatTokens(headerFooter.footerCenter), 'center', false);
        drawSlot(formatTokens(headerFooter.footerRight), 'right', false);
      }
    }
  }

  return pdfLibDoc.save({ useObjectStreams: true });
}