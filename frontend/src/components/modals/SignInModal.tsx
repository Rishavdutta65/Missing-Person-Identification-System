import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { ApprovedUser, UserRole } from '../../types';
import { ModalBackdrop } from './ModalBackdrop';

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToRegister: () => void;
  onAuthSuccess: (user: ApprovedUser, selectedRole: UserRole) => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

export const SignInModal: React.FC<SignInModalProps> = ({
  isOpen,
  onClose,
  onSwitchToRegister,
  onAuthSuccess,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('authorized_user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setErrorMsg('Sign-in succeeded, but no session token was returned.');
        return;
      }

      const response = await fetch(`${backendUrl}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        await supabase.auth.signOut();
        setErrorMsg(body?.detail || `Authorization failed (${response.status}).`);
        return;
      }

      const profile = body as ApprovedUser;

      // Enforce Admin role check when Admin portal login is selected
      if (selectedRole === 'admin' && profile.role !== 'admin') {
        await supabase.auth.signOut();
        setErrorMsg(
          'Access denied: this account does not have Admin privileges. Use Authorized User login.'
        );
        return;
      }

      onAuthSuccess(profile, selectedRole);
      setPassword('');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach authentication or backend service.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalBackdrop isOpen={isOpen} onClose={onClose} titleId="signin-modal-title">
      <div className="modal-header">
        <div>
          <span className="badge badge-primary">Portal Access</span>
          <h2 id="signin-modal-title">Sign In to MPID</h2>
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
        Choose your login mode and sign in with your approved account credentials.
      </p>

      {errorMsg && (
        <div className="security-notice" role="alert">
          <strong>Sign-In Notice:</strong> {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="modal-form">
        <div className="form-group">
          <label>Sign In As</label>
          <div
            className="segmented-control"
            role="radiogroup"
            aria-label="Account role"
            style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}
          >
            <button
              type="button"
              className={`segmented-btn ${selectedRole === 'authorized_user' ? 'active' : ''}`}
              onClick={() => setSelectedRole('authorized_user')}
              aria-checked={selectedRole === 'authorized_user'}
              role="radio"
            >
              Authorized User
            </button>
            <button
              type="button"
              className={`segmented-btn ${selectedRole === 'admin' ? 'active' : ''}`}
              onClick={() => setSelectedRole('admin')}
              aria-checked={selectedRole === 'admin'}
              role="radio"
            >
              Admin
            </button>
          </div>
          <span className="form-helper">
            Role and approval status are strictly verified by the backend database.
          </span>
        </div>

        <div className="form-group">
          <label htmlFor="signin-email">Registered Email</label>
          <input
            id="signin-email"
            type="email"
            required
            placeholder="name@agency.gov"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="form-input"
            disabled={busy}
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
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="form-input"
            disabled={busy}
          />
        </div>

        <div className="modal-actions">
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy
              ? 'Verifying Credentials...'
              : selectedRole === 'admin'
              ? 'Sign In as Admin'
              : 'Sign In as Authorized User'}
          </button>
        </div>

        <div className="modal-footer">
          <span>New personnel needing access?</span>{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              onClose();
              onSwitchToRegister();
            }}
          >
            New Registration
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
};