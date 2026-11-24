import React, { useState } from 'react';
import { ModalBackdrop } from './ModalBackdrop';

interface TrackCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TrackCaseModal: React.FC<TrackCaseModalProps> = ({ isOpen, onClose }) => {
  const [caseNumber, setCaseNumber] = useState('');
  const [showDemo, setShowDemo] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (caseNumber.trim()) {
      setShowDemo(true);
    }
  };

  const resetToSample = () => {
    setCaseNumber('MP-2026-0814');
    setShowDemo(true);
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
        Families, witnesses, and authorized agencies can view verified timeline milestones and investigation status updates.
      </p>

      <form onSubmit={handleSearch} className="modal-form">
        <div className="search-input-group">
          <input
            type="text"
            required
            placeholder="Enter case number (e.g. MP-2026-0814)"
            value={caseNumber}
            onChange={(e) => setCaseNumber(e.target.value)}
            className="form-input track-input"
          />
          <button type="submit" className="btn btn-primary">
            Track Case
          </button>
        </div>
      </form>

      {!showDemo ? (
        <div className="demo-helper">
          <p>Want to preview how timeline milestones look?</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={resetToSample}>
            Load Sample Case (MP-2026-0814)
          </button>
        </div>
      ) : (
        <div className="timeline-preview">
          <div className="timeline-header">
            <div>
              <span className="timeline-case-id">{caseNumber || 'MP-2026-0814'}</span>
              <span className="status-pill status-investigating">Investigation Active</span>
            </div>
            <span className="timeline-updated">Updated: 2 hours ago</span>
          </div>

          <div className="timeline-milestones">
            <div className="milestone completed">
              <div className="milestone-indicator">✓</div>
              <div className="milestone-content">
                <h4>Case Registered &amp; Verified</h4>
                <p>Initial report logged by Central Precinct. Identifying metadata and photos securely stored.</p>
                <time>Nov 20, 2026 • 10:15 AM</time>
              </div>
            </div>

            <div className="milestone completed">
              <div className="milestone-indicator">✓</div>
              <div className="milestone-content">
                <h4>AI Biometric Extraction</h4>
                <p>High-resolution facial landmarks extracted and encrypted. Vector similarity probe initiated.</p>
                <time>Nov 20, 2026 • 11:40 AM</time>
              </div>
            </div>

            <div className="milestone current">
              <div className="milestone-indicator">●</div>
              <div className="milestone-content">
                <h4>Potential Sighting Under Human Review</h4>
                <div className="alert alert-warning-subtle">
                  <strong>Important:</strong> AI match flagged a potential CCTV candidate (Score: 88.4%). Designated Lead Investigator is conducting mandatory visual and contextual validation.
                </div>
                <time>Nov 22, 2026 • 04:30 PM</time>
              </div>
            </div>

            <div className="milestone upcoming">
              <div className="milestone-indicator">○</div>
              <div className="milestone-content">
                <h4>Field Verification &amp; Safe Resolution</h4>
                <p>Pending field dispatch, identity confirmation, and reunification protocol.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </ModalBackdrop>
  );
};
