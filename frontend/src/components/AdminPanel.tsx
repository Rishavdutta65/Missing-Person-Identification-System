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

export function AdminPanel({ user, onBackHome, onSignOut }: AdminPanelProps) {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);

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

  const pendingCount = users.filter((u) => u.approval_status === 'pending').length;

  return (
    <section className="section investigation-section">
      <div className="investigation-card">
        <div className="investigation-topbar">
          <div>
            <span className="badge badge-warning">System Administrator Control</span>
            <h1 className="investigation-title">Admin Control Panel</h1>
            <p className="investigation-subtitle">
              Signed in as Admin: <strong>{user.full_name || user.user_id}</strong> &bull; Pending
              Approvals: <strong>{pendingCount}</strong>
            </p>
          </div>

          <div className="investigation-topbar-actions">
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

        <h2 className="cases-list-title" style={{ marginBottom: '1rem' }}>
          Registration Requests &amp; Authorized Users ({users.length})
        </h2>

        {loading ? (
          <p className="investigation-subtitle">Loading user requests...</p>
        ) : users.length === 0 ? (
          <p className="investigation-subtitle">No user profiles found.</p>
        ) : (
          <div className="cases-grid">
            {users.map((u) => {
              const isSelf = u.user_id === user.user_id;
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
                        disabled={busyId === u.user_id}
                        onClick={() => handleDecision(u.user_id, 'approved')}
                      >
                        Approve User
                      </button>
                    )}

                    {!isSelf && u.approval_status !== 'rejected' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyId === u.user_id}
                        onClick={() => handleDecision(u.user_id, 'rejected')}
                      >
                        Reject
                      </button>
                    )}

                    {!isSelf && u.approval_status === 'approved' && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={busyId === u.user_id}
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
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}