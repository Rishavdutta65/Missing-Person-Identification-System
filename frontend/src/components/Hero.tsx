import React from 'react';
import type { ModalType } from '../types';

interface HeroProps {
  onOpenModal: (type: ModalType) => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenModal }) => {
  return (
    <section className="hero-section">
      <div className="hero-container">
        <div className="hero-pill">
          <span className="pill-dot"></span>
          <span>AI-Assisted Biometrics &bull; Strict Human-in-the-Loop Protocol</span>
        </div>

        <h1 className="hero-title">
          Missing Person <span className="gradient-text">Identification System</span>
        </h1>

        <p className="hero-subtitle">
          An advanced identification platform empowering families, law enforcement, and accredited organizations to safely locate missing persons. Combining deep-learning facial matching with mandatory investigative verification to guarantee accuracy, accountability, and speed.
        </p>

        {/* 3 Prominent User Actions */}
        <div className="hero-actions-container">
          <div className="hero-actions-label">Get Started &amp; Take Action:</div>
          <div className="hero-actions">
            <button
              type="button"
              className="action-card action-primary"
              onClick={() => onOpenModal('signin')}
            >
              <div className="action-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <polyline points="10 17 15 12 10 7" />
                  <line x1="15" y1="12" x2="3" y2="12" />
                </svg>
              </div>
              <div className="action-text">
                <span className="action-title">Sign In</span>
                <span className="action-desc">Access case reports &amp; active leads</span>
              </div>
              <span className="action-arrow">&rarr;</span>
            </button>

            <button
              type="button"
              className="action-card action-secondary"
              onClick={() => onOpenModal('register')}
            >
              <div className="action-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="20" y1="8" x2="20" y2="14" />
                  <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
              </div>
              <div className="action-text">
                <span className="action-title">Register as Authorized User</span>
                <span className="action-desc">For law enforcement, officers &amp; NGOs</span>
              </div>
              <span className="action-arrow">&rarr;</span>
            </button>

            <button
              type="button"
              className="action-card action-accent"
              onClick={() => onOpenModal('track')}
            >
              <div className="action-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  <line x1="11" y1="8" x2="11" y2="14" />
                  <line x1="8" y1="11" x2="14" y2="11" />
                </svg>
              </div>
              <div className="action-text">
                <span className="action-title">Track a Case</span>
                <span className="action-desc">Real-time status via Case Number</span>
              </div>
              <span className="action-arrow">&rarr;</span>
            </button>
          </div>
        </div>

        {/* Quick Highlights */}
        <div className="hero-highlights">
          <div className="highlight-item">
            <span className="highlight-value">100%</span>
            <span className="highlight-label">Human-Verified Matches</span>
          </div>
          <div className="highlight-divider"></div>
          <div className="highlight-item">
            <span className="highlight-value">Privacy-First</span>
            <span className="highlight-label">Isolated Private Storage</span>
          </div>
          <div className="highlight-divider"></div>
          <div className="highlight-item">
            <span className="highlight-value">Multi-Agency</span>
            <span className="highlight-label">Role-Restricted Workspaces</span>
          </div>
        </div>
      </div>
    </section>
  );
};
