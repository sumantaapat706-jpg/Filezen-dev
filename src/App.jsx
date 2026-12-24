// src/App.jsx
import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Converters from './pages/Converters';
import ConverterCategory from './pages/ConverterCategory';
import ConverterPage from './pages/ConverterPage';
import './App.css';

const PdftoFlashcards = lazy(() => import('./pages/PdftoFlashcards.jsx'));
const WordToPDF = lazy(() => import('./pages/WordToPDF'));
const PDFToWord = lazy(() => import('./pages/PDFToWord'));
const PDFEditor = lazy(() => import('./pages/PDFEditor'));
const PDFDelete = lazy(() => import('./pages/PDFDelete'));
const PDFRotator = lazy(() => import('./pages/PDFRotator'));
const PDFReorder = lazy(() => import('./pages/PDFReorder'));
const PDFProtect = lazy(() => import('./pages/PDFProtect'));
const AdvancedCompression = lazy(() => import('./pages/AdvancedCompression.jsx'));
const BatchProcessing = lazy(() => import('./pages/BatchProcessing'));
const PDFToJPG = lazy(() => import('./pages/PDFToJPG'));
const PageNumbering = lazy(() => import('./pages/PageNumbering'));
const MergePDF = lazy(() => import('./pages/MergePDF'));
const SplitPDF = lazy(() => import('./pages/SplitPDF'));
const DocumentInfo = lazy(() => import('./pages/DocumentInfo'));
const StudyPlanner = lazy(() => import('./pages/StudyPlanner'));
const Scanner = lazy(() => import('./pages/Scanner'));

// Stage 1 Pages
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const ImageToPDF = lazy(() => import('./pages/ImageToPDF'));

// Stage 2 Productivity Pages
const Organizer = lazy(() => import('./pages/Organizer'));

function ToolComingNext({ name }) {
  return (
    <div className="info-container" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
      <h1 className="text-2xl font-bold text-slate-800 mb-2">{name}</h1>
      <p className="text-slate-500 mb-6">This productivity module is ready for integration.</p>
      <Link
        to="/"
        className="inline-block px-5 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors"
      >
        &larr; Back to Dashboard
      </Link>
    </div>
  );
}

const APP_ROUTES = [
  { path: '/', element: <Home /> },
  { path: '/about', element: <About /> },
  { path: '/contact', element: <Contact /> },
  { path: '/converters', element: <Converters /> },
  { path: '/converters/:categoryId', element: <ConverterCategory /> },
  { path: '/converters/:categoryId/:slug', element: <ConverterPage /> },
  { path: '/merge-pdf', element: <MergePDF /> },
  { path: '/split-pdf', element: <SplitPDF /> },
  { path: '/image-to-pdf', element: <ImageToPDF /> },
  { path: '/compress-pdf', element: <AdvancedCompression /> },
  { path: '/pdf-to-jpg', element: <PDFToJPG /> },
  { path: '/organizer', element: <Organizer /> },
  { path: '/scanner', element: <Scanner /> },
  { path: '/recent-files', element: <ToolComingNext name="Recent Files" /> },
  { path: '/favorites', element: <ToolComingNext name="Favorites" /> },
  { path: '/page-numbering', element: <PageNumbering /> },
  { path: '/document-info', element: <DocumentInfo /> },
  { path: '/study-planner', element: <StudyPlanner /> },
  { path: '/pdf-rotator', element: <PDFRotator /> },
  { path: '/pdf-reorder', element: <PDFReorder /> },
  { path: '/pdf-protect', element: <PDFProtect /> },
  { path: '/pdf-delete', element: <PDFDelete /> },
  { path: '/pdf-to-flashcards', element: <PdftoFlashcards /> },
  { path: '/batch-processing', element: <BatchProcessing /> },
  { path: '/pdf-editor', element: <PDFEditor /> },
  { path: '/word-to-pdf', element: <WordToPDF /> },
  { path: '/pdf-to-word', element: <PDFToWord /> },
];

export default function App() {
  return (
    <Router>
      <div className="app-layout">
        <Navbar />
        <main className="main-content">
          <Suspense fallback={<div style={{ padding: '3rem', textAlign: 'center' }}>Loading Filezen...</div>}>
            <Routes>
              {APP_ROUTES.map(({ path, element }) => (
                <Route key={path} path={path} element={element} />
              ))}
            </Routes>
          </Suspense>
        </main>
        <Footer />
        <Analytics />
      </div>
    </Router>
  );
}
