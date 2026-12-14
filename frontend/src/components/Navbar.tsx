import React from 'react';
import type { ApprovedUser, ModalType } from '../types';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  onOpenModal: (type: ModalType) => void;
  user: ApprovedUser | null;
  showingWorkspace: boolean;
  onToggleWorkspace: () => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenModal,
  user,
  showingWorkspace,
  onToggleWorkspace,
  onSignOut,
}) => {
  return (
    <header className="navbar">
      <div className="navbar-container">
        <a href="#" aria-label="TraceSight Home">
          <BrandLogo />
        </a>

        <div className="nav-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onOpenModal('track')}
          >
            Track Case
          </button>

          {user ? (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onToggleWorkspace}
              >
                {showingWorkspace ? 'View Home' : 'Dashboard'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onSignOut}
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenModal('register')}
              >
                New Registration
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onOpenModal('signin')}
              >
                Sign In
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};