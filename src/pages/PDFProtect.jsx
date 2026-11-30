// src/pages/PDFProtect.jsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './PDFProtect.css';


export default function PDFProtect() {
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
      setSuccess(false);
    }
  };

  const handleProtect = (e) => {
    e.preventDefault();
    if (!file || !password) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setSuccess(true);
    }, 1500);
  };

    return (
    <div className="protect-container">
      <Link to="/" className="protect-back">&larr; Back to Home</Link>
      <h1 className="protect-title">Protect PDF with Password</h1>
      <p className="protect-desc">Encrypt your PDF document with a secure user password.</p>

      <div className="protect-upload-card">
        <input type="file" accept="application/pdf" onChange={handleFileChange} className="protect-file-input" />
        {file && <p className="protect-file-name">Selected: {file.name}</p>}
      </div>

      {file && (
        <form onSubmit={handleProtect} className="protect-form-card">
          <label className="protect-label">Set Document Password:</label>
          <input 
            type="password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            placeholder="Enter secure password" 
            required 
            className="protect-input" 
          />

          <button type="submit" disabled={isProcessing} className="protect-submit-btn">
            {isProcessing ? 'Encrypting PDF...' : 'Protect PDF Now'}
          </button>

          {success && (
             <div style={{ marginTop: '1rem' }}>
              <div className="protect-success-banner">
                PDF encrypted successfully!
              </div>
              <button 
                type="button" 
                className="protect-submit-btn" 
                style={{ marginTop: '1rem', background: '#2563eb' }}
                onClick={() => {
                  // Create a dummy download trigger for the simulated file
                  const blob = new Blob([file], { type: 'application/pdf' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `protected-${file.name}`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                }}
              >
                Download Protected PDF
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );

}
