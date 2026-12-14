import React, { useState } from 'react';
import { ModalBackdrop } from './ModalBackdrop';

interface TrackCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PublicMilestone {
  title: string;
  description: string;
  state: 'completed' | 'current' | 'upcoming';
  timestamp: string | null;
}

interface PublicTrackResult {
  case_number: string;
  status: string;
  is_closed: boolean;
  last_updated: string | null;
  milestones: PublicMilestone[];
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

export const TrackCaseModal: React.FC<TrackCaseModalProps> = ({ isOpen, onClose }) => {
  const [caseNumber, setCaseNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PublicTrackResult | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = caseNumber.trim();
    if (!cleaned) return;

    setBusy(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const response = await fetch(
        `${backendUrl}/api/public/track/${encodeURIComponent(cleaned)}`
      );
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setErrorMsg(data?.detail || `Unable to track case (${response.status}).`);
        return;
      }

      setResult(data as PublicTrackResult);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach the tracking server right now.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalBackdrop isOpen={isOpen} onClose={onClose} titleId="track-modal-title">
      <div className="modal-header">
        <div>
          <span className="badge badge-accent">Public Case Tracking</span>
          <h2 id="track-modal-title">Track a Missing Person Case</h2>
        </div>
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close dialog"
        >
          &times;
        </button>
      </div>

      <p className="modal-description">
        Enter a registered Case ID to view its current status and general investigation stage.
        Sensitive photos and investigative notes are kept private.
      </p>

      <form onSubmit={handleSearch} className="modal-form">
        <div className="search-input-group">
          <input
            type="text"
            required
            placeholder="Enter case number (e.g. MP-2026-...)"
            value={caseNumber}
            onChange={(e) => setCaseNumber(e.target.value)}
            className="form-input track-input"
            disabled={busy}
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Checking...' : 'Track Case'}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="security-notice" role="alert" style={{ marginTop: '1.25rem', marginBottom: 0 }}>
          {errorMsg}
        </div>
      )}

      {result && (
        <div className="timeline-preview">
          <div className="timeline-header">
            <div>
              <span className="timeline-case-id">{result.case_number}</span>
              <span className="status-pill status-investigating">{result.status}</span>
            </div>
            {result.last_updated && (
              <span className="timeline-updated">
                Updated: {new Date(result.last_updated).toLocaleDateString()}
              </span>
            )}
          </div>

          <div className="timeline-milestones">
            {result.milestones.map((m, idx) => (
              <div key={idx} className={`milestone ${m.state}`}>
                <div className="milestone-indicator">
                  {m.state === 'completed' ? '✓' : m.state === 'current' ? '●' : '○'}
                </div>
                <div className="milestone-content">
                  <h4>{m.title}</h4>
                  <p>{m.description}</p>
                  {m.timestamp && (
                    <time>{new Date(m.timestamp).toLocaleString()}</time>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </ModalBackdrop>
  );
};