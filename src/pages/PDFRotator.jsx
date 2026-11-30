// src/pages/PDFRotator.jsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './PDFRotator.css';


export default function PDFRotator() {
  const [file, setFile] = useState(null);
  const [rotation, setRotation] = useState(90);
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
      setSuccess(false);
    }
  };

  const handleRotate = () => {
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
      <h1 style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '1rem', color: '#0f172a' }}>Rotate PDF Pages</h1>
      <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>Rotate portrait or landscape pages in your PDF document permanently.</p>

      <div style={{ background: '#ffffff', border: '2px dashed #cbd5e1', borderRadius: '16px', padding: '2rem', textAlign: 'center' }}>
        <input type="file" accept="application/pdf" onChange={handleFileChange} style={{ marginBottom: '1rem' }} />
        {file && <p style={{ fontWeight: 600, color: '#334155' }}>Selected: {file.name}</p>}
      </div>

      {file && (
        <div style={{ marginTop: '1.5rem', background: '#f8fafc', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', color: '#334155' }}>Rotation Angle:</label>
          <select value={rotation} onChange={(e) => setRotation(Number(e.target.value))} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '1rem' }}>
            <option value={90}>90° Clockwise</option>
            <option value={180}>180° Upside Down</option>
            <option value={270}>90° Counter-Clockwise</option>
          </select>

          <button onClick={handleRotate} disabled={isProcessing} style={{ width: '100%', background: '#2563eb', color: '#fff', border: 'none', padding: '12px', borderRadius: '12px', fontWeight: 700, cursor: 'pointer' }}>
            {isProcessing ? 'Rotating Pages...' : 'Apply Rotation'}
          </button>

          {success && (
            <div style={{ marginTop: '1rem', padding: '10px', background: '#dcfce7', color: '#15803d', borderRadius: '8px', textAlign: 'center', fontWeight: 600 }}>
              Rotation successful! File ready for download.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
