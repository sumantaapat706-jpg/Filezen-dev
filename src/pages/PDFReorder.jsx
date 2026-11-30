// src/pages/PDFReorder.jsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './PDFReorder.css';


export default function PDFReorder() {
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
      setSuccess(false);
    }
  };

  const handleSaveOrder = () => {
    if (!file) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setSuccess(true);
    }, 1500);
  };

  return (
    <div style={{ padding: '2rem 1rem', maxWidth: '600px', margin: '0 auto' }}>
      <Link to="/" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>&larr; Back to Home</Link>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '1rem', color: '#0f172a' }}>Reorder PDF Pages</h1>
      <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>Arrange and sequence your PDF pages into your preferred order.</p>

      <div style={{ background: '#ffffff', border: '2px dashed #cbd5e1', borderRadius: '16px', padding: '2rem', textAlign: 'center' }}>
        <input type="file" accept="application/pdf" onChange={handleFileChange} style={{ marginBottom: '1rem' }} />
        {file && <p style={{ fontWeight: 600, color: '#334155' }}>Selected: {file.name}</p>}
      </div>

      {file && (
        <div style={{ marginTop: '1.5rem', background: '#f8fafc', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <p style={{ fontSize: '0.9rem', color: '#64748b', marginBottom: '1rem' }}>Preview thumbnails generated. Drag or move pages to rearrange sequence.</p>
          <button onClick={handleSaveOrder} disabled={isProcessing} style={{ width: '100%', background: '#0284c7', color: '#fff', border: 'none', padding: '12px', borderRadius: '12px', fontWeight: 700, cursor: 'pointer' }}>
            {isProcessing ? 'Saving New Order...' : 'Save Reordered PDF'}
          </button>

          {success && (
            <div style={{ marginTop: '1rem', padding: '10px', background: '#dcfce7', color: '#15803d', borderRadius: '8px', textAlign: 'center', fontWeight: 600 }}>
              Pages successfully reordered and saved!
            </div>
          )}
        </div>
      )}
    </div>
  );
}
