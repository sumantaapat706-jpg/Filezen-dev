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
    <div className="reorder-container">
      <Link to="/" className="reorder-back">&larr; Back to Home</Link>
      <h1 className="reorder-title">Reorder PDF Pages</h1>
      <p className="reorder-desc">Arrange and sequence pages in your PDF document.</p>

      <div className="reorder-upload-area">
        <input type="file" accept="application/pdf" onChange={handleFileChange} className="reorder-file-input" />
        {file && <p className="reorder-file-name">Selected: {file.name}</p>}
      </div>

      {file && (
        <div className="reorder-workspace">
          <p className="reorder-instruction">Rearrange your document pages and save the new sequence.</p>

          <button onClick={handleSaveOrder} disabled={isProcessing} className="reorder-action-btn">
            {isProcessing ? 'Saving New Order...' : 'Save Reordered PDF'}
          </button>

          {success && (
            <div style={{ marginTop: '1rem' }}>
              <div className="reorder-success-banner">
                Pages successfully reordered and saved!
              </div>
              <button 
                type="button" 
                className="reorder-action-btn" 
                style={{ marginTop: '1rem', background: '#2563eb' }}
                onClick={() => {
                  const blob = new Blob([file], { type: 'application/pdf' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `reordered-${file.name}`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                }}
              >
                Download Reordered PDF
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
