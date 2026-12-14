import React from 'react';
import { useScrollReveal } from '../hooks/useScrollReveal';

export const HumanOversightBanner: React.FC = () => {
  const { ref, isVisible } = useScrollReveal<HTMLElement>();

  return (
    <section
      id="human-verification"
      ref={ref}
      className={`section oversight-section reveal ${isVisible ? 'is-visible' : ''}`}
    >
      <div className="oversight-card">
        <div className="oversight-icon-wrapper">
          <div className="oversight-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
        </div>

        <div className="oversight-content">
          <div className="oversight-badge">Core Ethical &amp; Operational Policy</div>
          <h2 className="oversight-title">AI Scores Are Ranking Signals, Never Proof of Identity</h2>
          <p className="oversight-text">
            Lighting, camera angle, aging, and resolution differences mean facial recognition
            scores are never identity probabilities. TraceSight surfaces candidate matches—or
            clearly reports <strong>No Match Found</strong>—exclusively to support human
            investigators.
          </p>

          <div className="oversight-points">
            <div className="oversight-point">
              <div className="point-icon">&bull;</div>
              <div>
                <strong>Side-by-Side Officer Review:</strong> Investigators compare query and
                reference photographs visually and record decision notes before taking action.
              </div>
            </div>
            <div className="oversight-point">
              <div className="point-icon">&bull;</div>
              <div>
                <strong>Admin-Approved Access Only:</strong> New personnel must submit identity
                proof and be approved by a System Administrator before accessing any case data.
              </div>
            </div>
            <div className="oversight-point">
              <div className="point-icon">&bull;</div>
              <div>
                <strong>Protected Archive &amp; Public Privacy:</strong> Deleted cases move to an
                isolated Admin Vault, while public case tracking shows status milestones only.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};