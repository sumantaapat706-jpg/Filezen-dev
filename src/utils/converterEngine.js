import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export async function runConversion(file, tool, options = {}, onProgress = () => {}) {
  if (!file) throw new Error('Please select a file first.');
  if (tool.engine === 'unsupported') {
    throw new Error(tool.note || 'This format requires an additional package or server engine.');
  }

  onProgress(15);

  if (tool.engine === 'image') {
    return convertImage(file, tool.to, options.quality ?? 0.92, onProgress);
  }
  if (tool.engine === 'image-to-pdf') {
    return convertImageToPdf(file, onProgress);
  }
  if (tool.engine === 'pdf-to-image') {
    return convertPdfToImage(file, tool.to, options.quality ?? 0.92, onProgress);
  }
  if (tool.engine === 'pdf-to-txt') {
    return convertPdfToTxt(file, onProgress);
  }
  if (tool.engine === 'txt-to-pdf') {
    return convertTxtToPdf(file, onProgress);
  }
  if (tool.engine === 'data') {
    return convertData(file, tool.from, tool.to, onProgress);
  }

  throw new Error('Conversion engine not implemented for this format.');
}

function getBaseName(filename) {
  return filename.replace(/\.[^/.]+$/, '');
}

async function convertImage(file, targetExt, quality, onProgress) {
  const mimeMap = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
  };
  const mime = mimeMap[targetExt] || 'image/png';

  const img = new Image();
  const objectUrl = URL.createObjectURL(file);

  try {
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = objectUrl;
    });
    onProgress(50);

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');

    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    onProgress(80);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Image encoding failed.'))),
        mime,
        quality
      );
    });

    onProgress(100);
    return { blob, filename: `${getBaseName(file.name)}.${targetExt}` };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function convertImageToPdf(file, onProgress) {
  const bytes = await file.arrayBuffer();
  onProgress(40);
  const pdfDoc = await PDFDocument.create();
  const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
  const embedded = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);

  const page = pdfDoc.addPage([embedded.width, embedded.height]);
  page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
  onProgress(85);

  const pdfBytes = await pdfDoc.save();
  onProgress(100);
  return {
    blob: new Blob([pdfBytes], { type: 'application/pdf' }),
    filename: `${getBaseName(file.name)}.pdf`,
  };
}

async function convertPdfToImage(file, targetExt, quality, onProgress) {
  const buffer = await file.arrayBuffer();
  const pdfDoc = await pdfjsLib.getDocument({ data: buffer }).promise;
  onProgress(40);

  // Renders first page cleanly as an image
  const page = await pdfDoc.getPage(1);
  const viewport = page.getViewport({ scale: 2.0 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport }).promise;
  onProgress(80);

  const mime = targetExt === 'png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to render PDF page to image.'))),
      mime,
      quality
    );
  });

  onProgress(100);
  return { blob, filename: `${getBaseName(file.name)}-page-1.${targetExt}` };
}

async function convertPdfToTxt(file, onProgress) {
  const buffer = await file.arrayBuffer();
  const pdfDoc = await pdfjsLib.getDocument({ data: buffer }).promise;
  let fullText = '';

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const content = await page.getTextContent();
    fullText += `--- Page ${i} ---\n` + content.items.map((item) => item.str).join(' ') + '\n\n';
    onProgress(15 + Math.round((i / pdfDoc.numPages) * 80));
  }

  onProgress(100);
  return {
    blob: new Blob([fullText.trim()], { type: 'text/plain;charset=utf-8' }),
    filename: `${getBaseName(file.name)}.txt`,
  };
}

async function convertTxtToPdf(file, onProgress) {
  const text = await file.text();
  onProgress(40);
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const safeText = text.replace(/[^\x20-\x7E\n]/g, ' ');

  let page = pdfDoc.addPage([595, 842]);
  let y = 800;
  const lines = safeText.split(/\r?\n/);

  for (const rawLine of lines) {
    const chunks = rawLine.match(/.{1,85}/g) || [''];
    for (const chunk of chunks) {
      if (y < 45) {
        page = pdfDoc.addPage([595, 842]);
        y = 800;
      }
      page.drawText(chunk, { x: 40, y, size: 11, font, color: rgb(0.1, 0.1, 0.1) });
      y -= 16;
    }
  }

  onProgress(85);
  const pdfBytes = await pdfDoc.save();
  onProgress(100);
  return {
    blob: new Blob([pdfBytes], { type: 'application/pdf' }),
    filename: `${getBaseName(file.name)}.pdf`,
  };
}

async function convertData(file, from, to, onProgress) {
  const text = await file.text();
  onProgress(50);

  let output = '';
  let mime = 'text/plain;charset=utf-8';

  if (from === 'json' && to === 'csv') {
    const data = JSON.parse(text);
    const arr = Array.isArray(data) ? data : [data];
    if (arr.length === 0) throw new Error('JSON array is empty.');
    const headers = Object.keys(arr[0]);
    const rows = arr.map((row) =>
      headers.map((h) => JSON.stringify(row[h] ?? '')).join(',')
    );
    output = [headers.join(','), ...rows].join('\n');
    mime = 'text/csv;charset=utf-8';
  } else if (from === 'csv' && to === 'json') {
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) throw new Error('CSV needs a header row and at least one data row.');
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    const result = lines.slice(1).map((line) => {
      const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
      return headers.reduce((obj, h, idx) => ({ ...obj, [h]: vals[idx] ?? '' }), {});
    });
    output = JSON.stringify(result, null, 2);
    mime = 'application/json;charset=utf-8';
  } else if (from === 'json' && to === 'xml') {
    const data = JSON.parse(text);
    const toXml = (obj, node = 'item') => {
      if (Array.isArray(obj)) return obj.map((v) => toXml(v, 'item')).join('');
      if (obj && typeof obj === 'object') {
        const inner = Object.entries(obj)
          .map(([k, v]) => toXml(v, k))
          .join('');
        return `<${node}>${inner}</${node}>`;
      }
      return `<${node}>${String(obj ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</${node}>`;
    };
    output = `<?xml version="1.0" encoding="UTF-8"?>\n<root>${toXml(data, 'data')}</root>`;
    mime = 'application/xml;charset=utf-8';
  } else if (from === 'xml' && (to === 'json' || to === 'csv')) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(text, 'application/xml');
    if (xmlDoc.querySelector('parsererror')) throw new Error('Invalid XML syntax.');
    const children = Array.from(xmlDoc.documentElement.children);
    const rows = children.map((el) => {
      const obj = {};
      Array.from(el.children).forEach((c) => {
        obj[c.tagName] = c.textContent;
      });
      return Object.keys(obj).length ? obj : { [el.tagName]: el.textContent };
    });
    if (to === 'json') {
      output = JSON.stringify(rows, null, 2);
      mime = 'application/json;charset=utf-8';
    } else {
      const headers = Array.from(new Set(rows.flatMap(Object.keys)));
      const csvRows = rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','));
      output = [headers.join(','), ...csvRows].join('\n');
      mime = 'text/csv;charset=utf-8';
    }
  } else {
    throw new Error('Unsupported data conversion pair.');
  }

  onProgress(100);
  return {
    blob: new Blob([output], { type: mime }),
    filename: `${getBaseName(file.name)}.${to}`,
  };
}
