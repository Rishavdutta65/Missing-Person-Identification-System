import React, { useState } from 'react';
import { ModalBackdrop } from './ModalBackdrop';

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToRegister: () => void;
}

export const SignInModal: React.FC<SignInModalProps> = ({
  isOpen,
  onClose,
  onSwitchToRegister,
}) => {
  const [role, setRole] = useState<'citizen' | 'investigator' | 'admin'>('citizen');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(
      'Prototype Notice: Authentication API is scheduled for the next development phase. Form inputs are in presentation mode.'
    );
  };

  return (
    <ModalBackdrop isOpen={isOpen} onClose={onClose} titleId="signin-modal-title">
      <div className="modal-header">
        <div>
          <span className="badge badge-primary">Portal Access</span>
          <h2 id="signin-modal-title">Sign In to Case Portal</h2>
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
        Access real-time case updates, submit investigative leads, or manage assigned cases.
      </p>

      {notice && <div className="prototype-banner" role="status">{notice}</div>}

      <form onSubmit={handleSubmit} className="modal-form">
        <div className="form-group">
          <label htmlFor="signin-role">Select Access Level</label>
          <div className="segmented-control" role="radiogroup" aria-label="Access role">
            <button
              type="button"
              className={`segmented-btn ${role === 'citizen' ? 'active' : ''}`}
              onClick={() => setRole('citizen')}
              aria-checked={role === 'citizen'}
              role="radio"
            >
              Citizen Reporter
            </button>
            <button
              type="button"
              className={`segmented-btn ${role === 'investigator' ? 'active' : ''}`}
              onClick={() => setRole('investigator')}
              aria-checked={role === 'investigator'}
              role="radio"
            >
              Investigator / Officer
            </button>
            <button
              type="button"
              className={`segmented-btn ${role === 'admin' ? 'active' : ''}`}
              onClick={() => setRole('admin')}
              aria-checked={role === 'admin'}
              role="radio"
            >
              System Admin
            </button>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="signin-email">Official or Registered Email</label>
          <input
            id="signin-email"
            type="email"
            required
            placeholder="officer@police.agency.gov or name@domain.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="form-input"
          />
        </div>

        <div className="form-group">
          <div className="label-row">
            <label htmlFor="signin-password">Password</label>
            <span className="form-helper">Encrypted transmission</span>
          </div>
          <input
            id="signin-password"
            type="password"
            required
            placeholder="Enter your secure password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="form-input"
          />
        </div>

        <div className="modal-actions">
          <button type="submit" className="btn btn-primary btn-block">
            Sign In as {role.charAt(0).toUpperCase() + role.slice(1)}
          </button>
        </div>

        <div className="modal-footer">
          <span>Official law enforcement personnel without an account?</span>{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              onClose();
              onSwitchToRegister();
            }}
          >
            Register as Authorized User
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
};
