import React from 'react';
import type { ModalType } from '../types';

interface FooterProps {
  onOpenModal: (type: ModalType) => void;
}

const CURRENT_YEAR = new Date().getFullYear();

export const Footer: React.FC<FooterProps> = ({ onOpenModal }) => {
  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-top">
          <div className="footer-brand">
            <div className="logo-symbol">MP</div>
            <div>
              <span className="brand-title">Missing Person Identification System</span>
              <p className="footer-desc">
                Prototype research and development platform combining AI face recognition with human oversight.
              </p>
            </div>
          </div>

          <div className="footer-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onOpenModal('track')}
            >
              Track Case
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenModal('register')}
            >
              Register Personnel
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOpenModal('signin')}
            >
              Sign In
            </button>
          </div>
        </div>

        <div className="footer-divider"></div>

        <div className="footer-bottom">
          <div className="footer-disclaimer">
            <strong>Prototype Notice:</strong> This software is in active development. AI detection and matching results are strictly advisory and require official human verification.
          </div>
          <div className="footer-copyright">
            &copy; {CURRENT_YEAR} Missing Person Identification System &bull; Phase 3 Prototype
          </div>
        </div>
      </div>
    </footer>
  );
};
