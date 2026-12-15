import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type {
  ApprovedUser,
  InvestigationCandidate,
  InvestigationRecord,
  ReviewStatus,
} from '../types';

interface InvestigationMatcherProps {
  user: ApprovedUser;
  onBackHome: () => void;
  onSignOut: () => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

const CLEARED_INV_KEY = 'tracesight_cleared_investigations';

const REVIEW_LABELS: Record<ReviewStatus, string> = {
  pending: 'Pending Human Review',
  possible_match: 'Possible Match (Human Reviewed)',
  not_a_match: 'Not a Match (Dismissed)',
  escalated: 'Escalated for Field Verification',
};

function readClearedIds(): string[] {
  try {
    const raw = localStorage.getItem(CLEARED_INV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function InvestigationMatcher({
  user,
  onBackHome,
  onSignOut,
}: InvestigationMatcherProps) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [minSimilarity, setMinSimilarity] = useState('0.45');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);

  const [activeInvestigation, setActiveInvestigation] =
    useState<InvestigationRecord | null>(null);
  const [history, setHistory] = useState<InvestigationRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [clearedIds, setClearedIds] = useState<string[]>(readClearedIds);
  const [showHistoryView, setShowHistoryView] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [notesByResult, setNotesByResult] = useState<Record<string, string>>({});
  const [savingReviewId, setSavingReviewId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CLEARED_INV_KEY, JSON.stringify(clearedIds));
    } catch {
      // Ignore storage errors
    }
  }, [clearedIds]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  async function loadHistory() {
    setLoadingHistory(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      const response = await fetch(`${backendUrl}/api/investigations`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const result = await response.json().catch(() => null);
      if (response.ok && Array.isArray(result)) {
        const records = result as InvestigationRecord[];
        setHistory(records);
        const hidden = readClearedIds();
        const visible = records.filter(
          (r) => !hidden.includes(r.investigation_id)
        );
        if (!activeInvestigation && visible.length > 0) {
          setActiveInvestigation(visible[0]);
        }
      }
    } catch {
      // Keep UI usable
    } finally {
      setLoadingHistory(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  function clearFromMainScreen(investigationId: string) {
    setClearedIds((prev) =>
      prev.includes(investigationId) ? prev : [...prev, investigationId]
    );
    if (activeInvestigation?.investigation_id === investigationId) {
      setActiveInvestigation(null);
    }
  }

  function clearAllFromMainScreen() {
    const allIds = history.map((h) => h.investigation_id);
    setClearedIds((prev) => Array.from(new Set([...prev, ...allIds])));
    setActiveInvestigation(null);
  }

  function restoreToMainScreen(investigationId: string) {
    setClearedIds((prev) => prev.filter((id) => id !== investigationId));
  }

  async function handleRunInvestigation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setIsError(false);

    if (!file) {
      setIsError(true);
      setNotice('Please select an investigation photograph first.');
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setIsError(true);
        setNotice('Your session has expired. Please sign in again.');
        return;
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append('min_similarity', minSimilarity);
      formData.append('top_k', '5');

      const response = await fetch(`${backendUrl}/api/investigations`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        setIsError(true);
        setNotice(result?.detail || `Investigation failed (${response.status}).`);
        return;
      }

      const record = result as InvestigationRecord;
      setActiveInvestigation(record);
      setHistory((prev) => [record, ...prev]);
      setShowHistoryView(false);

      setFile(null);
      setFileInputKey((k) => k + 1);
      setIsError(false);
      setNotice(
        record.match_found
          ? `Investigation completed: ${record.candidates.length} ranked candidate(s) found for human review.`
          : `Investigation completed: No Match Found above threshold ${record.threshold_used}.`
      );
    } catch (err) {
      setIsError(true);
      setNotice(
        err instanceof Error ? err.message : 'Unable to run investigation.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewDecision(
    investigationId: string,
    candidate: InvestigationCandidate,
    decision: ReviewStatus
  ) {
    setSavingReviewId(candidate.result_id);
    setNotice('');
    setIsError(false);

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setIsError(true);
        setNotice('Your session has expired. Please sign in again.');
        return;
      }

      const notes = notesByResult[candidate.result_id] ?? candidate.review_notes ?? '';

      const response = await fetch(
        `${backendUrl}/api/investigations/${investigationId}/results/${candidate.result_id}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            review_status: decision,
            review_notes: notes,
          }),
        }
      );

      const updated = await response.json().catch(() => null);
      if (!response.ok) {
        setIsError(true);
        setNotice(updated?.detail || `Failed to save review (${response.status}).`);
        return;
      }

      const updateRecord = (rec: InvestigationRecord): InvestigationRecord => {
        if (rec.investigation_id !== investigationId) return rec;
        return {
          ...rec,
          status: updated.investigation_status || rec.status,
          candidates: rec.candidates.map((c) =>
            c.result_id === candidate.result_id
              ? {
                  ...c,
                  review_status: updated.review_status,
                  review_notes: updated.review_notes,
                  reviewed_at: updated.reviewed_at,
                }
              : c
          ),
        };
      };

      setActiveInvestigation((prev) => (prev ? updateRecord(prev) : null));
      setHistory((prev) => prev.map(updateRecord));
      setIsError(false);
      setNotice(
        `Human review saved for ${candidate.case_number}: ${REVIEW_LABELS[decision]}.`
      );
    } catch (err) {
      setIsError(true);
      setNotice(
        err instanceof Error ? err.message : 'Unable to save review decision.'
      );
    } finally {
      setSavingReviewId(null);
    }
  }

  async function handlePermanentDelete(investigationId: string) {
    setDeletingId(investigationId);
    setNotice('');
    setIsError(false);

    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      const response = await fetch(
        `${backendUrl}/api/investigations/${investigationId}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setIsError(true);
        setNotice(result?.detail || `Delete failed (${response.status}).`);
        return;
      }

      setHistory((prev) =>
        prev.filter((item) => item.investigation_id !== investigationId)
      );
      setClearedIds((prev) => prev.filter((id) => id !== investigationId));
      if (activeInvestigation?.investigation_id === investigationId) {
        setActiveInvestigation(null);
      }
      setConfirmDeleteId(null);
      setIsError(false);
      setNotice(
        result?.message || 'Investigation permanently deleted from database and storage.'
      );
    } catch (err) {
      setIsError(true);
      setNotice(
        err instanceof Error ? err.message : 'Unable to delete investigation.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  const visibleRecent = history.filter(
    (item) => !clearedIds.includes(item.investigation_id)
  );

  return (
    <section className="section investigation-section">
      {/* Top Toolbar with History Toggle */}
      <div className="investigation-card">
        <div className="investigation-topbar">
          <div>
            <span className="badge badge-primary">Approved Investigator Workspace</span>
            <h1 className="investigation-title">
              {showHistoryView
                ? `Investigation History (${history.length})`
                : 'Investigation & Candidate Matching'}
            </h1>
            <p className="investigation-subtitle">
              Signed in as <strong>{user.full_name || user.user_id}</strong> ({user.approval_status})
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
              {showHistoryView
                ? 'Back to Investigation Screen'
                : `History (${history.length})`}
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

        {showHistoryView ? (
          <div>
            <div className="cases-list-header">
              <p className="modal-description" style={{ marginBottom: 0 }}>
                All saved investigations are stored here. Clearing items from the main screen keeps
                them here safely; use <strong>Delete Permanently</strong> to erase database records
                and stored images.
              </p>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={loadHistory}
                disabled={loadingHistory}
              >
                {loadingHistory ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {loadingHistory ? (
              <p className="investigation-subtitle">Loading history...</p>
            ) : history.length === 0 ? (
              <p className="investigation-subtitle">No investigation history found.</p>
            ) : (
              <div className="cases-grid">
                {history.map((item) => {
                  const isCleared = clearedIds.includes(item.investigation_id);
                  const isConfirming = confirmDeleteId === item.investigation_id;
                  const isDeleting = deletingId === item.investigation_id;

                  return (
                    <div key={item.investigation_id} className="candidate-review-card">
                      <div
                        className="case-item-card"
                        style={{ padding: 0, border: 'none', background: 'transparent' }}
                      >
                        <div className="case-photo-box" style={{ width: '68px', height: '68px' }}>
                          {item.investigation_photo_url ? (
                            <img
                              src={item.investigation_photo_url}
                              alt="Investigation history"
                              className="case-photo-img"
                            />
                          ) : (
                            <span className="form-helper">N/A</span>
                          )}
                        </div>

                        <div className="case-item-info">
                          <div className="case-item-badges">
                            <span className="badge badge-secondary">{item.status}</span>
                            <span
                              className={`badge ${
                                item.match_found ? 'badge-primary' : 'badge-warning'
                              }`}
                            >
                              {item.match_found
                                ? `${item.candidates.length} Candidate(s)`
                                : 'No Match Found'}
                            </span>
                            {isCleared && (
                              <span className="badge badge-accent">Cleared from Screen</span>
                            )}
                          </div>
                          <div className="form-helper">
                            {new Date(item.created_at).toLocaleString()} &bull; Checked{' '}
                            {item.checked_cases_count} case(s) &bull; Threshold {item.threshold_used}
                          </div>
                        </div>
                      </div>

                      <div className="review-buttons">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            restoreToMainScreen(item.investigation_id);
                            setActiveInvestigation(item);
                            setShowHistoryView(false);
                          }}
                        >
                          Inspect Results
                        </button>

                        {isCleared && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => restoreToMainScreen(item.investigation_id)}
                          >
                            Show on Main Screen
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={isDeleting}
                          onClick={() =>
                            setConfirmDeleteId(isConfirming ? null : item.investigation_id)
                          }
                        >
                          {isConfirming ? 'Cancel Delete' : 'Delete Permanently'}
                        </button>
                      </div>

                      {isConfirming && (
                        <div className="review-controls">
                          <div className="security-notice" style={{ marginBottom: 0 }}>
                            <strong>Permanent Delete Warning:</strong> This removes this
                            investigation, its ranked results, and its photograph from Supabase
                            Storage permanently.
                          </div>
                          <div className="review-buttons">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ background: '#dc2626', borderColor: '#f87171' }}
                              disabled={isDeleting}
                              onClick={() => handlePermanentDelete(item.investigation_id)}
                            >
                              {isDeleting ? 'Deleting...' : 'Confirm Permanent Delete'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={isDeleting}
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
        ) : (
          <>
            <div className="security-notice">
              <strong>Human Verification Required:</strong> AI similarity scores are ranking signals
              only—never proof of identity or an identity probability. Every candidate must be
              verified visually and contextually by an authorized investigator.
            </div>

            <form onSubmit={handleRunInvestigation} className="modal-form">
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="matcher-image">Investigation Photograph (One Face) *</label>
                  <input
                    key={fileInputKey}
                    id="matcher-image"
                    type="file"
                    accept="image/*"
                    required
                    className="form-input"
                    disabled={busy}
                    onChange={(e) => {
                      setFile(e.target.files?.[0] ?? null);
                      setNotice('');
                      setIsError(false);
                    }}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="matcher-threshold">
                    Minimum Similarity Threshold (0.00 – 1.00)
                  </label>
                  <input
                    id="matcher-threshold"
                    type="number"
                    step="0.05"
                    min="0"
                    max="1"
                    value={minSimilarity}
                    onChange={(e) => setMinSimilarity(e.target.value)}
                    className="form-input"
                    disabled={busy}
                  />
                  <span className="form-helper">
                    Default 0.45. Candidates below this score trigger &ldquo;No Match Found&rdquo;.
                  </span>
                </div>
              </div>

              {previewUrl && (
                <div className="query-preview-row">
                  <img
                    src={previewUrl}
                    alt="Selected investigation preview"
                    className="query-preview-img"
                  />
                  <div>
                    <div className="case-item-name">{file?.name}</div>
                    <span className="form-helper">
                      Ready to extract 512-D embedding and compare against registered cases.
                    </span>
                  </div>
                </div>
              )}

              <div className="modal-actions">
                <button type="submit" className="btn btn-primary" disabled={busy || !file}>
                  {busy
                    ? 'Running AI Comparison Against Registered Cases...'
                    : 'Run Investigation & Rank Candidates'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {/* Active Investigation Results (Main View Only) */}
      {!showHistoryView && activeInvestigation && (
        <div className="investigation-card" style={{ marginTop: '1.5rem' }}>
          <div className="cases-list-header">
            <div>
              <div className="case-item-badges" style={{ marginBottom: '0.4rem' }}>
                <span className="badge badge-primary">
                  Status: {activeInvestigation.status}
                </span>
                <span className="badge badge-secondary">
                  Checked {activeInvestigation.checked_cases_count} Active Case(s)
                </span>
                <span className="badge badge-accent">
                  Threshold: {activeInvestigation.threshold_used}
                </span>
              </div>
              <h2 className="cases-list-title">Investigation Results for Human Review</h2>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => clearFromMainScreen(activeInvestigation.investigation_id)}
            >
              Clear from Screen
            </button>
          </div>

          {activeInvestigation.investigation_photo_url && (
            <div className="query-preview-row" style={{ marginBottom: '1.25rem' }}>
              <img
                src={activeInvestigation.investigation_photo_url}
                alt="Submitted investigation photograph"
                className="query-preview-img"
              />
              <div>
                <div className="case-item-name">Investigation Query Photograph</div>
                <span className="form-helper">
                  Submitted: {new Date(activeInvestigation.created_at).toLocaleString()}
                </span>
                {activeInvestigation.highest_score_observed !== null && (
                  <div className="form-helper">
                    Highest similarity score observed:{' '}
                    <strong>{activeInvestigation.highest_score_observed.toFixed(4)}</strong>
                  </div>
                )}
              </div>
            </div>
          )}

          {!activeInvestigation.match_found ? (
            <div className="no-match-box" role="status">
              <h3>No Match Found</h3>
              <p>
                Checked <strong>{activeInvestigation.checked_cases_count}</strong> active
                registered case(s), and none met the minimum similarity threshold of{' '}
                <strong>{activeInvestigation.threshold_used}</strong>.
              </p>
              {activeInvestigation.highest_score_observed !== null && (
                <p className="form-helper" style={{ marginTop: '0.4rem' }}>
                  Highest similarity score observed was{' '}
                  {activeInvestigation.highest_score_observed.toFixed(4)} (below threshold).
                </p>
              )}
            </div>
          ) : (
            <div className="cases-grid">
              {activeInvestigation.candidates.map((candidate) => (
                <div key={candidate.result_id} className="candidate-review-card">
                  <div className="candidate-comparison-row">
                    <div className="candidate-photos-pair">
                      <div className="comparison-thumb-wrap">
                        <span className="comparison-thumb-label">Query</span>
                        {activeInvestigation.investigation_photo_url ? (
                          <img
                            src={activeInvestigation.investigation_photo_url}
                            alt="Investigation query"
                            className="case-photo-img"
                          />
                        ) : (
                          <span className="form-helper">N/A</span>
                        )}
                      </div>

                      <div className="comparison-thumb-wrap">
                        <span className="comparison-thumb-label">Registered</span>
                        {candidate.reference_photo_url ? (
                          <img
                            src={candidate.reference_photo_url}
                            alt={`Registered reference for ${candidate.person_name}`}
                            className="case-photo-img"
                          />
                        ) : (
                          <span className="form-helper">N/A</span>
                        )}
                      </div>
                    </div>

                    <div className="case-item-info">
                      <div className="case-item-badges">
                        <span className="badge badge-primary">Rank #{candidate.rank}</span>
                        <span className="badge badge-warning">
                          Similarity Signal: {candidate.similarity_score.toFixed(4)}
                        </span>
                        <span className="badge badge-accent">
                          {REVIEW_LABELS[candidate.review_status]}
                        </span>
                      </div>

                      <h3 className="case-item-name">
                        {candidate.person_name} ({candidate.case_number})
                      </h3>

                      <div className="case-item-meta">
                        {candidate.age !== null && <span>Age: {candidate.age}</span>}
                        {candidate.gender && <span>Gender: {candidate.gender}</span>}
                        {candidate.last_seen_location && (
                          <span>Last seen: {candidate.last_seen_location}</span>
                        )}
                      </div>

                      {candidate.description && (
                        <p className="case-item-desc">{candidate.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="review-controls">
                    <input
                      type="text"
                      placeholder="Optional human verification notes (e.g. scars, clothing, reason)..."
                      value={
                        notesByResult[candidate.result_id] ?? candidate.review_notes ?? ''
                      }
                      onChange={(e) =>
                        setNotesByResult((prev) => ({
                          ...prev,
                          [candidate.result_id]: e.target.value,
                        }))
                      }
                      className="form-input"
                      disabled={savingReviewId === candidate.result_id}
                    />

                    <div className="review-buttons">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={savingReviewId === candidate.result_id}
                        onClick={() =>
                          handleReviewDecision(
                            activeInvestigation.investigation_id,
                            candidate,
                            'possible_match'
                          )
                        }
                      >
                        Mark Possible Match
                      </button>

                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={savingReviewId === candidate.result_id}
                        onClick={() =>
                          handleReviewDecision(
                            activeInvestigation.investigation_id,
                            candidate,
                            'escalated'
                          )
                        }
                      >
                        Escalate
                      </button>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={savingReviewId === candidate.result_id}
                        onClick={() =>
                          handleReviewDecision(
                            activeInvestigation.investigation_id,
                            candidate,
                            'not_a_match'
                          )
                        }
                      >
                        Not a Match
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Recent Investigations (Main View — Can be cleared without deleting!) */}
      {!showHistoryView && (
        <div className="investigation-card" style={{ marginTop: '1.5rem' }}>
          <div className="cases-list-header">
            <div>
              <h2 className="cases-list-title">
                Recent Investigations ({visibleRecent.length})
              </h2>
              <p className="investigation-subtitle">
                Clear items to keep this screen clean—they remain saved in History.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {visibleRecent.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={clearAllFromMainScreen}
                >
                  Clear All from Screen
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={loadHistory}
                disabled={loadingHistory}
              >
                {loadingHistory ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
          </div>

          {loadingHistory ? (
            <p className="investigation-subtitle">Loading recent investigations...</p>
          ) : visibleRecent.length === 0 ? (
            <p className="investigation-subtitle">
              Screen is clean. Click <strong>History ({history.length})</strong> above to view past
              investigations or permanently delete records.
            </p>
          ) : (
            <div className="cases-grid">
              {visibleRecent.map((item) => (
                <div
                  key={item.investigation_id}
                  className={`history-item-btn ${
                    activeInvestigation?.investigation_id === item.investigation_id
                      ? 'active'
                      : ''
                  }`}
                  style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveInvestigation(item)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1rem',
                      background: 'transparent',
                      border: 'none',
                      color: 'inherit',
                      flex: 1,
                      textAlign: 'left',
                    }}
                  >
                    <div className="case-photo-box" style={{ width: '56px', height: '56px' }}>
                      {item.investigation_photo_url ? (
                        <img
                          src={item.investigation_photo_url}
                          alt="Investigation thumbnail"
                          className="case-photo-img"
                        />
                      ) : (
                        <span className="form-helper">N/A</span>
                      )}
                    </div>

                    <div className="case-item-info">
                      <div className="case-item-badges">
                        <span className="badge badge-secondary">{item.status}</span>
                        <span
                          className={`badge ${
                            item.match_found ? 'badge-primary' : 'badge-warning'
                          }`}
                        >
                          {item.match_found
                            ? `${item.candidates.length} Candidate(s)`
                            : 'No Match Found'}
                        </span>
                      </div>
                      <div className="form-helper">
                        {new Date(item.created_at).toLocaleString()} &bull; Checked{' '}
                        {item.checked_cases_count} case(s)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => clearFromMainScreen(item.investigation_id)}
                  >
                    Clear
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}