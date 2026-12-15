import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { AdminUserRecord, ApprovedUser, UserRole } from '../types';

interface AdminPanelProps {
  user: ApprovedUser;
  onBackHome: () => void;
  onSignOut: () => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

const CLEARED_USERS_KEY = 'tracesight_cleared_users';

function readClearedUserIds(): string[] {
  try {
    const raw = localStorage.getItem(CLEARED_USERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AdminPanel({ user, onBackHome, onSignOut }: AdminPanelProps) {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);

  const [clearedUserIds, setClearedUserIds] = useState<string[]>(readClearedUserIds);
  const [showHistoryView, setShowHistoryView] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CLEARED_USERS_KEY, JSON.stringify(clearedUserIds));
    } catch {
      // Ignore storage errors
    }
  }, [clearedUserIds]);

  async function loadRegistrations() {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      const regRes = await fetch(`${backendUrl}/api/admin/registrations`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const regData = await regRes.json().catch(() => null);
      if (regRes.ok && Array.isArray(regData)) {
        setUsers(regData as AdminUserRecord[]);
      }
    } catch {
      // Keep UI usable
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRegistrations();
  }, []);

  function clearUserFromScreen(targetUserId: string) {
    setClearedUserIds((prev) =>
      prev.includes(targetUserId) ? prev : [...prev, targetUserId]
    );
  }

  function clearProcessedFromScreen() {
    const processedIds = users
      .filter((u) => u.approval_status !== 'pending')
      .map((u) => u.user_id);
    setClearedUserIds((prev) => Array.from(new Set([...prev, ...processedIds])));
  }

  function restoreUserToScreen(targetUserId: string) {
    setClearedUserIds((prev) => prev.filter((id) => id !== targetUserId));
  }

  async function handleDecision(
    targetUserId: string,
    approvalStatus: 'pending' | 'approved' | 'rejected',
    role?: UserRole
  ) {
    setBusyId(targetUserId);
    setNotice('');
    setIsError(false);

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setIsError(true);
        setNotice('Session expired. Sign in again.');
        return;
      }

      const response = await fetch(
        `${backendUrl}/api/admin/registrations/${targetUserId}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            approval_status: approvalStatus,
            ...(role ? { role } : {}),
          }),
        }
      );

      const updated = await response.json().catch(() => null);
      if (!response.ok) {
        setIsError(true);
        setNotice(updated?.detail || `Action failed (${response.status}).`);
        return;
      }

      setUsers((prev) =>
        prev.map((u) => (u.user_id === targetUserId ? (updated as AdminUserRecord) : u))
      );
      setIsError(false);
      setNotice(
        `Updated ${updated.full_name} (${updated.email || targetUserId}) to ${updated.approval_status} (${updated.role}).`
      );
    } catch (err) {
      setIsError(true);
      setNotice(err instanceof Error ? err.message : 'Unable to update registration.');
    } finally {
      setBusyId(null);
    }
  }

  async function handlePermanentDeleteUser(targetUserId: string) {
    setBusyId(targetUserId);
    setNotice('');
    setIsError(false);

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      const response = await fetch(
        `${backendUrl}/api/admin/registrations/${targetUserId}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setIsError(true);
        setNotice(result?.detail || `Permanent delete failed (${response.status}).`);
        return;
      }

      setUsers((prev) => prev.filter((u) => u.user_id !== targetUserId));
      setClearedUserIds((prev) => prev.filter((id) => id !== targetUserId));
      setConfirmDeleteId(null);
      setIsError(false);
      setNotice(
        result?.message || 'User registration and stored ID proof permanently deleted.'
      );
    } catch (err) {
      setIsError(true);
      setNotice(err instanceof Error ? err.message : 'Unable to permanently delete user.');
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = users.filter((u) => u.approval_status === 'pending').length;
  const visibleUsers = users.filter((u) => !clearedUserIds.includes(u.user_id));
  const displayList = showHistoryView ? users : visibleUsers;

  return (
    <section className="section investigation-section">
      <div className="investigation-card">
        <div className="investigation-topbar">
          <div>
            <span className="badge badge-warning">System Administrator Control</span>
            <h1 className="investigation-title">
              {showHistoryView
                ? `Registration & User History (${users.length})`
                : 'Approvals & Users'}
            </h1>
            <p className="investigation-subtitle">
              Signed in as Admin: <strong>{user.full_name || user.user_id}</strong> &bull; Pending
              Approvals: <strong>{pendingCount}</strong>
            </p>
          </div>

          <div className="investigation-topbar-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setShowHistoryView((prev) => !prev);
                setConfirmDeleteId(null);
              }}
            >
              {showHistoryView ? 'Back to Approvals Screen' : `History (${users.length})`}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadRegistrations}>
              Refresh
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onBackHome}>
              Back to Home
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onSignOut}>
              Sign Out
            </button>
          </div>
        </div>

        {notice && (
          <div
            className={isError ? 'security-notice' : 'prototype-banner'}
            role="status"
          >
            {notice}
          </div>
        )}

        <div className="cases-list-header">
          <div>
            <h2 className="cases-list-title">
              {showHistoryView
                ? `All User History (${users.length})`
                : `Active Queue & Screen (${visibleUsers.length})`}
            </h2>
            <p className="investigation-subtitle">
              {showHistoryView
                ? 'All registration records remain stored here. Use Delete Permanently to remove a user and their ID proof.'
                : 'Clear processed users to keep this screen clean—they stay safe inside History.'}
            </p>
          </div>

          {!showHistoryView &&
            visibleUsers.some((u) => u.approval_status !== 'pending') && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={clearProcessedFromScreen}
              >
                Clear Processed from Screen
              </button>
            )}
        </div>

        {loading ? (
          <p className="investigation-subtitle">Loading user requests...</p>
        ) : displayList.length === 0 ? (
          <p className="investigation-subtitle">
            {showHistoryView
              ? 'No registration records found.'
              : `Screen is clean! Click History (${users.length}) above to view all approved/rejected users.`}
          </p>
        ) : (
          <div className="cases-grid">
            {displayList.map((u) => {
              const isSelf = u.user_id === user.user_id;
              const isCleared = clearedUserIds.includes(u.user_id);
              const isConfirming = confirmDeleteId === u.user_id;
              const isBusy = busyId === u.user_id;

              return (
                <div key={u.user_id} className="candidate-review-card">
                  <div className="case-item-info">
                    <div className="case-item-badges">
                      <span
                        className={`badge ${
                          u.approval_status === 'approved'
                            ? 'badge-primary'
                            : u.approval_status === 'pending'
                            ? 'badge-warning'
                            : 'badge-secondary'
                        }`}
                      >
                        {u.approval_status}
                      </span>
                      <span className="badge badge-accent">{u.role}</span>
                      {isSelf && <span className="badge badge-secondary">You</span>}
                      {showHistoryView && isCleared && (
                        <span className="badge badge-secondary">Cleared from Screen</span>
                      )}
                    </div>

                    <h3 className="case-item-name">
                      {u.full_name} {u.email ? `(${u.email})` : ''}
                    </h3>

                    <div className="case-item-meta">
                      {u.phone && <span>Mobile: {u.phone}</span>}
                      {u.designation && <span>Designation: {u.designation}</span>}
                      {u.organization && <span>Department: {u.organization}</span>}
                    </div>

                    <div className="form-helper">
                      Registered: {new Date(u.created_at).toLocaleString()}
                    </div>
                  </div>

                  <div className="review-buttons">
                    {u.id_proof_url && (
                      <a
                        href={u.id_proof_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline btn-sm"
                      >
                        View ID Proof
                      </a>
                    )}

                    {u.approval_status !== 'approved' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={isBusy}
                        onClick={() => handleDecision(u.user_id, 'approved')}
                      >
                        Approve User
                      </button>
                    )}

                    {!isSelf && u.approval_status !== 'rejected' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isBusy}
                        onClick={() => handleDecision(u.user_id, 'rejected')}
                      >
                        Reject
                      </button>
                    )}

                    {!isSelf && u.approval_status === 'approved' && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={isBusy}
                        onClick={() =>
                          handleDecision(
                            u.user_id,
                            'approved',
                            u.role === 'admin' ? 'authorized_user' : 'admin'
                          )
                        }
                      >
                        {u.role === 'admin' ? 'Set as Authorized User' : 'Promote to Admin'}
                      </button>
                    )}

                    {!showHistoryView && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => clearUserFromScreen(u.user_id)}
                      >
                        Clear
                      </button>
                    )}

                    {showHistoryView && isCleared && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => restoreUserToScreen(u.user_id)}
                      >
                        Show on Main Screen
                      </button>
                    )}

                    {showHistoryView && !isSelf && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isBusy}
                        onClick={() =>
                          setConfirmDeleteId(isConfirming ? null : u.user_id)
                        }
                      >
                        {isConfirming ? 'Cancel Delete' : 'Delete Permanently'}
                      </button>
                    )}
                  </div>

                  {showHistoryView && isConfirming && (
                    <div className="review-controls">
                      <div className="security-notice" style={{ marginBottom: 0 }}>
                        <strong>Permanent Delete Warning:</strong> This will permanently erase{' '}
                        <strong>{u.full_name}</strong>, their login account, and their ID proof
                        from Supabase Storage. This cannot be undone!
                      </div>

                      <div className="review-buttons">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ background: '#dc2626', borderColor: '#f87171' }}
                          disabled={isBusy}
                          onClick={() => handlePermanentDeleteUser(u.user_id)}
                        >
                          {isBusy ? 'Deleting...' : 'Confirm Permanent Delete'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}