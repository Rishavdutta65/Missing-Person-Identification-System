import { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { ApprovedUser } from '../types';

interface ProfileSettingsProps {
  user: ApprovedUser;
  onProfileUpdated: (updated: ApprovedUser) => void;
  onBackHome: () => void;
  onSignOut: () => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

export function ProfileSettings({
  user,
  onProfileUpdated,
  onBackHome,
  onSignOut,
}: ProfileSettingsProps) {
  const [fullName, setFullName] = useState(user.full_name || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [designation, setDesignation] = useState(user.designation || '');
  const [organization, setOrganization] = useState(user.organization || '');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  async function handleProfileSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileNotice('');
    setProfileError(false);

    if (!fullName.trim()) {
      setProfileError(true);
      setProfileNotice('Full name is required.');
      return;
    }

    setSavingProfile(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setProfileError(true);
        setProfileNotice('Session expired. Please sign in again.');
        return;
      }

      const response = await fetch(`${backendUrl}/api/profile`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          designation: designation.trim() || null,
          organization: organization.trim() || null,
        }),
      });

      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setProfileError(true);
        setProfileNotice(result?.detail || `Update failed (${response.status}).`);
        return;
      }

      onProfileUpdated(result as ApprovedUser);
      setProfileError(false);
      setProfileNotice('Profile details updated successfully.');
    } catch (err) {
      setProfileError(true);
      setProfileNotice(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordNotice('');
    setPasswordError(false);

    if (newPassword.length < 8) {
      setPasswordError(true);
      setPasswordNotice('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(true);
      setPasswordNotice('Passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        setPasswordError(true);
        setPasswordNotice(error.message);
        return;
      }

      setNewPassword('');
      setConfirmPassword('');
      setPasswordError(false);
      setPasswordNotice('Password updated successfully! Use your new password next time.');
    } catch (err) {
      setPasswordError(true);
      setPasswordNotice(
        err instanceof Error ? err.message : 'Unable to change password.'
      );
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <section className="section investigation-section">
      <div className="investigation-card">
        <div className="investigation-topbar">
          <div>
            <span className="badge badge-primary">
              {user.role === 'admin' ? 'Admin Account' : 'Authorized User Account'}
            </span>
            <h1 className="investigation-title">Profile &amp; Account Security</h1>
            <p className="investigation-subtitle">
              Email: <strong>{user.email || 'Registered Account'}</strong> &bull; Status:{' '}
              <strong>{user.approval_status}</strong>
            </p>
          </div>

          <div className="investigation-topbar-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={onBackHome}>
              Back to Home
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onSignOut}>
              Sign Out
            </button>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit} className="modal-form">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="prof-name">Full Name *</label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="form-input"
                disabled={savingProfile}
              />
            </div>

            <div className="form-group">
              <label htmlFor="prof-phone">Mobile Number</label>
              <input
                id="prof-phone"
                type="tel"
                placeholder="+91 9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="form-input"
                disabled={savingProfile}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="prof-designation">Designation</label>
              <input
                id="prof-designation"
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="form-input"
                disabled={savingProfile}
              />
            </div>

            <div className="form-group">
              <label htmlFor="prof-org">Department / Organization</label>
              <input
                id="prof-org"
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="form-input"
                disabled={savingProfile}
              />
            </div>
          </div>

          <div className="modal-actions">
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving Profile...' : 'Update Profile Details'}
            </button>
          </div>
        </form>

        {profileNotice && (
          <div
            className={profileError ? 'security-notice' : 'prototype-banner'}
            role="status"
            style={{ marginTop: '1rem', marginBottom: 0 }}
          >
            {profileNotice}
          </div>
        )}
      </div>

      {/* Change Password Card */}
      <div className="investigation-card" style={{ marginTop: '1.5rem' }}>
        <h2 className="cases-list-title" style={{ marginBottom: '1rem' }}>
          Change Password
        </h2>

        <form onSubmit={handlePasswordSubmit} className="modal-form">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="new-password">New Password (min 8 chars)</label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="form-input"
                disabled={savingPassword}
              />
            </div>

            <div className="form-group">
              <label htmlFor="confirm-password">Confirm New Password</label>
              <input
                id="confirm-password"
                type="password"
                required
                minLength={8}
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="form-input"
                disabled={savingPassword}
              />
            </div>
          </div>

          <div className="modal-actions">
            <button type="submit" className="btn btn-secondary" disabled={savingPassword}>
              {savingPassword ? 'Updating Password...' : 'Change Password'}
            </button>
          </div>
        </form>

        {passwordNotice && (
          <div
            className={passwordError ? 'security-notice' : 'prototype-banner'}
            role="status"
            style={{ marginTop: '1rem', marginBottom: 0 }}
          >
            {passwordNotice}
          </div>
        )}
      </div>
    </section>
  );
}