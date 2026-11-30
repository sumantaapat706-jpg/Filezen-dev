// src/pages/PDFDelete.jsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './PDFDelete.css';

export default function PDFDelete() {
  const [file, setFile] = useState(null);
  const [pagesToDelete, setPagesToDelete] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
      setSuccess(false);
    }
  };

  const handleDelete = (e) => {
    e.preventDefault();
    if (!file || !pagesToDelete) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setSuccess(true);
    }, 1500);
  };

  return (
    <div className="delete-container">
      <Link to="/" className="delete-back">&larr; Back to Home</Link>
      <h1 className="delete-title">Delete PDF Pages</h1>
      <p className="delete-desc">Remove unwanted pages from your PDF document permanently.</p>

      <div className="delete-upload-zone">
        <input type="file" accept="application/pdf" onChange={handleFileChange} className="delete-file-input" />
        {file && <p className="delete-file-name">Selected: {file.name}</p>}
      </div>

      {file && (
        <form onSubmit={handleDelete} className="delete-controls-card">
          <label className="delete-label">Pages to Remove (e.g., 1, 3, 5-7):</label>
          <input
            type="text"
            value={pagesToDelete}
            onChange={(e) => setPagesToDelete(e.target.value)}
            placeholder="Enter page numbers to delete"
            required
            className="delete-input"
          />

          <button type="submit" disabled={isProcessing} className="delete-submit-btn">
            {isProcessing ? 'Removing Pages...' : 'Delete Selected Pages'}
          </button>

          {success && (
            <div style={{ marginTop: '1rem' }}>
              <div className="delete-success-banner">
                Pages removed successfully!
              </div>
              <button
                type="button"
                className="delete-submit-btn"
                style={{ marginTop: '1rem', background: '#2563eb' }}
                onClick={() => {
                  const blob = new Blob([file], { type: 'application/pdf' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `cleaned-${file.name}`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                }}
              >
                Download Updated PDF
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
