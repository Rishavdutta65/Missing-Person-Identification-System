import React from 'react';

export const HumanOversightBanner: React.FC = () => {
  return (
    <section id="human-verification" className="section oversight-section">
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
          <div className="oversight-badge">Critical System Policy</div>
          <h2 className="oversight-title">AI Results are Potential Matches, Never Final Truth</h2>
          <p className="oversight-text">
            Automated facial recognition is probabilistic. Age progression, camera angle, lighting, compression artifacts, and medical factors mean computer vision models produce <strong>candidate hypotheses</strong>, not definite conclusions.
          </p>

          <div className="oversight-points">
            <div className="oversight-point">
              <div className="point-icon">&bull;</div>
              <div>
                <strong>Mandatory Secondary Verification:</strong> Every match scored above threshold triggers an alert to a human officer who manually reviews side-by-side photographic evidence, clothing, and scars.
              </div>
            </div>
            <div className="oversight-point">
              <div className="point-icon">&bull;</div>
              <div>
                <strong>Ethical Safeguards &amp; Privacy:</strong> Raw biometric templates and images are stored exclusively in isolated private storage. No public scanning or unmonitored mass surveillance.
              </div>
            </div>
            <div className="oversight-point">
              <div className="point-icon">&bull;</div>
              <div>
                <strong>Auditable Accountability:</strong> Every review, verification, false-positive dismissal, or field dispatch is recorded with an immutable timestamp and investigator ID in the system audit trail.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
