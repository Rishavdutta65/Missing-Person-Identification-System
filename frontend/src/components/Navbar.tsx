import React from 'react';
import type { ModalType } from '../types';

interface NavbarProps {
  onOpenModal: (type: ModalType) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenModal }) => {
  return (
    <header className="navbar">
      <div className="navbar-container">
        <a href="#" className="brand-logo" aria-label="Missing Person Identification System Home">
          <div className="logo-symbol">MP</div>
          <div className="logo-text">
            <span className="brand-title">MPID System</span>
            <span className="brand-badge">Prototype</span>
          </div>
        </a>

        <nav className="nav-menu" aria-label="Main Navigation">
          <a href="#workflow" className="nav-link">Workflow</a>
          <a href="#human-verification" className="nav-link">Human Oversight</a>
          <a href="#capabilities" className="nav-link">Capabilities</a>
        </nav>

        <div className="nav-actions">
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
    </header>
  );
};
