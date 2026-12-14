import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { ApprovedUser, ArchivedCaseRecord } from '../types';

interface ArchivedCasesPanelProps {
  user: ApprovedUser;
  onBackHome: () => void;
  onSignOut: () => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

export function ArchivedCasesPanel({
  user,
  onBackHome,
  onSignOut,
}: ArchivedCasesPanelProps) {
  const [archivedCases, setArchivedCases] = useState<ArchivedCaseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);

  async function loadArchivedCases() {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      const response = await fetch(`${backendUrl}/api/admin/archived-cases`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const result = await response.json().catch(() => null);
      if (response.ok && Array.isArray(result)) {
        setArchivedCases(result as ArchivedCaseRecord[]);
      }
    } catch {
      // Keep UI usable
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadArchivedCases();
  }, []);

  async function handleRestoreCase(caseId: string) {
    setBusyId(caseId);
    setNotice('');
    setIsError(false);

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      const response = await fetch(
        `${backendUrl}/api/admin/archived-cases/${caseId}/restore`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setIsError(true);
        setNotice(result?.detail || `Restore failed (${response.status}).`);
        return;
      }

      setArchivedCases((prev) => prev.filter((c) => c.original_case_id !== caseId));
      setConfirmDeleteId(null);
      setIsError(false);
      setNotice(result?.message || 'Case restored to active status.');
    } catch (err) {
      setIsError(true);
      setNotice(err instanceof Error ? err.message : 'Unable to restore case.');
    } finally {
      setBusyId(null);
    }
  }

  async function handlePermanentDelete(caseId: string) {
    setBusyId(caseId);
    setNotice('');
    setIsError(false);

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      const response = await fetch(
        `${backendUrl}/api/admin/archived-cases/${caseId}`,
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

      setArchivedCases((prev) => prev.filter((c) => c.original_case_id !== caseId));
      setConfirmDeleteId(null);
      setIsError(false);
      setNotice(
        result?.message ||
          'Case and stored photo(s) permanently deleted from database and storage.'
      );
    } catch (err) {
      setIsError(true);
      setNotice(err instanceof Error ? err.message : 'Unable to delete case.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="section investigation-section">
      <div className="investigation-card">
        <div className="investigation-topbar">
          <div>
            <span className="badge badge-warning">Admin Archived Vault</span>
            <h1 className="investigation-title">
              Archived &amp; Deleted Cases ({archivedCases.length})
            </h1>
            <p className="investigation-subtitle">
              Signed in as Admin: <strong>{user.full_name || user.user_id}</strong> &bull; Restore
              or permanently delete archived records
            </p>
          </div>

          <div className="investigation-topbar-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={loadArchivedCases}>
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

        <p className="modal-description">
          Cases deleted by authorized users are moved here safely. You can restore them back to
          active cases or permanently delete them (including their stored image in Supabase).
        </p>

        {notice && (
          <div
            className={isError ? 'security-notice' : 'prototype-banner'}
            role="status"
          >
            {notice}
          </div>
        )}

        {loading ? (
          <p className="investigation-subtitle">Loading archived cases...</p>
        ) : archivedCases.length === 0 ? (
          <p className="investigation-subtitle">No archived or deleted cases in the vault.</p>
        ) : (
          <div className="cases-grid">
            {archivedCases.map((ac) => {
              const isConfirming = confirmDeleteId === ac.original_case_id;
              const isBusy = busyId === ac.original_case_id;

              return (
                <div key={ac.id} className="candidate-review-card">
                  <div
                    className="case-item-card"
                    style={{ padding: 0, border: 'none', background: 'transparent' }}
                  >
                    <div className="case-photo-box">
                      {ac.photo_url ? (
                        <img
                          src={ac.photo_url}
                          alt={`Archived ${ac.person_name}`}
                          className="case-photo-img"
                        />
                      ) : (
                        <span className="form-helper">No photo</span>
                      )}
                    </div>

                    <div className="case-item-info">
                      <div className="case-item-badges">
                        <span className="badge badge-secondary">{ac.case_number}</span>
                        <span className="badge badge-warning">Archived</span>
                      </div>
                      <h3 className="case-item-name">{ac.person_name}</h3>
                      <div className="case-item-meta">
                        <span>Archived: {new Date(ac.archived_at).toLocaleString()}</span>
                        {ac.archive_reason && <span>Reason: {ac.archive_reason}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="review-buttons">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isBusy}
                      onClick={() => handleRestoreCase(ac.original_case_id)}
                    >
                      {isBusy && !isConfirming ? 'Processing...' : 'Restore Case'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={isBusy}
                      onClick={() =>
                        setConfirmDeleteId(isConfirming ? null : ac.original_case_id)
                      }
                    >
                      {isConfirming ? 'Cancel Delete' : 'Delete Permanently'}
                    </button>
                  </div>

                  {isConfirming && (
                    <div className="review-controls">
                      <div className="security-notice" style={{ marginBottom: 0 }}>
                        <strong>Permanent Delete Warning:</strong> This will erase{' '}
                        <strong>{ac.case_number}</strong> from the dashboard, database tables, and
                        delete its photograph from Supabase Storage. This cannot be undone!
                      </div>

                      <div className="review-buttons">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ background: '#dc2626', borderColor: '#f87171' }}
                          disabled={isBusy}
                          onClick={() => handlePermanentDelete(ac.original_case_id)}
                        >
                          {isBusy ? 'Deleting Permanently...' : 'Confirm Permanent Delete'}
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