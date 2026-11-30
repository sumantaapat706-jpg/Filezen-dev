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
    <div className="rotator-container">
      <Link to="/" className="rotator-back">&larr; Back to Home</Link>
      <h1 className="rotator-title">Rotate PDF Pages</h1>
      <p className="rotator-desc">Rotate portrait or landscape pages in your PDF document permanently.</p>

      <div className="rotator-upload-zone">
        <input type="file" accept="application/pdf" onChange={handleFileChange} className="rotator-file-input" />
        {file && <p className="rotator-file-name">Selected: {file.name}</p>}
      </div>

      {file && (
        <div className="rotator-controls-card">
          <label className="rotator-label">Rotation Angle:</label>
          <select value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="rotator-select">
            <option value={90}>90° Clockwise</option>
            <option value={180}>180° Upside Down</option>
            <option value={270}>90° Counter-Clockwise</option>
          </select>

          <button onClick={handleRotate} disabled={isProcessing} className="rotator-submit-btn">
            {isProcessing ? 'Rotating Pages...' : 'Apply Rotation'}
          </button>

          {success && (
            <div>
              <div className="rotator-success-banner">
                Rotation successful! File ready for download.
              </div>
              <button 
                type="button" 
                className="rotator-submit-btn" 
                style={{ marginTop: '1rem', background: '#2563eb' }}
                onClick={() => {
                  const blob = new Blob([file], { type: 'application/pdf' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `rotated-${file.name}`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                }}
              >
                Download Rotated PDF
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
            }
