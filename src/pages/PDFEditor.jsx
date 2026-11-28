import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload, Undo2, Redo2, ZoomIn, ZoomOut, Download, Type, Image as ImageIcon,
  Droplets, PanelTop, Trash2, RotateCw, AlignLeft, AlignCenter, AlignRight,
  Bold, Italic, Underline, ChevronLeft, ChevronRight, Layers, Sliders,
  AlertTriangle, Lock, FileText, X
} from 'lucide-react';
import {
  loadPdfDocument,
  renderPageToCanvas,
  exportEditedPdf,
} from '../utils/pdfEditorEngine';

export default function PDFEditor() {
  // Document & File State
  const [fileName, setFileName] = useState('');
  const [originalBuffer, setOriginalBuffer] = useState(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pagesMeta, setPagesMeta] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [passwordPrompt, setPasswordPrompt] = useState(false);
  const [pdfPassword, setPdfPassword] = useState('');
  const [pendingFileBuffer, setPendingFileBuffer] = useState(null);

  // Elements & Undo/Redo History
  const [elements, setElements] = useState([]);
  const [history, setHistory] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  // Dragging State
  const [dragState, setDragState] = useState(null);

  // Right Inspector Tabs & Mobile Drawers
  const [activeTab, setActiveTab] = useState('text'); // 'text' | 'image' | 'watermark' | 'headerFooter'
  const [showLeftDrawer, setShowLeftDrawer] = useState(false);
  const [showRightDrawer, setShowRightDrawer] = useState(false);

  // Watermark Configuration
  const [watermark, setWatermark] = useState({
    enabled: false,
    mode: 'text',
    text: 'CONFIDENTIAL',
    fontFamily: 'Helvetica',
    fontSize: 48,
    color: '#64748b',
    opacity: 0.25,
    rotation: -35,
    position: 'center',
    scope: 'all',
    selectedPages: [1],
    imageDataUrl: null,
    imageWidth: 180,
  });

  // Header & Footer Configuration
  const [headerFooter, setHeaderFooter] = useState({
    enabled: false,
    headerLeft: '',
    headerCenter: '',
    headerRight: '{date}',
    footerLeft: 'Filezen Document',
    footerCenter: 'Page {page} of {total}',
    footerRight: '',
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: '#334155',
    scope: 'all',
    selectedPages: [1],
  });

  const mainCanvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const imageInsertRef = useRef(null);
  const wmImageRef = useRef(null);

  // Cleanup memory on unmount
  useEffect(() => {
    return () => {
      if (pdfDoc) pdfDoc.destroy();
    };
  }, [pdfDoc]);

  // History helper
  const commitElements = useCallback((nextElements) => {
    setElements((prev) => {
      setHistory((h) => [...h.slice(-29), prev]);
      setRedoStack([]);
      return nextElements;
    });
  }, []);

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setRedoStack((r) => [...r, elements]);
    setHistory((h) => h.slice(0, -1));
    setElements(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, elements]);
    setRedoStack((r) => r.slice(0, -1));
    setElements(next);
  };

  // Load PDF File
  const initializePdf = async (buffer, name, password = '') => {
    setLoading(true);
    setErrorMsg('');
    try {
      const { pdfDoc: loadedDoc, pagesData } = await loadPdfDocument(buffer, password);
      setPdfDoc(loadedDoc);
      setPagesMeta(pagesData);
      setOriginalBuffer(buffer);
      setFileName(name);
      setCurrentPage(1);
      setSelectedId(null);
      setHistory([]);
      setRedoStack([]);
      setPasswordPrompt(false);

      // Flatten extracted text items into editable elements
      const initialElements = pagesData.flatMap((p) => p.textItems);
      setElements(initialElements);
    } catch (err) {
      if (err?.name === 'PasswordException') {
        setPendingFileBuffer({ buffer, name });
        setPasswordPrompt(true);
      } else {
        setErrorMsg(
          'Unable to open this PDF. It may be corrupted or use an unsupported format.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setErrorMsg('Please select a valid PDF file.');
      return;
    }
    const buffer = await file.arrayBuffer();
    await initializePdf(buffer, file.name);
  };

  // Render current page canvas whenever page, doc, or zoom changes
  useEffect(() => {
    if (!pdfDoc || !mainCanvasRef.current) return;
    renderPageToCanvas(pdfDoc, currentPage, mainCanvasRef.current, zoom);
  }, [pdfDoc, currentPage, zoom]);

  // Selected Element Reference
  const selectedElement = elements.find((el) => el.id === selectedId) || null;

  const updateSelectedElement = (patch) => {
    if (!selectedId) return;
    const updated = elements.map((el) =>
      el.id === selectedId
        ? {
            ...el,
            ...patch,
            isModified: el.type === 'existing-text' ? true : el.isModified,
          }
        : el
    );
    commitElements(updated);
  };

  // Add New Text Box
  const handleAddNewText = () => {
    const newId = `new-text-${Date.now()}`;
    const newBox = {
      id: newId,
      type: 'new-text',
      pageIndex: currentPage - 1,
      text: 'Double-click or edit text here',
      x: 80,
      y: 100,
      width: 220,
      height: 36,
      fontSize: 16,
      fontFamily: 'Helvetica',
      color: '#0f172a',
      bold: false,
      italic: false,
      underline: false,
      align: 'left',
      lineHeight: 1.25,
    };
    commitElements([...elements, newBox]);
    setSelectedId(newId);
    setActiveTab('text');
  };

  // Insert Image (PNG / JPG / JPEG)
  const handleInsertImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setErrorMsg('Only PNG, JPG, and JPEG images are supported.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 220;
        const aspect = img.height / img.width;
        const newId = `img-${Date.now()}`;
        const newImg = {
          id: newId,
          type: 'image',
          pageIndex: currentPage - 1,
          imageDataUrl: reader.result,
          x: 90,
          y: 120,
          width: maxW,
          height: Math.round(maxW * aspect),
          aspectRatio: aspect,
          rotation: 0,
        };
        commitElements([...elements, newImg]);
        setSelectedId(newId);
        setActiveTab('image');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Delete Selected Element
  const handleDeleteSelected = () => {
    if (!selectedElement) return;
    if (selectedElement.type === 'existing-text') {
      updateSelectedElement({ isDeleted: true });
    } else {
      commitElements(elements.filter((el) => el.id !== selectedId));
    }
    setSelectedId(null);
  };

  // Pointer Dragging for Elements
  const handlePointerDown = (e, el) => {
    e.stopPropagation();
    setSelectedId(el.id);
    setActiveTab(el.type === 'image' ? 'image' : 'text');
    setDragState({
      id: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
    });
  };

  const handlePointerMove = (e) => {
    if (!dragState) return;
    const dx = (e.clientX - dragState.startX) / zoom;
    const dy = (e.clientY - dragState.startY) / zoom;

    setElements((prev) =>
      prev.map((el) =>
        el.id === dragState.id
          ? {
              ...el,
              x: Math.max(0, Math.round(dragState.origX + dx)),
              y: Math.max(0, Math.round(dragState.origY + dy)),
              isModified: el.type === 'existing-text' ? true : el.isModified,
            }
          : el
      )
    );
  };

  const handlePointerUp = () => {
    if (dragState) {
      setHistory((h) => [...h.slice(-29), elements]);
      setDragState(null);
    }
  };

  // Export & Download Edited PDF
  const handleDownloadPdf = async () => {
    if (!originalBuffer) return;
    setExporting(true);
    try {
      const pdfBytes = await exportEditedPdf({
        originalBuffer,
        elements,
        watermark,
        headerFooter,
        password: pdfPassword,
      });

      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const baseName = fileName.replace(/\.pdf$/i, '');
      a.href = url;
      a.download = `${baseName}-edited.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to export edited PDF. Please check your elements and try again.');
    } finally {
      setExporting(false);
    }
  };

  const currentPageMeta = pagesMeta[currentPage - 1];
  const visibleElements = elements.filter(
    (el) => el.pageIndex === currentPage - 1 && !el.isDeleted
  );

  // Upload Empty State
  if (!pdfDoc) {
    return (
      <div className="min-h-[82vh] bg-slate-50 py-12 px-4 flex flex-col items-center justify-center">
        <div className="max-w-xl w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
          <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <FileText className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            Advanced PDF Editor
          </h1>
          <p className="text-slate-600 text-sm mb-6">
            Edit existing PDF text, insert images, add custom watermarks, and
            configure headers & footers—100% locally in your browser.
          </p>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {passwordPrompt ? (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-left space-y-3">
              <div className="flex items-center gap-2 text-slate-800 font-medium text-sm">
                <Lock className="w-4 h-4 text-amber-600" />
                <span>This PDF is password-protected</span>
              </div>
              <input
                type="password"
                placeholder="Enter document password"
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <button
                onClick={() =>
                  initializePdf(
                    pendingFileBuffer.buffer,
                    pendingFileBuffer.name,
                    pdfPassword
                  )
                }
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium"
              >
                Unlock & Open PDF
              </button>
            </div>
          ) : (
            <>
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
                className="w-full py-3.5 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl shadow-sm transition flex items-center justify-center gap-2"
              >
                <Upload className="w-5 h-5" />
                <span>{loading ? 'Loading Document...' : 'Select PDF to Edit'}</span>
              </button>
              <p className="text-xs text-slate-400 mt-4">
                Files stay on your device. Never uploaded to external servers.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col h-[calc(100vh-64px)] bg-slate-100 select-none overflow-hidden"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* TOP TOOLBAR */}
      <header className="bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setShowLeftDrawer(!showLeftDrawer)}
            className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-600"
            title="Pages"
          >
            <Layers className="w-4 h-4" />
          </button>
          <span className="font-semibold text-sm text-slate-800 truncate max-w-[140px] sm:max-w-[220px]">
            {fileName}
          </span>
        </div>

        {/* Center Actions */}
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-40 text-slate-700"
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-40 text-slate-700"
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-5 w-px bg-slate-200 mx-1" />

          <button
            onClick={handleAddNewText}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 text-xs font-medium flex items-center gap-1.5"
          >
            <Type className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add Text</span>
          </button>

          <input
            ref={imageInsertRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg"
            onChange={handleInsertImage}
            className="hidden"
          />
          <button
            onClick={() => imageInsertRef.current?.click()}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 text-xs font-medium flex items-center gap-1.5"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add Image</span>
          </button>

          <div className="h-5 w-px bg-slate-200 mx-1 hidden md:block" />

          {/* Zoom Controls */}
          <div className="hidden md:flex items-center gap-1 bg-slate-100 rounded-lg px-1.5 py-1">
            <button
              onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
              className="p-1 hover:bg-white rounded text-slate-700"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-medium w-11 text-center text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}
              className="p-1 hover:bg-white rounded text-slate-700"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowRightDrawer(!showRightDrawer)}
            className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-700"
            title="Properties"
          >
            <Sliders className="w-4 h-4" />
          </button>

          <button
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-medium rounded-lg shadow-sm flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? 'Exporting...' : 'Download'}</span>
          </button>
        </div>
      </header>

      {/* Scanned PDF Notice Banner */}
      {currentPageMeta?.isScanned && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-xs text-amber-800 flex items-center justify-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            This page appears to be a scanned image without selectable text. You can still add new text boxes, images, watermarks, and headers/footers.
          </span>
        </div>
      )}

      {/* MAIN 3-PANE WORKSPACE */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT SIDEBAR: Page Navigation */}
        <aside
          className={`${
            showLeftDrawer ? 'fixed inset-y-0 left-0 z-30 w-56 shadow-xl' : 'hidden'
          } lg:block lg:w-52 bg-white border-r border-slate-200 overflow-y-auto p-3`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Pages ({pagesMeta.length})
            </span>
            <button
              onClick={() => setShowLeftDrawer(false)}
              className="lg:hidden p-1 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2">
            {pagesMeta.map((p) => (
              <button
                key={p.pageNumber}
                onClick={() => {
                  setCurrentPage(p.pageNumber);
                  setShowLeftDrawer(false);
                }}
                className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between ${
                  currentPage === p.pageNumber
                    ? 'border-indigo-600 bg-indigo-50/60 text-indigo-900'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <span className="text-xs font-medium">Page {p.pageNumber}</span>
                <span className="text-[10px] text-slate-400">
                  {Math.round(p.width)}×{Math.round(p.height)}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* CENTER WORKSPACE: PDF Canvas + Interactive Elements */}
        <main
          className="flex-1 overflow-auto p-4 sm:p-8 flex flex-col items-center bg-slate-100/80"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="relative bg-white shadow-lg border border-slate-200"
            style={{
              width: currentPageMeta ? currentPageMeta.width * zoom : 'auto',
              height: currentPageMeta ? currentPageMeta.height * zoom : 'auto',
            }}
          >
            <canvas ref={mainCanvasRef} className="block" />

            {/* Interactive Overlay Layer */}
            <div className="absolute inset-0 overflow-hidden">
              {visibleElements.map((el) => {
                const isSelected = el.id === selectedId;
                return (
                  <div
                    key={el.id}
                    onPointerDown={(e) => handlePointerDown(e, el)}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      left: el.x * zoom,
                      top: el.y * zoom,
                      width: el.width * zoom,
                      minHeight: el.height * zoom,
                      cursor: 'move',
                    }}
                    className={`group transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-indigo-600 bg-indigo-50/20 z-10'
                        : 'hover:ring-1 hover:ring-indigo-400'
                    }`}
                  >
                    {(el.type === 'existing-text' || el.type === 'new-text') && (
                      <div
                        style={{
                          fontSize: `${el.fontSize * zoom}px`,
                          fontFamily: el.fontFamily,
                          color:
                            el.type === 'existing-text' && !el.isModified
                              ? 'transparent'
                              : el.color,
                          backgroundColor:
                            el.type === 'existing-text' && el.isModified
                              ? '#ffffff'
                              : 'transparent',
                          fontWeight: el.bold ? 'bold' : 'normal',
                          fontStyle: el.italic ? 'italic' : 'normal',
                          textDecoration: el.underline ? 'underline' : 'none',
                          textAlign: el.align,
                          lineHeight: el.lineHeight || 1.2,
                        }}
                        className="w-full h-full whitespace-pre-wrap break-words px-0.5"
                      >
                        {el.text}
                      </div>
                    )}

                    {el.type === 'image' && (
                      <img
                        src={el.imageDataUrl}
                        alt="Inserted"
                        draggable={false}
                        style={{
                          width: '100%',
                          height: '100%',
                          transform: `rotate(${el.rotation || 0}deg)`,
                        }}
                        className="object-contain pointer-events-none"
                      />
                    )}
                  </div>
                );
              })}

              {/* Live Watermark Preview */}
              {watermark.enabled &&
                (watermark.scope === 'all' ||
                  watermark.selectedPages.includes(currentPage)) && (
                  <div
                    className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
                    style={{ opacity: watermark.opacity }}
                  >
                    {watermark.mode === 'text' ? (
                      <span
                        style={{
                          fontSize: `${watermark.fontSize * zoom}px`,
                          color: watermark.color,
                          fontFamily: watermark.fontFamily,
                          transform: `rotate(${watermark.rotation}deg)`,
                        }}
                        className="font-bold whitespace-nowrap"
                      >
                        {watermark.text}
                      </span>
                    ) : (
                      watermark.imageDataUrl && (
                        <img
                          src={watermark.imageDataUrl}
                          alt="Watermark"
                          style={{
                            width: `${watermark.imageWidth * zoom}px`,
                            transform: `rotate(${watermark.rotation}deg)`,
                          }}
                        />
                      )
                    )}
                  </div>
                )}
            </div>
          </div>

          {/* Bottom Floating Page Navigation */}
          <div className="mt-4 bg-white border border-slate-200 shadow-sm rounded-full px-4 py-1.5 flex items-center gap-3 text-xs font-medium text-slate-700">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => p - 1)}
              className="p-1 hover:bg-slate-100 rounded-full disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>
              Page {currentPage} of {pagesMeta.length}
            </span>
            <button
              disabled={currentPage >= pagesMeta.length}
              onClick={() => setCurrentPage((p) => p + 1)}
              className="p-1 hover:bg-slate-100 rounded-full disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </main>

        {/* RIGHT SIDEBAR: Properties Inspector */}
        <aside
          className={`${
            showRightDrawer ? 'fixed inset-y-0 right-0 z-30 w-80 shadow-xl' : 'hidden'
          } lg:flex lg:w-80 bg-white border-l border-slate-200 flex-col`}
        >
          {/* Inspector Tabs */}
          <div className="grid grid-cols-4 border-b border-slate-200 text-xs font-medium">
            {[
              { id: 'text', label: 'Text', icon: Type },
              { id: 'image', label: 'Image', icon: ImageIcon },
              { id: 'watermark', label: 'Mark', icon: Droplets },
              { id: 'headerFooter', label: 'H/F', icon: PanelTop },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2.5 flex flex-col items-center gap-1 border-b-2 transition ${
                    activeTab === tab.id
                      ? 'border-indigo-600 text-indigo-600 bg-indigo-50/40'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {/* TAB 1: TEXT FORMATTING */}
            {activeTab === 'text' && (
              <>
                {selectedElement &&
                (selectedElement.type === 'existing-text' ||
                  selectedElement.type === 'new-text') ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Text Content
                      </label>
                      <textarea
                        rows={3}
                        value={selectedElement.text}
                        onChange={(e) =>
                          updateSelectedElement({ text: e.target.value })
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Font Family
                        </label>
                        <select
                          value={selectedElement.fontFamily}
                          onChange={(e) =>
                            updateSelectedElement({ fontFamily: e.target.value })
                          }
                          className="w-full p-2 border border-slate-300 rounded-lg"
                        >
                          <option value="Helvetica">Helvetica (Sans)</option>
                          <option value="Times-Roman">Times Roman (Serif)</option>
                          <option value="Courier">Courier (Mono)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Size (pt)
                        </label>
                        <input
                          type="number"
                          min={6}
                          max={96}
                          value={selectedElement.fontSize}
                          onChange={(e) =>
                            updateSelectedElement({
                              fontSize: Number(e.target.value) || 12,
                            })
                          }
                          className="w-full p-2 border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    {/* Bold / Italic / Underline / Color */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                        <button
                          onClick={() =>
                            updateSelectedElement({ bold: !selectedElement.bold })
                          }
                          className={`p-2 ${
                            selectedElement.bold
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'text-slate-600'
                          }`}
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            updateSelectedElement({
                              italic: !selectedElement.italic,
                            })
                          }
                          className={`p-2 ${
                            selectedElement.italic
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'text-slate-600'
                          }`}
                        >
                          <Italic className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            updateSelectedElement({
                              underline: !selectedElement.underline,
                            })
                          }
                          className={`p-2 ${
                            selectedElement.underline
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'text-slate-600'
                          }`}
                        >
                          <Underline className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                        {['left', 'center', 'right'].map((align) => {
                          const AlignIcon =
                            align === 'left'
                              ? AlignLeft
                              : align === 'center'
                              ? AlignCenter
                              : AlignRight;
                          return (
                            <button
                              key={align}
                              onClick={() => updateSelectedElement({ align })}
                              className={`p-2 ${
                                selectedElement.align === align
                                  ? 'bg-indigo-100 text-indigo-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              <AlignIcon className="w-3.5 h-3.5" />
                            </button>
                          );
                        })}
                      </div>

                      <input
                        type="color"
                        value={selectedElement.color}
                        onChange={(e) =>
                          updateSelectedElement({ color: e.target.value })
                        }
                        className="w-8 h-8 rounded cursor-pointer border border-slate-200"
                      />
                    </div>

                    {/* Width & Line Spacing */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Box Width (px)
                        </label>
                        <input
                          type="number"
                          min={30}
                          max={800}
                          value={Math.round(selectedElement.width)}
                          onChange={(e) =>
                            updateSelectedElement({
                              width: Number(e.target.value) || 100,
                            })
                          }
                          className="w-full p-2 border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Line Spacing
                        </label>
                        <input
                          type="number"
                          step={0.1}
                          min={0.8}
                          max={3}
                          value={selectedElement.lineHeight || 1.2}
                          onChange={(e) =>
                            updateSelectedElement({
                              lineHeight: Number(e.target.value) || 1.2,
                            })
                          }
                          className="w-full p-2 border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    {/* Live Font Preview Box */}
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-[10px] uppercase text-slate-400 block mb-1">
                        Style Preview
                      </span>
                      <div
                        style={{
                          fontFamily: selectedElement.fontFamily,
                          fontWeight: selectedElement.bold ? 'bold' : 'normal',
                          fontStyle: selectedElement.italic ? 'italic' : 'normal',
                          textDecoration: selectedElement.underline
                            ? 'underline'
                            : 'none',
                          color: selectedElement.color,
                        }}
                        className="truncate text-sm"
                      >
                        {selectedElement.text || 'Sample Text Preview'}
                      </div>
                    </div>

                    <button
                      onClick={handleDeleteSelected}
                      className="w-full py-2 bg-red-50 hover:bg-red-100 text-red-600 font-medium rounded-lg flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Text Block</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-500 space-y-3">
                    <p>
                      Click any existing text on the PDF page to edit it, or add a
                      new text block.
                    </p>
                    <button
                      onClick={handleAddNewText}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium"
                    >
                      + Insert New Text
                    </button>
                  </div>
                )}
              </>
            )}

            {/* TAB 2: IMAGE PROPERTIES */}
            {activeTab === 'image' && (
              <>
                {selectedElement && selectedElement.type === 'image' ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Width (Aspect Ratio Locked)
                      </label>
                      <input
                        type="range"
                        min={40}
                        max={550}
                        value={selectedElement.width}
                        onChange={(e) => {
                          const w = Number(e.target.value);
                          updateSelectedElement({
                            width: w,
                            height: Math.round(w * selectedElement.aspectRatio),
                          });
                        }}
                        className="w-full"
                      />
                      <span className="text-slate-500">
                        {Math.round(selectedElement.width)} ×{' '}
                        {Math.round(selectedElement.height)} px
                      </span>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Rotation ({selectedElement.rotation || 0}°)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={selectedElement.rotation || 0}
                          onChange={(e) =>
                            updateSelectedElement({
                              rotation: Number(e.target.value),
                            })
                          }
                          className="flex-1"
                        />
                        <button
                          onClick={() =>
                            updateSelectedElement({
                              rotation: ((selectedElement.rotation || 0) + 90) % 360,
                            })
                          }
                          className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      onClick={handleDeleteSelected}
                      className="w-full py-2 bg-red-50 hover:bg-red-100 text-red-600 font-medium rounded-lg flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Image</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-500 space-y-3">
                    <p>Insert a PNG or JPG image onto the current page.</p>
                    <button
                      onClick={() => imageInsertRef.current?.click()}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium"
                    >
                      + Upload Image
                    </button>
                  </div>
                )}
              </>
            )}

            {/* TAB 3: WATERMARK SETTINGS */}
            {activeTab === 'watermark' && (
              <div className="space-y-3">
                <label className="flex items-center justify-between font-medium text-slate-800">
                  <span>Enable Watermark</span>
                  <input
                    type="checkbox"
                    checked={watermark.enabled}
                    onChange={(e) =>
                      setWatermark({ ...watermark, enabled: e.target.checked })
                    }
                    className="rounded text-indigo-600"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
                  {['text', 'image'].map((m) => (
                    <button
                      key={m}
                      onClick={() => setWatermark({ ...watermark, mode: m })}
                      className={`py-1.5 rounded-md capitalize font-medium ${
                        watermark.mode === m
                          ? 'bg-white shadow-sm text-indigo-600'
                          : 'text-slate-600'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {watermark.mode === 'text' ? (
                  <>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Watermark Text
                      </label>
                      <input
                        type="text"
                        value={watermark.text}
                        onChange={(e) =>
                          setWatermark({ ...watermark, text: e.target.value })
                        }
                        className="w-full p-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Size
                        </label>
                        <input
                          type="number"
                          value={watermark.fontSize}
                          onChange={(e) =>
                            setWatermark({
                              ...watermark,
                              fontSize: Number(e.target.value) || 36,
                            })
                          }
                          className="w-full p-2 border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Color
                        </label>
                        <input
                          type="color"
                          value={watermark.color}
                          onChange={(e) =>
                            setWatermark({ ...watermark, color: e.target.value })
                          }
                          className="w-full h-9 rounded border border-slate-300"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div>
                    <input
                      ref={wmImageRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const r = new FileReader();
                        r.onload = () =>
                          setWatermark({
                            ...watermark,
                            enabled: true,
                            imageDataUrl: r.result,
                          });
                        r.readAsDataURL(file);
                      }}
                      className="hidden"
                    />
                    <button
                      onClick={() => wmImageRef.current?.click()}
                      className="w-full py-2 border border-dashed border-slate-300 rounded-lg text-slate-600 hover:border-indigo-500"
                    >
                      Choose Watermark Image
                    </button>
                  </div>
                )}

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Opacity ({Math.round(watermark.opacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.05}
                    max={0.9}
                    step={0.05}
                    value={watermark.opacity}
                    onChange={(e) =>
                      setWatermark({
                        ...watermark,
                        opacity: Number(e.target.value),
                      })
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Rotation ({watermark.rotation}°)
                  </label>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    value={watermark.rotation}
                    onChange={(e) =>
                      setWatermark({
                        ...watermark,
                        rotation: Number(e.target.value),
                      })
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Apply To
                  </label>
                  <select
                    value={watermark.scope}
                    onChange={(e) =>
                      setWatermark({ ...watermark, scope: e.target.value })
                    }
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  >
                    <option value="all">All Pages</option>
                    <option value="selected">Current Page Only ({currentPage})</option>
                  </select>
                </div>
              </div>
            )}

            {/* TAB 4: HEADERS & FOOTERS */}
            {activeTab === 'headerFooter' && (
              <div className="space-y-3">
                <label className="flex items-center justify-between font-medium text-slate-800">
                  <span>Enable Headers & Footers</span>
                  <input
                    type="checkbox"
                    checked={headerFooter.enabled}
                    onChange={(e) =>
                      setHeaderFooter({
                        ...headerFooter,
                        enabled: e.target.checked,
                      })
                    }
                    className="rounded text-indigo-600"
                  />
                </label>

                <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded">
                  Tokens: <code>{'{page}'}</code>, <code>{'{total}'}</code>,{' '}
                  <code>{'{date}'}</code>
                </p>

                <div className="space-y-2">
                  <span className="font-semibold text-slate-700 block">Header</span>
                  <input
                    placeholder="Header Left"
                    value={headerFooter.headerLeft}
                    onChange={(e) =>
                      setHeaderFooter({
                        ...headerFooter,
                        headerLeft: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                  <input
                    placeholder="Header Center"
                    value={headerFooter.headerCenter}
                    onChange={(e) =>
                      setHeaderFooter({
                        ...headerFooter,
                        headerCenter: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                  <input
                    placeholder="Header Right"
                    value={headerFooter.headerRight}
                    onChange={(e) =>
                      setHeaderFooter({
                        ...headerFooter,
                        headerRight: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="space-y-2">
                  <span className="font-semibold text-slate-700 block">Footer</span>
                  <input
                    placeholder="Footer Left"
                    value={headerFooter.footerLeft}
                    onChange={(e) =>
                      setHeaderFooter({
                        ...headerFooter,
                        footerLeft: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                  <input
                    placeholder="Footer Center"
                    value={headerFooter.footerCenter}
                    onChange={(e) =>
                      setHeaderFooter({
                        ...headerFooter,
                        footerCenter: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                  <input
                    placeholder="Footer Right"
                    value={headerFooter.footerRight}
                    onChange={(e) =>
                      setHeaderFooter({
                        ...headerFooter,
                        footerRight: e.target.value,
                      })
                    }
                    className="w-full p-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Font Size
                    </label>
                    <input
                      type="number"
                      value={headerFooter.fontSize}
                      onChange={(e) =>
                        setHeaderFooter({
                          ...headerFooter,
                          fontSize: Number(e.target.value) || 10,
                        })
                      }
                      className="w-full p-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Color
                    </label>
                    <input
                      type="color"
                      value={headerFooter.color}
                      onChange={(e) =>
                        setHeaderFooter({
                          ...headerFooter,
                          color: e.target.value,
                        })
                      }
                      className="w-full h-9 rounded border border-slate-300"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}