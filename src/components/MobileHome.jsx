// src/components/MobileHome.jsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getRecentActivity,
  clearActivityHistory,
  logActivity,
} from '../utils/historyDB';
import './MobileHome.css';

const PRIMARY_TOOLS = [
  // Row 1
  { id: 'edit', label: 'Edit PDF', icon: '✏️', bg: '#EFF6FF', color: '#2563EB', path: '/pdf-editor', mode: 'edit' },
  { id: 'text', label: 'Add Text', icon: '🔤', bg: '#F0FDF4', color: '#16A34A', path: '/pdf-editor', mode: 'text' },
  { id: 'image', label: 'Add Image', icon: '🖼️', bg: '#FEF3C7', color: '#D97706', path: '/pdf-editor', mode: 'image' },
  { id: 'annotate', label: 'Annotate', icon: '🖍️', bg: '#FDF2F8', color: '#DB2777', path: '/pdf-editor', mode: 'annotate' },

  // Row 2
  { id: 'merge', label: 'Merge PDFs', icon: '🔗', bg: '#F3E8FF', color: '#7C3AED', path: '/merge-pdf' },
  { id: 'split', label: 'Split PDF', icon: '✂️', bg: '#FFE4E6', color: '#E11D48', path: '/split-pdf' },
  { id: 'reorder', label: 'Reorder Pages', icon: '📑', bg: '#E0F2FE', color: '#0284C7', path: '/pdf-reorder' },
  { id: 'protect', label: 'Protect PDF', icon: '🔒', bg: '#ECFDF5', color: '#059669', path: '/pdf-protect' },

  // Row 3
  { id: 'compress', label: 'Compress PDF', icon: '🗜️', bg: '#FFF7ED', color: '#EA580C', path: '/compress-pdf' },
  { id: 'rotate', label: 'Rotate Pages', icon: '🔄', bg: '#EEF2FF', color: '#4F46E5', path: '/pdf-rotator' },
  { id: 'delete', label: 'Delete Pages', icon: '🗑️', bg: '#FEF2F2', color: '#DC2626', path: '/pdf-delete' },
  { id: 'flashcards', label: 'Study Deck', icon: '✨', bg: '#EEF2FF', color: '#4F46E5', path: '/pdf-to-flashcards' },

  // Row 4
  { id: 'converters', label: 'Converters', icon: '🔄', bg: '#EFF6FF', color: '#2563EB', path: '/converters' },
  { id: 'more', label: 'More Tools', icon: '⊞', bg: '#F1F5F9', color: '#334155', isMore: true },
];

const MORE_TOOLS = [
  { label: 'Image to PDF', desc: 'Convert JPG & PNG photos into a PDF', icon: '🏞️', bg: '#FEF3C7', path: '/image-to-pdf' },
  { label: 'PDF to JPG', desc: 'Extract PDF pages as high-res images', icon: '📸', bg: '#FCE7F3', path: '/pdf-to-jpg' },
  { label: 'PDF Organizer', desc: 'Arrange, extract, and manage pages', icon: '🗂️', bg: '#E0F2FE', path: '/organizer' },
  { label: 'Document Scanner', desc: 'Capture clean scans using your camera', icon: '📷', bg: '#DCFCE7', path: '/scanner' },
  { label: 'PDF Page Numbering', desc: 'Add custom page numbers & headers', icon: '🔢', bg: '#EDE9FE', path: '/page-numbering' },
  { label: 'Document Information', desc: 'Inspect metadata, size & page count', icon: 'ℹ️', bg: '#F1F5F9', path: '/document-info' },
  { label: 'Study Planner & Tasks', desc: 'Track reading goals and study notes', icon: '📚', bg: '#FEF9C3', path: '/study-planner' },
  { label: 'Batch Processing', desc: 'Process multiple PDF files at once', icon: '⚡', bg: '#FFEDD5', path: '/batch-processing' },
  { label: 'Word to PDF', desc: 'Convert DOCX documents to PDF', icon: '📘', bg: '#DBEAFE', path: '/word-to-pdf' },
  { label: 'PDF to Word', desc: 'Turn PDFs into editable Word files', icon: '📝', bg: '#E0E7FF', path: '/pdf-to-word' },
];

function getInitialTipVisibility() {
  try {
    return localStorage.getItem('fz_mobile_tip_dismissed') !== 'true';
  } catch {
    return true;
  }
}

export default function MobileHome() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [showTip, setShowTip] = useState(getInitialTipVisibility);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [recentFiles, setRecentFiles] = useState([]);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [activeTab, setActiveTab] = useState('home');

  useEffect(() => {
    loadRecentFiles();
  }, []);

  async function loadRecentFiles() {
    try {
      const items = await getRecentActivity(6);
      setRecentFiles(Array.isArray(items) ? items : []);
    } catch (err) {
      console.error('Failed to load recent files:', err);
      setRecentFiles([]);
    }
  }

  const handleDismissTip = () => {
    setShowTip(false);
    try {
      localStorage.setItem('fz_mobile_tip_dismissed', 'true');
    } catch {
      // Ignore storage errors in private mode
    }
  };

  const handleOpenPdfClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    } else {
      navigate('/pdf-editor');
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await logActivity('PDF Editor', file.name, `${(file.size / 1024).toFixed(1)} KB`);
    } catch (err) {
      console.error('Failed to log activity:', err);
    }

    e.target.value = '';
    navigate('/pdf-editor', { state: { selectedFile: file } });
  };

  const handleToolClick = (tool) => {
    if (tool.isMore) {
      setIsDrawerOpen(true);
      return;
    }
    if (tool.path) {
      navigate(tool.path, tool.mode ? { state: { initialMode: tool.mode } } : undefined);
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearActivityHistory();
    } catch (err) {
      console.error('Failed to clear history:', err);
    }
    setRecentFiles([]);
    setOpenMenuId(null);
  };

  const formatRelativeTime = (isoString) => {
    if (!isoString) return 'Recently';
    const diffMins = Math.floor((Date.now() - new Date(isoString).getTime()) / 60000);
    if (Number.isNaN(diffMins) || diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    return `${Math.floor(diffHrs / 24)}d ago`;
  };

  const getRouteForTool = (toolName = '') => {
    const lower = toolName.toLowerCase();
    if (lower.includes('merge')) return '/merge-pdf';
    if (lower.includes('split')) return '/split-pdf';
    if (lower.includes('compress')) return '/compress-pdf';
    if (lower.includes('organ')) return '/organizer';
    if (lower.includes('scan')) return '/scanner';
    if (lower.includes('flashcard') || lower.includes('study deck')) return '/pdf-to-flashcards';
    if (lower.includes('word to pdf')) return '/word-to-pdf';
    if (lower.includes('pdf to word')) return '/pdf-to-word';
    if (lower.includes('jpg')) return '/pdf-to-jpg';
    if (lower.includes('image')) return '/image-to-pdf';
    return '/pdf-editor';
  };

  return (
    <div className="fz-mobile-shell" onClick={() => openMenuId && setOpenMenuId(null)}>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

      {/* Top Header */}
      <header className="fz-m-header">
        <div className="fz-m-brand" onClick={() => navigate('/')}>
          <div className="fz-m-logo">F</div>
          <span className="fz-m-brand-name">Filezen</span>
        </div>

        <div className="fz-m-header-actions">
          <span className="fz-m-premium-pill">✦ Premium</span>
          <button
            type="button"
            className="fz-m-profile-btn"
            aria-label="Account and About"
            onClick={() => navigate('/about')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </button>
        </div>
      </header>

      <div className="fz-m-scroll-body">
        {/* Hero Banner */}
        <section className="fz-m-hero">
          <div className="fz-m-hero-badge">⚡ 100% Free</div>
          <h1 className="fz-m-hero-title">Advanced PDF Editor</h1>
          <p className="fz-m-hero-subtitle">
            Edit, Annotate, Organize and More – All in One Place
          </p>
        </section>

        {/* Primary CTA Button */}
        <section className="fz-m-cta-wrap">
          <button type="button" className="fz-m-primary-btn" onClick={handleOpenPdfClick}>
            <span className="fz-m-primary-btn-main">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="15" y2="15" />
              </svg>
              Open PDF
            </span>
            <span className="fz-m-primary-btn-sub">Select a PDF file from your device</span>
          </button>
          <button
            type="button"
            className="fz-m-direct-editor-link"
            onClick={() => navigate('/pdf-editor')}
          >
            Or open blank workspace in PDF Editor &rarr;
          </button>
        </section>

        {/* Pastel Grid */}
        <section className="fz-m-section">
          <div className="fz-m-section-header">
            <h2>What You Can Do?</h2>
            <button
              type="button"
              className="fz-m-see-all-btn"
              onClick={() => setIsDrawerOpen(true)}
            >
              See All &rarr;
            </button>
          </div>

          <div className="fz-m-tools-grid">
            {PRIMARY_TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                className="fz-m-tool-card"
                onClick={() => handleToolClick(tool)}
              >
                <div
                  className="fz-m-tool-icon"
                  style={{ backgroundColor: tool.bg, color: tool.color }}
                >
                  {tool.icon}
                </div>
                <span className="fz-m-tool-label">{tool.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Dismissible Quick Tip Banner */}
        {showTip && (
          <div className="fz-m-tip-banner" role="status">
            <div className="fz-m-tip-content">
              <span className="fz-m-tip-bulb">💡</span>
              <p>Open a PDF and start editing in seconds!</p>
            </div>
            <button
              type="button"
              className="fz-m-tip-close"
              aria-label="Dismiss tip"
              onClick={handleDismissTip}
            >
              ✕
            </button>
          </div>
        )}

        {/* Recent Files List */}
        <section className="fz-m-section" id="fz-mobile-recent">
          <div className="fz-m-section-header">
            <h2>Recent Files</h2>
            {recentFiles.length > 0 && (
              <button
                type="button"
                className="fz-m-clear-btn"
                onClick={handleClearHistory}
              >
                Clear All
              </button>
            )}
          </div>

          {recentFiles.length === 0 ? (
            <div className="fz-m-empty-recent">
              <span className="fz-m-empty-icon">📂</span>
              <p className="fz-m-empty-title">No recent files yet</p>
              <p className="fz-m-empty-sub">Files you edit, merge, or compress will appear here.</p>
            </div>
          ) : (
            <div className="fz-m-recent-list">
              {recentFiles.map((item) => (
                <div
                  key={item.id}
                  className="fz-m-recent-item"
                  onClick={() => navigate(getRouteForTool(item.toolName))}
                >
                  <div className="fz-m-file-badge">PDF</div>
                  <div className="fz-m-file-meta">
                    <div className="fz-m-file-name">{item.fileName || item.name}</div>
                    <div className="fz-m-file-sub">
                      <span>{item.toolName}</span>
                      {item.details ? <span> • {item.details}</span> : null}
                      <span> • {formatRelativeTime(item.lastUsed)}</span>
                    </div>
                  </div>

                  <div
                    className="fz-m-more-wrap"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuId(openMenuId === item.id ? null : item.id);
                    }}
                  >
                    <button
                      type="button"
                      className="fz-m-dots-btn"
                      aria-label="File options"
                    >
                      ⋮
                    </button>

                    {openMenuId === item.id && (
                      <div className="fz-m-dropdown-menu">
                        <button
                          type="button"
                          onClick={() => navigate('/pdf-editor')}
                        >
                          Open in Editor
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/compress-pdf')}
                        >
                          Compress PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/document-info')}
                        >
                          Document Info
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* More Tools Drawer */}
      {isDrawerOpen && (
        <div className="fz-m-drawer-backdrop" onClick={() => setIsDrawerOpen(false)}>
          <div
            className="fz-m-drawer-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="All PDF Tools"
          >
            <div className="fz-m-drawer-handle" />
            <div className="fz-m-drawer-header">
              <h3>All Filezen Tools</h3>
              <button
                type="button"
                className="fz-m-drawer-close"
                onClick={() => setIsDrawerOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="fz-m-drawer-list">
              {MORE_TOOLS.map((tool) => (
                <button
                  key={tool.path}
                  type="button"
                  className="fz-m-drawer-row"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    navigate(tool.path);
                  }}
                >
                  <span
                    className="fz-m-drawer-row-icon"
                    style={{ backgroundColor: tool.bg }}
                  >
                    {tool.icon}
                  </span>
                  <span className="fz-m-drawer-row-text">
                    <strong>{tool.label}</strong>
                    <small>{tool.desc}</small>
                  </span>
                  <span className="fz-m-drawer-chevron">&rsaquo;</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <nav className="fz-m-bottom-nav" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`fz-m-nav-item ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('home');
            setIsDrawerOpen(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <span className="fz-m-nav-icon">🏠</span>
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`fz-m-nav-item ${activeTab === 'files' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('files');
            setIsDrawerOpen(false);
            const el = document.getElementById('fz-mobile-recent');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          <span className="fz-m-nav-icon">📁</span>
          <span>Files</span>
        </button>

        <button
          type="button"
          className={`fz-m-nav-item ${activeTab === 'tools' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('tools');
            setIsDrawerOpen(true);
          }}
        >
          <span className="fz-m-nav-icon">🧰</span>
          <span>Tools</span>
        </button>

        <button
          type="button"
          className={`fz-m-nav-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('settings');
            navigate('/contact');
          }}
        >
          <span className="fz-m-nav-icon">⚙️</span>
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
}
