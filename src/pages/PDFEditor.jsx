import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload, Undo2, Redo2, ZoomIn, ZoomOut, Download, Type, Image as ImageIcon,
  Droplets, PanelTop, Trash2, RotateCw, AlignLeft, AlignCenter, AlignRight,
  Bold, Italic, Underline, ChevronLeft, ChevronRight, Layers, Sliders,
  AlertTriangle, Lock, FileText, X, ArrowLeft, MousePointer, Square,
  Save, Search, ListTree, CheckCircle2, Settings, LayoutGrid
} from 'lucide-react';
import {
  loadPdfDocument,
  renderPageToCanvas,
  exportEditedPdf,
} from '../utils/pdfEditorEngine';
import { useNavigate } from 'react-router-dom';

export default function PDFEditor() {
  const navigate = useNavigate();

  // Document & File State
  const [fileName, setFileName] = useState('');
  const [originalBuffer, setOriginalBuffer] = useState(null);
  const [pdfDoc, setPdfDoc] = useState(null);
  const [pagesMeta, setPagesMeta] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');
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

  // Active Tool, Tabs & Drawers
  const [activeTool, setActiveTool] = useState('select');
  const [activeTab, setActiveTab] = useState('text'); // 'text' | 'image' | 'watermark' | 'headerFooter' | 'pageSettings'
  const [leftTab, setLeftTab] = useState('pages'); // 'pages' | 'outline' | 'search'
  const [searchQuery, setSearchQuery] = useState('');
  const [showLeftDrawer, setShowLeftDrawer] = useState(false);
  const [showRightDrawer, setShowRightDrawer] = useState(true);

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

  useEffect(() => {
    return () => {
      if (pdfDoc) pdfDoc.destroy?.();
    };
  }, [pdfDoc]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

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

      if (window.innerWidth < 1024) {
        setShowRightDrawer(false);
        if (pagesData[0]?.width) {
          const fitZoom = Math.min(1, (window.innerWidth - 48) / pagesData[0].width);
          setZoom(Math.max(0.45, +fitZoom.toFixed(2)));
        }
      } else {
        setShowRightDrawer(true);
        setZoom(1.0);
      }

      const initialElements = pagesData.flatMap((p) => p.textItems);
      setElements(initialElements);
    } catch (err) {
      if (err?.name === 'PasswordException') {
        setPendingFileBuffer({ buffer, name });
        setPasswordPrompt(true);
      } else {
        setErrorMsg('Unable to open this PDF. It may be corrupted or use an unsupported format.');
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

  useEffect(() => {
    if (!pdfDoc || !mainCanvasRef.current) return;
    renderPageToCanvas(pdfDoc, currentPage, mainCanvasRef.current, zoom);
  }, [pdfDoc, currentPage, zoom]);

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

  const handleAddNewText = () => {
    const newId = `new-text-${Date.now()}`;
    const newBox = {
      id: newId,
      type: 'new-text',
      pageIndex: currentPage - 1,
      text: 'Double-click or edit text here',
      x: 80,
      y: 100,
      width: 240,
      height: 38,
      fontSize: 18,
      fontFamily: 'Helvetica',
      color: '#0f172a',
      bold: false,
      italic: false,
      underline: false,
      align: 'left',
      lineHeight: 1.25,
      textDirection: 'horizontal',
    };
    commitElements([...elements, newBox]);
    setSelectedId(newId);
    setActiveTab('text');
    setActiveTool('select');
    setShowRightDrawer(true);
  };

  const handleAddShape = () => {
    const newId = `shape-${Date.now()}`;
    const newShape = {
      id: newId,
      type: 'new-text',
      pageIndex: currentPage - 1,
      text: '   ',
      x: 100,
      y: 140,
      width: 180,
      height: 60,
      fontSize: 14,
      fontFamily: 'Helvetica',
      color: '#1e293b',
      bgColor: 'rgba(37, 99, 235, 0.12)',
      borderColor: '#2563eb',
      bold: false,
      italic: false,
      underline: false,
      align: 'left',
      lineHeight: 1.2,
    };
    commitElements([...elements, newShape]);
    setSelectedId(newId);
    setActiveTool('select');
    setShowRightDrawer(true);
  };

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
        setActiveTool('select');
        setShowRightDrawer(true);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDeleteSelected = () => {
    if (!selectedElement) return;
    if (selectedElement.type === 'existing-text') {
      updateSelectedElement({ isDeleted: true });
    } else {
      commitElements(elements.filter((el) => el.id !== selectedId));
    }
    setSelectedId(null);
  };

  const handlePointerDown = (e, el) => {
    e.stopPropagation();
    setSelectedId(el.id);
    setActiveTab(el.type === 'image' ? 'image' : 'text');
    setShowRightDrawer(true);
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

  const handleSaveChanges = () => {
    setSelectedId(null);
    showToast('All changes applied to current session.');
  };

  const handleResetDocument = () => {
    setPdfDoc(null);
    setOriginalBuffer(null);
    setElements([]);
    setSelectedId(null);
    setHistory([]);
    setRedoStack([]);
  };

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
      showToast('Edited PDF downloaded!');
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

  const searchResults = searchQuery.trim()
    ? elements.filter(
        (el) =>
          !el.isDeleted &&
          el.text &&
          el.text.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  if (!pdfDoc) {
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4 flex flex-col items-center justify-center">
        <div className="max-w-xl w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 text-center">
          <div className="flex justify-start mb-4">
            <button
              onClick={() => navigate('/')}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg flex items-center gap-1.5 border border-slate-200 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
          </div>

          <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <FileText className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            Advanced PDF Editor
          </h1>
          <p className="text-slate-600 text-sm mb-6">
            Edit text, insert images, add custom watermarks, and configure headers & footers—100% locally in your browser.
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
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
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
                className="w-full py-3.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl shadow-sm transition flex items-center justify-center gap-2"
              >
                <Upload className="w-5 h-5" />
                <span>{loading ? 'Loading Document...' : 'Select PDF to Edit'}</span>
              </button>
              <p className="text-xs text-slate-400 mt-4">
                Your files are processed locally and never uploaded.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col bg-slate-100 select-none overflow-hidden"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* EDITOR SUB-HEADER */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 z-20 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate('/')}
            className="p-2 hover:bg-slate-100 rounded-lg text-slate-700 border border-slate-200 transition shrink-0"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              Advanced PDF Editor
            </h1>
            <p className="text-[11px] text-slate-500 truncate hidden sm:block">
              Edit text, images, add watermarks and more
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleSaveChanges}
            className="hidden sm:flex px-3.5 py-1.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg items-center gap-1.5 transition"
          >
            <Save className="w-3.5 h-3.5 text-blue-600" />
            <span>Save Changes</span>
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="px-3.5 sm:px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg shadow-sm flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting...' : 'Download PDF'}</span>
          </button>
        </div>
      </header>

      {/* ACTION TOOLBAR */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 overflow-x-auto text-xs z-10 shrink-0 flex-wrap">
        <div className="flex items-center gap-1 shrink-0 flex-wrap">
          <button
            onClick={() => setShowLeftDrawer(!showLeftDrawer)}
            className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-700 border border-slate-200 mr-1"
            title="Pages & Outline"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setActiveTool('select')}
            className={`px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
              activeTool === 'select'
                ? 'bg-blue-50 text-blue-600'
                : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5" />
            <span>Select</span>
          </button>

          <button
            onClick={handleAddNewText}
            className="px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center gap-1.5 transition"
          >
            <Type className="w-3.5 h-3.5" />
            <span>Text</span>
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
            className="px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 font-medium flex items-center gap-1.5 transition"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Image</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('watermark');
              setShowRightDrawer(true);
            }}
            className={`px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
              activeTab === 'watermark'
                ? 'bg-blue-50 text-blue-600'
                : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <Droplets className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Watermark</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('headerFooter');
              setShowRightDrawer(true);
            }}
            className={`px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
              activeTab === 'headerFooter'
                ? 'bg-blue-50 text-blue-600'
                : 'hover:bg-slate-100 text-slate-700'
            }`}
          >
            <PanelTop className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Header & Footer</span>
          </button>

          <button
            onClick={handleAddShape}
            className="px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 font-medium hidden sm:flex items-center gap-1.5 transition"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Shapes</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleUndo}
            disabled={history.length === 0}
            className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 text-slate-700 flex items-center gap-1"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 text-slate-700 flex items-center gap-1"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-200 mx-0.5" />

          <div className="flex items-center gap-1 bg-slate-100 rounded-lg px-1.5 py-1">
            <button
              onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))}
              className="p-0.5 hover:bg-white rounded text-slate-700"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-semibold w-9 text-center text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}
              className="p-0.5 hover:bg-white rounded text-slate-700"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => setShowRightDrawer(!showRightDrawer)}
            className={`p-2 rounded-lg border transition ${
              showRightDrawer
                ? 'bg-blue-50 border-blue-200 text-blue-600'
                : 'hover:bg-slate-100 border-slate-200 text-slate-700'
            }`}
            title="Toggle Properties Inspector"
          >
            <Sliders className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {currentPageMeta?.isScanned && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1 text-[11px] text-amber-800 flex items-center justify-center gap-2 shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Scanned page detected. Add new text boxes, images, watermarks, or headers/footers freely.</span>
        </div>
      )}

      {/* MAIN 3-PANE WORKSPACE */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* LEFT SIDEBAR */}
        <aside
          className={`${
            showLeftDrawer ? 'fixed inset-y-0 left-0 z-40 w-64 shadow-2xl flex flex-col' : 'hidden'
          } lg:relative lg:flex lg:w-56 bg-white border-r border-slate-200 flex-col p-3 shrink-0`}
        >
          <div className="flex items-center justify-between gap-1 mb-3">
            <div className="flex-1 grid grid-cols-3 bg-slate-100 p-1 rounded-lg text-[11px] font-medium text-slate-600">
              <button
                onClick={() => setLeftTab('pages')}
                className={`py-1 rounded-md transition ${
                  leftTab === 'pages' ? 'bg-white text-blue-600 shadow-sm' : 'hover:text-slate-900'
                }`}
              >
                Pages
              </button>
              <button
                onClick={() => setLeftTab('outline')}
                className={`py-1 rounded-md transition ${
                  leftTab === 'outline' ? 'bg-white text-blue-600 shadow-sm' : 'hover:text-slate-900'
                }`}
              >
                Outline
              </button>
              <button
                onClick={() => setLeftTab('search')}
                className={`py-1 rounded-md transition ${
                  leftTab === 'search' ? 'bg-white text-blue-600 shadow-sm' : 'hover:text-slate-900'
                }`}
              >
                Search
              </button>
            </div>
            <button
              onClick={() => setShowLeftDrawer(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-1">
            {leftTab === 'pages' && (
              <div className="space-y-2.5">
                {pagesMeta.map((p) => (
                  <button
                    key={p.pageNumber}
                    onClick={() => {
                      setCurrentPage(p.pageNumber);
                      setShowLeftDrawer(false);
                    }}
                    className={`w-full p-2 rounded-xl border-2 text-center transition flex flex-col items-center ${
                      currentPage === p.pageNumber
                        ? 'border-blue-600 bg-blue-50/30 text-blue-900'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="w-full h-24 bg-white rounded-lg border border-slate-200 mb-1.5 flex flex-col items-center justify-center text-slate-400 shadow-2xs">
                      <FileText className="w-5 h-5 mb-1 text-slate-300" />
                      <span className="text-[10px]">
                        {Math.round(p.width)} × {Math.round(p.height)}
                      </span>
                    </div>
                    <span className="text-xs font-semibold">{p.pageNumber}</span>
                  </button>
                ))}
              </div>
            )}

            {leftTab === 'outline' && (
              <div className="text-xs text-slate-500 text-center py-8 px-2 space-y-2">
                <ListTree className="w-6 h-6 mx-auto text-slate-300" />
                <p>Document contains {pagesMeta.length} page(s).</p>
              </div>
            )}

            {leftTab === 'search' && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Find text in PDF..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                {searchQuery && (
                  <div className="space-y-1.5">
                    {searchResults.length === 0 ? (
                      <p className="text-[11px] text-slate-400 text-center py-4">No matches found.</p>
                    ) : (
                      searchResults.map((match) => (
                        <button
                          key={match.id}
                          onClick={() => {
                            setCurrentPage(match.pageIndex + 1);
                            setSelectedId(match.id);
                            setShowLeftDrawer(false);
                          }}
                          className="w-full text-left p-2 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 text-[11px]"
                        >
                          <span className="font-semibold text-blue-600 block">Page {match.pageIndex + 1}</span>
                          <span className="text-slate-700 line-clamp-2">{match.text}</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER CANVAS */}
        <main
          className="flex-1 overflow-auto p-4 sm:p-8 flex flex-col items-center bg-slate-100 relative min-w-0"
          onClick={() => setSelectedId(null)}
        >
          {selectedElement &&
            (selectedElement.type === 'existing-text' ||
              selectedElement.type === 'new-text') && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="sticky top-0 z-30 mb-4 bg-white border border-slate-200 shadow-lg rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 flex-wrap max-w-full"
              >
                <select
                  value={selectedElement.fontFamily}
                  onChange={(e) => updateSelectedElement({ fontFamily: e.target.value })}
                  className="text-xs border border-slate-200 rounded-lg px-2 py-1 text-slate-700 bg-slate-50"
                >
                  <option value="Helvetica">Inter</option>
                  <option value="Times-Roman">Serif</option>
                  <option value="Courier">Mono</option>
                </select>

                <input
                  type="number"
                  min={6}
                  max={96}
                  value={selectedElement.fontSize}
                  onChange={(e) =>
                    updateSelectedElement({ fontSize: Number(e.target.value) || 12 })
                  }
                  className="w-12 text-xs border border-slate-200 rounded-lg px-1.5 py-1 text-center text-slate-700"
                />

                <div className="h-4 w-px bg-slate-200 mx-0.5" />

                <button
                  onClick={() => updateSelectedElement({ bold: !selectedElement.bold })}
                  className={`p-1.5 rounded-lg ${
                    selectedElement.bold ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => updateSelectedElement({ italic: !selectedElement.italic })}
                  className={`p-1.5 rounded-lg ${
                    selectedElement.italic ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => updateSelectedElement({ underline: !selectedElement.underline })}
                  className={`p-1.5 rounded-lg ${
                    selectedElement.underline ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Underline className="w-3.5 h-3.5" />
                </button>

                <input
                  type="color"
                  value={selectedElement.color || '#000000'}
                  onChange={(e) => updateSelectedElement({ color: e.target.value })}
                  className="w-6 h-6 rounded-full border border-slate-300 cursor-pointer p-0"
                />

                <div className="h-4 w-px bg-slate-200 mx-0.5 hidden sm:block" />

                <div className="hidden sm:flex items-center gap-0.5">
                  {['left', 'center', 'right'].map((align) => {
                    const AlignIcon =
                      align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
                    return (
                      <button
                        key={align}
                        onClick={() => updateSelectedElement({ align })}
                        className={`p-1.5 rounded-lg ${
                          selectedElement.align === align ? 'bg-blue-100 text-blue-700' : 'hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <AlignIcon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={handleDeleteSelected}
                  className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 ml-1"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

          <div
            className="relative bg-white shadow-xl border border-slate-200 shrink-0"
            style={{
              width: currentPageMeta ? currentPageMeta.width * zoom : 'auto',
              height: currentPageMeta ? currentPageMeta.height * zoom : 'auto',
            }}
          >
            <canvas ref={mainCanvasRef} className="block" />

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
                        ? 'ring-2 ring-blue-600 border border-dashed border-blue-400 bg-blue-50/15 z-10'
                        : 'hover:ring-1 hover:ring-blue-400'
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
                            el.bgColor ||
                            (el.type === 'existing-text' && el.isModified ? '#ffffff' : 'transparent'),
                          border: el.borderColor ? `1px solid ${el.borderColor}` : 'none',
                          fontWeight: el.bold ? 'bold' : 'normal',
                          fontStyle: el.italic ? 'italic' : 'normal',
                          textDecoration: el.underline ? 'underline' : 'none',
                          textAlign: el.align,
                          lineHeight: el.lineHeight || 1.2,
                          writingMode: el.textDirection === 'vertical' ? 'vertical-rl' : 'horizontal-tb',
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

              {watermark.enabled &&
                (watermark.scope === 'all' || watermark.selectedPages.includes(currentPage)) && (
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
        </main>

        {/* RIGHT SIDEBAR */}
        {showRightDrawer && (
          <aside className="fixed inset-y-0 right-0 z-40 w-80 lg:relative lg:z-auto bg-white border-l border-slate-200 flex flex-col shadow-2xl lg:shadow-none shrink-0">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-white shrink-0">
              <span className="font-bold text-slate-900 text-xs uppercase tracking-wider">Properties</span>
              <button
                onClick={() => setShowRightDrawer(false)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 rounded-lg transition"
                title="Close Panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 border-b border-slate-200 text-xs font-medium shrink-0">
              {[
                { id: 'text', label: 'Text', icon: Type },
                { id: 'image', label: 'Image', icon: ImageIcon },
                { id: 'watermark', label: 'Watermark', icon: Droplets },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-2.5 flex flex-col items-center gap-1 border-b-2 transition ${
                      activeTab === tab.id
                        ? 'border-blue-600 text-blue-600 bg-blue-50/30 font-semibold'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {activeTab === 'text' && (
                <>
                  {selectedElement &&
                  (selectedElement.type === 'existing-text' ||
                    selectedElement.type === 'new-text') ? (
                    <div className="space-y-4">
                      <h4 className="font-bold text-slate-900 text-sm">Text Formatting</h4>

                      <div>
                        <label className="block font-medium text-slate-700 mb-1">Text Content</label>
                        <textarea
                          rows={2}
                          value={selectedElement.text}
                          onChange={(e) => updateSelectedElement({ text: e.target.value })}
                          className="w-full p-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <select
                            value={selectedElement.fontFamily}
                            onChange={(e) => updateSelectedElement({ fontFamily: e.target.value })}
                            className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="Helvetica">Inter</option>
                            <option value="Times-Roman">Times Roman</option>
                            <option value="Courier">Courier Mono</option>
                          </select>
                        </div>
                        <div>
                          <input
                            type="number"
                            min={6}
                            max={96}
                            value={selectedElement.fontSize}
                            onChange={(e) =>
                              updateSelectedElement({ fontSize: Number(e.target.value) || 12 })
                            }
                            className="w-full p-2 border border-slate-300 rounded-lg text-center"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateSelectedElement({ bold: !selectedElement.bold })}
                          className={`flex-1 py-2 border rounded-lg flex justify-center transition ${
                            selectedElement.bold
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Bold className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => updateSelectedElement({ italic: !selectedElement.italic })}
                          className={`flex-1 py-2 border rounded-lg flex justify-center transition ${
                            selectedElement.italic
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Italic className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => updateSelectedElement({ underline: !selectedElement.underline })}
                          className={`flex-1 py-2 border rounded-lg flex justify-center transition ${
                            selectedElement.underline
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Underline className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1.5">
                        {['#0f172a', '#2563eb', '#7c3aed', '#ef4444', '#f59e0b', '#10b981'].map((hex) => (
                          <button
                            key={hex}
                            onClick={() => updateSelectedElement({ color: hex })}
                            style={{ backgroundColor: hex }}
                            className={`w-6 h-6 rounded-full border-2 transition ${
                              selectedElement.color === hex
                                ? 'ring-2 ring-blue-500 ring-offset-1 border-white scale-105'
                                : 'border-white shadow-xs'
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={selectedElement.color || '#000000'}
                          onChange={(e) => updateSelectedElement({ color: e.target.value })}
                          className="w-6 h-6 rounded cursor-pointer border border-slate-200 p-0"
                        />
                      </div>

                      <div className="grid grid-cols-3 border border-slate-200 rounded-lg overflow-hidden">
                        {['left', 'center', 'right'].map((align) => {
                          const AlignIcon =
                            align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
                          return (
                            <button
                              key={align}
                              onClick={() => updateSelectedElement({ align })}
                              className={`py-2 flex justify-center ${
                                selectedElement.align === align
                                  ? 'bg-blue-50 text-blue-600'
                                  : 'text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <AlignIcon className="w-4 h-4" />
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-700">Line Spacing</span>
                        <select
                          value={selectedElement.lineHeight || 1.5}
                          onChange={(e) =>
                            updateSelectedElement({ lineHeight: Number(e.target.value) })
                          }
                          className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                        >
                          <option value={1.0}>1.0</option>
                          <option value={1.25}>1.25</option>
                          <option value={1.5}>1.5</option>
                          <option value={2.0}>2.0</option>
                        </select>
                      </div>

                      <div className="pt-2 border-t border-slate-100 space-y-2.5">
                        <h5 className="font-bold text-slate-900 text-xs">More Options</h5>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Font Style</span>
                          <select
                            value={
                              selectedElement.bold
                                ? 'bold'
                                : selectedElement.italic
                                ? 'italic'
                                : 'normal'
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              updateSelectedElement({
                                bold: val === 'bold',
                                italic: val === 'italic',
                              });
                            }}
                            className="w-32 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="normal">Normal</option>
                            <option value="bold">Bold</option>
                            <option value="italic">Italic</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Text Direction</span>
                          <select
                            value={selectedElement.textDirection || 'horizontal'}
                            onChange={(e) => updateSelectedElement({ textDirection: e.target.value })}
                            className="w-32 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="horizontal">Horizontal</option>
                            <option value="vertical">Vertical</option>
                          </select>
                        </div>
                      </div>

                      <button
                        onClick={handleDeleteSelected}
                        className="w-full py-2 bg-red-50 hover:bg-red-100 text-red-700 font-medium rounded-lg flex items-center justify-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Element</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-slate-400 space-y-3">
                      <p>Click any text on the PDF page to edit it, or insert a new text block.</p>
                      <button
                        onClick={handleAddNewText}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700"
                      >
                        + Insert New Text
                      </button>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'image' && (
                <>
                  {selectedElement && selectedElement.type === 'image' ? (
                    <div className="space-y-3">
                      <h4 className="font-bold text-slate-900 text-sm">Image Properties</h4>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">Width (px)</label>
                        <input
                          type="number"
                          value={selectedElement.width}
                          onChange={(e) => {
                            const w = Number(e.target.value) || 50;
                            updateSelectedElement({
                              width: w,
                              height: Math.round(w * selectedElement.aspectRatio),
                            });
                          }}
                          className="w-full p-2 border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Rotation ({selectedElement.rotation || 0}°)
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={selectedElement.rotation || 0}
                          onChange={(e) =>
                            updateSelectedElement({ rotation: Number(e.target.value) })
                          }
                          className="w-full"
                        />
                        <button
                          onClick={() =>
                            updateSelectedElement({
                              rotation: ((selectedElement.rotation || 0) + 90) % 360,
                            })
                          }
                          className="mt-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 text-slate-700"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Rotate 90°</span>
                        </button>
                      </div>

                      <button
                        onClick={handleDeleteSelected}
                        className="w-full py-2 bg-red-50 hover:bg-red-100 text-red-700 font-medium rounded-lg flex items-center justify-center gap-1.5 mt-4"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove Image</span>
                      </button>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-slate-400 space-y-3">
                      <p>Insert a PNG or JPG image onto the page.</p>
                      <button
                        onClick={() => imageInsertRef.current?.click()}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700"
                      >
                        + Upload Image
                      </button>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'watermark' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">Enable Watermark</span>
                    <input
                      type="checkbox"
                      checked={watermark.enabled}
                      onChange={(e) => setWatermark({ ...watermark, enabled: e.target.checked })}
                      className="rounded text-blue-600 w-4 h-4"
                    />
                  </div>

                  {watermark.enabled && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => setWatermark({ ...watermark, mode: 'text' })}
                          className={`py-1.5 rounded-lg border font-medium ${
                            watermark.mode === 'text'
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-300 text-slate-700'
                          }`}
                        >
                          Text Stamp
                        </button>
                        <button
                          onClick={() => setWatermark({ ...watermark, mode: 'image' })}
                          className={`py-1.5 rounded-lg border font-medium ${
                            watermark.mode === 'image'
                              ? 'border-blue-600 bg-blue-50 text-blue-700'
                              : 'border-slate-300 text-slate-700'
                          }`}
                        >
                          Image Stamp
                        </button>
                      </div>

                      {watermark.mode === 'text' ? (
                        <div>
                          <label className="block font-medium text-slate-700 mb-1">Watermark Text</label>
                          <input
                            type="text"
                            value={watermark.text}
                            onChange={(e) => setWatermark({ ...watermark, text: e.target.value })}
                            className="w-full p-2 border border-slate-300 rounded-lg"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block font-medium text-slate-700 mb-1">Upload Stamp Image</label>
                          <input
                            ref={wmImageRef}
                            type="file"
                            accept="image/png,image/jpeg"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () =>
                                setWatermark({ ...watermark, imageDataUrl: reader.result });
                              reader.readAsDataURL(file);
                            }}
                            className="w-full text-xs"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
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
                              setWatermark({ ...watermark, opacity: Number(e.target.value) })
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
                              setWatermark({ ...watermark, rotation: Number(e.target.value) })
                            }
                            className="w-full"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'headerFooter' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">Header & Footer</span>
                    <input
                      type="checkbox"
                      checked={headerFooter.enabled}
                      onChange={(e) =>
                        setHeaderFooter({ ...headerFooter, enabled: e.target.checked })
                      }
                      className="rounded text-blue-600 w-4 h-4"
                    />
                  </div>

                  {headerFooter.enabled && (
                    <>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">Header Center Text</label>
                        <input
                          type="text"
                          value={headerFooter.headerCenter}
                          onChange={(e) =>
                            setHeaderFooter({ ...headerFooter, headerCenter: e.target.value })
                          }
                          placeholder="e.g. Confidential Report"
                          className="w-full p-2 border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Footer Center Text (Use {'{page}'} or {'{total}'})
                        </label>
                        <input
                          type="text"
                          value={headerFooter.footerCenter}
                          onChange={(e) =>
                            setHeaderFooter({ ...headerFooter, footerCenter: e.target.value })
                          }
                          placeholder="Page {page} of {total}"
                          className="w-full p-2 border border-slate-300 rounded-lg"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'pageSettings' && currentPageMeta && (
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-900 text-sm">Page Settings</h4>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Current Page:</span>
                      <span className="font-semibold text-slate-800">
                        {currentPage} of {pagesMeta.length}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Dimensions:</span>
                      <span className="font-semibold text-slate-800">
                        {Math.round(currentPageMeta.width)} × {Math.round(currentPageMeta.height)} pt
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Active Zoom:</span>
                      <span className="font-semibold text-slate-800">{Math.round(zoom * 100)}%</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Quick-Switch Accordion Rows */}
            <div className="border-t border-slate-200 divide-y divide-slate-200 text-xs font-medium bg-white shrink-0">
              <button
                onClick={() => {
                  setActiveTab('image');
                  setShowRightDrawer(true);
                  const firstImg = elements.find(
                    (el) => el.pageIndex === currentPage - 1 && el.type === 'image' && !el.isDeleted
                  );
                  if (firstImg && (!selectedElement || selectedElement.type !== 'image')) {
                    setSelectedId(firstImg.id);
                  }
                }}
                className={`w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition ${
                  activeTab === 'image' ? 'text-blue-600 bg-blue-50/30' : 'text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ImageIcon className="w-4 h-4 text-slate-500" />
                  <span>Image Properties</span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => {
                  setActiveTab('headerFooter');
                  setShowRightDrawer(true);
                }}
                className={`w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition ${
                  activeTab === 'headerFooter' ? 'text-blue-600 bg-blue-50/30' : 'text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <PanelTop className="w-4 h-4 text-slate-500" />
                  <span>Header & Footer</span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                onClick={() => {
                  setActiveTab('pageSettings');
                  setShowRightDrawer(true);
                }}
                className={`w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition ${
                  activeTab === 'pageSettings' ? 'text-blue-600 bg-blue-50/30' : 'text-slate-700'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="w-4 h-4 text-slate-500" />
                  <span>Page Settings</span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 text-xs z-20 shrink-0">
        <div className="hidden md:flex items-center gap-2 text-slate-600 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>Your files are processed locally and never uploaded</span>
        </div>

        <div className="flex items-center gap-2 mx-auto md:mx-0">
          <button
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => p - 1)}
            className="p-1.5 hover:bg-slate-100 rounded-lg border border-slate-200 disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="font-semibold text-slate-700 px-2">
            {currentPage} / {pagesMeta.length}
          </span>
          <button
            disabled={currentPage >= pagesMeta.length}
            onClick={() => setCurrentPage((p) => p + 1)}
            className="p-1.5 hover:bg-slate-100 rounded-lg border border-slate-200 disabled:opacity-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setLeftTab('pages');
              setShowLeftDrawer((prev) => !prev);
            }}
            className="p-1.5 hover:bg-slate-100 rounded-lg border border-slate-200 text-slate-600"
            title="Page Grid Overview"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetDocument}
            className="px-3.5 py-1.5 border border-slate-300 hover:bg-slate-50 rounded-lg font-medium text-slate-700 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium shadow-sm transition"
          >
            Apply Changes
          </button>
        </div>
      </footer>
    </div>
  );
}