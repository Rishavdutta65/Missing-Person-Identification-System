import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { ApprovedUser, MissingCase } from '../types';

interface CaseRegistrationProps {
  user: ApprovedUser;
  onBackHome: () => void;
  onSignOut: () => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

const CASE_STATUS_LABELS: Record<string, string> = {
  active: 'Active Case',
  pending: 'Pending',
  under_review: 'Under Review',
  completed: 'Completed (Found)',
  resolved: 'Resolved / Closed',
  failed: 'Closed (Unresolved)',
};

export function CaseRegistration({
  user,
  onBackHome,
  onSignOut,
}: CaseRegistrationProps) {
  const [cases, setCases] = useState<MissingCase[]>([]);
  const [loadingCases, setLoadingCases] = useState(true);

  // Create form state
  const [personName, setPersonName] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [lastSeenLocation, setLastSeenLocation] = useState('');
  const [lastSeenAt, setLastSeenAt] = useState('');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);

  // View details state
  const [expandedDetailsId, setExpandedDetailsId] = useState<string | null>(null);

  // Update case state
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState('active');
  const [editConditionNotes, setEditConditionNotes] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Archive (soft-delete) confirmation state
  const [archivingCaseId, setArchivingCaseId] = useState<string | null>(null);
  const [archiveReason, setArchiveReason] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadCases() {
    setLoadingCases(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      const response = await fetch(`${backendUrl}/api/cases`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const result = await response.json().catch(() => null);
      if (response.ok && Array.isArray(result)) {
        setCases(result as MissingCase[]);
      }
    } catch {
      // Keep UI usable
    } finally {
      setLoadingCases(false);
    }
  }

  useEffect(() => {
    loadCases();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setIsError(false);

    if (!personName.trim()) {
      setIsError(true);
      setNotice('Please enter the missing person name.');
      return;
    }

    if (!photoFile) {
      setIsError(true);
      setNotice('Please choose a reference photograph containing one clear face.');
      return;
    }

    setSubmitting(true);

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
      formData.append('person_name', personName.trim());
      if (caseNumber.trim()) formData.append('case_number', caseNumber.trim());
      if (age.trim()) formData.append('age', age.trim());
      if (gender.trim()) formData.append('gender', gender.trim());
      if (lastSeenLocation.trim()) {
        formData.append('last_seen_location', lastSeenLocation.trim());
      }
      if (lastSeenAt.trim()) formData.append('last_seen_at', lastSeenAt.trim());
      if (description.trim()) formData.append('description', description.trim());
      formData.append('file', photoFile);

      const response = await fetch(`${backendUrl}/api/cases`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        setIsError(true);
        setNotice(result?.detail || `Case registration failed (${response.status}).`);
        return;
      }

      const created = result as MissingCase;
      setCases((prev) => [created, ...prev]);

      setPersonName('');
      setCaseNumber('');
      setAge('');
      setGender('');
      setLastSeenLocation('');
      setLastSeenAt('');
      setDescription('');
      setPhotoFile(null);
      setFileInputKey((k) => k + 1);

      setIsError(false);
      setNotice(
        `Case ${created.case_number} (${created.person_name}) registered! Reference photo stored privately and 512-D face embedding saved.`
      );
    } catch (err) {
      setIsError(true);
      setNotice(
        err instanceof Error ? err.message : 'Unable to register case right now.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  function startEditing(c: MissingCase) {
    setEditingCaseId(c.id);
    setEditStatus(c.status || 'active');
    setEditConditionNotes(c.condition_notes || '');
    setEditLocation(c.last_seen_location || '');
    setEditDescription(c.description || '');
    setArchivingCaseId(null);
  }

  async function handleSaveUpdate(caseId: string) {
    setSavingEdit(true);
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

      const response = await fetch(`${backendUrl}/api/cases/${caseId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: editStatus,
          condition_notes: editConditionNotes,
          last_seen_location: editLocation,
          description: editDescription,
        }),
      });

      const updated = await response.json().catch(() => null);
      if (!response.ok) {
        setIsError(true);
        setNotice(updated?.detail || `Failed to update case (${response.status}).`);
        return;
      }

      setCases((prev) =>
        prev.map((item) => (item.id === caseId ? (updated as MissingCase) : item))
      );
      setEditingCaseId(null);
      setIsError(false);
      setNotice(`Case ${updated.case_number} updated successfully.`);
    } catch (err) {
      setIsError(true);
      setNotice(err instanceof Error ? err.message : 'Unable to update case.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmArchive(c: MissingCase) {
    setDeletingId(c.id);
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

      const query = archiveReason.trim()
        ? `?reason=${encodeURIComponent(archiveReason.trim())}`
        : '';

      const response = await fetch(`${backendUrl}/api/cases/${c.id}${query}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setIsError(true);
        setNotice(result?.detail || `Archive failed (${response.status}).`);
        return;
      }

      setCases((prev) => prev.filter((item) => item.id !== c.id));
      setArchivingCaseId(null);
      setArchiveReason('');
      setIsError(false);
      setNotice(
        result?.message ||
          `Case ${c.case_number} removed from active list and saved in Archived Cases.`
      );
    } catch (err) {
      setIsError(true);
      setNotice(err instanceof Error ? err.message : 'Unable to archive case.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="section investigation-section">
      <div className="investigation-card">
        <div className="investigation-topbar">
          <div>
            <span className="badge badge-primary">
              {user.role === 'admin' ? 'Admin & Investigator' : 'Approved Investigator'}
            </span>
            <h1 className="investigation-title">Missing-Person Case Management</h1>
            <p className="investigation-subtitle">
              Signed in as <strong>{user.full_name || user.user_id}</strong> ({user.approval_status})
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

        <p className="modal-description">
          Register a new missing-person case using a photograph containing one clear face, or view,
          update, and archive existing cases below.
        </p>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="case-person-name">Full Name *</label>
              <input
                id="case-person-name"
                type="text"
                required
                placeholder="e.g. Test Person 01"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                className="form-input"
                disabled={submitting}
              />
            </div>

            <div className="form-group">
              <label htmlFor="case-number">Case Number (Optional)</label>
              <input
                id="case-number"
                type="text"
                placeholder="Auto-generated if left blank"
                value={caseNumber}
                onChange={(e) => setCaseNumber(e.target.value)}
                className="form-input"
                disabled={submitting}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="case-age">Age (Optional)</label>
              <input
                id="case-age"
                type="number"
                min={0}
                max={130}
                placeholder="e.g. 24"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="form-input"
                disabled={submitting}
              />
            </div>

            <div className="form-group">
              <label htmlFor="case-gender">Gender (Optional)</label>
              <select
                id="case-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="form-select"
                disabled={submitting}
              >
                <option value="">Not specified</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="case-location">Last Seen Location (Optional)</label>
              <input
                id="case-location"
                type="text"
                placeholder="e.g. Central Station"
                value={lastSeenLocation}
                onChange={(e) => setLastSeenLocation(e.target.value)}
                className="form-input"
                disabled={submitting}
              />
            </div>

            <div className="form-group">
              <label htmlFor="case-date">Last Seen Date (Optional)</label>
              <input
                id="case-date"
                type="date"
                value={lastSeenAt}
                onChange={(e) => setLastSeenAt(e.target.value)}
                className="form-input"
                disabled={submitting}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="case-description">Notes / Identifying Details (Optional)</label>
            <textarea
              id="case-description"
              rows={2}
              placeholder="Clothing, height, or case notes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="form-input"
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="case-photo">Reference Photograph (Exactly One Face) *</label>
            <input
              key={fileInputKey}
              id="case-photo"
              type="file"
              accept="image/*"
              required
              className="form-input"
              disabled={submitting}
              onChange={(e) => {
                setPhotoFile(e.target.files?.[0] ?? null);
                setNotice('');
                setIsError(false);
              }}
            />
            {photoFile && (
              <span className="form-helper">
                Selected: {photoFile.name} ({Math.round(photoFile.size / 1024)} KB)
              </span>
            )}
          </div>

          <div className="modal-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !photoFile}
            >
              {submitting
                ? 'Extracting Embedding & Saving Case...'
                : 'Register Missing-Person Case'}
            </button>
          </div>
        </form>

        {notice && (
          <div
            className={isError ? 'security-notice' : 'prototype-banner'}
            role="status"
            style={{ marginTop: '1.25rem', marginBottom: 0 }}
          >
            {notice}
          </div>
        )}
      </div>

      {/* Registered Cases List with View, Update, Delete (Archive) */}
      <div className="investigation-card" style={{ marginTop: '1.5rem' }}>
        <div className="cases-list-header">
          <div>
            <h2 className="cases-list-title">Registered Cases ({cases.length})</h2>
            <p className="investigation-subtitle">
              View complete case details, update current condition/status, or archive a case
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadCases}
            disabled={loadingCases}
          >
            {loadingCases ? 'Refreshing...' : 'Refresh List'}
          </button>
        </div>

        {loadingCases ? (
          <p className="investigation-subtitle">Loading registered cases...</p>
        ) : cases.length === 0 ? (
          <p className="investigation-subtitle">
            No active or closed cases found. Register your first case above!
          </p>
        ) : (
          <div className="cases-grid">
            {cases.map((c) => {
              const isDetailsOpen = expandedDetailsId === c.id;
              const isEditing = editingCaseId === c.id;
              const isArchiving = archivingCaseId === c.id;

              return (
                <div key={c.id} className="candidate-review-card">
                  <div className="case-item-card" style={{ padding: 0, border: 'none', background: 'transparent' }}>
                    <div className="case-photo-box">
                      {c.photo_url ? (
                        <img
                          src={c.photo_url}
                          alt={`Reference for ${c.person_name}`}
                          className="case-photo-img"
                        />
                      ) : (
                        <span className="form-helper">No preview</span>
                      )}
                    </div>

                    <div className="case-item-info">
                      <div className="case-item-badges">
                        <span className="badge badge-primary">{c.case_number}</span>
                        <span className="badge badge-warning">
                          {CASE_STATUS_LABELS[c.status] || c.status}
                        </span>
                        {c.has_embedding && (
                          <span className="badge badge-accent">512-D Ready</span>
                        )}
                      </div>

                      <h3 className="case-item-name">{c.person_name}</h3>

                      <div className="case-item-meta">
                        {c.age !== null && <span>Age: {c.age}</span>}
                        {c.gender && <span>Gender: {c.gender}</span>}
                        {c.last_seen_location && (
                          <span>Last seen: {c.last_seen_location}</span>
                        )}
                      </div>

                      {c.condition_notes && (
                        <p className="case-item-desc">
                          <strong>Current condition:</strong> {c.condition_notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Card Action Buttons */}
                  <div className="review-buttons">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        setExpandedDetailsId(isDetailsOpen ? null : c.id)
                      }
                    >
                      {isDetailsOpen ? 'Hide Details' : 'View Full Details'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        isEditing ? setEditingCaseId(null) : startEditing(c)
                      }
                    >
                      {isEditing ? 'Cancel Update' : 'Update Case'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setArchivingCaseId(isArchiving ? null : c.id);
                        setEditingCaseId(null);
                      }}
                    >
                      Delete (Archive)
                    </button>
                  </div>

                  {/* Full Details View */}
                  {isDetailsOpen && (
                    <div className="embedding-result-box" style={{ marginTop: 0 }}>
                      <div>
                        <strong>Case ID:</strong> {c.case_number}
                      </div>
                      <div>
                        <strong>Status:</strong> {CASE_STATUS_LABELS[c.status] || c.status}
                      </div>
                      <div>
                        <strong>Person Name:</strong> {c.person_name}
                      </div>
                      <div>
                        <strong>Age / Gender:</strong>{' '}
                        {c.age !== null ? c.age : 'N/A'} / {c.gender || 'N/A'}
                      </div>
                      <div>
                        <strong>Last Seen Location:</strong> {c.last_seen_location || 'N/A'}
                      </div>
                      <div>
                        <strong>Last Seen Date:</strong>{' '}
                        {c.last_seen_at
                          ? new Date(c.last_seen_at).toLocaleDateString()
                          : 'N/A'}
                      </div>
                      <div>
                        <strong>Identifying Details:</strong> {c.description || 'None recorded'}
                      </div>
                      <div>
                        <strong>Current Condition Notes:</strong>{' '}
                        {c.condition_notes || 'No updates yet'}
                      </div>
                      <div>
                        <strong>AI Biometrics:</strong>{' '}
                        {c.has_embedding
                          ? `512-D stored (${c.embedding_model || 'buffalo_l'})`
                          : 'Pending'}
                      </div>
                      <div className="form-helper">
                        Created: {new Date(c.created_at).toLocaleString()}
                        {c.updated_at
                          ? ` • Last Updated: ${new Date(c.updated_at).toLocaleString()}`
                          : ''}
                      </div>
                    </div>
                  )}

                  {/* Inline Update Case Form */}
                  {isEditing && (
                    <div className="review-controls">
                      <div className="form-row">
                        <div className="form-group">
                          <label>Case Status</label>
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value)}
                            className="form-select"
                            disabled={savingEdit}
                          >
                            <option value="active">Active Case</option>
                            <option value="pending">Pending</option>
                            <option value="under_review">Under Review</option>
                            <option value="completed">Completed (Found)</option>
                            <option value="resolved">Resolved / Closed</option>
                            <option value="failed">Closed (Unresolved)</option>
                          </select>
                        </div>

                        <div className="form-group">
                          <label>Last Seen Location</label>
                          <input
                            type="text"
                            value={editLocation}
                            onChange={(e) => setEditLocation(e.target.value)}
                            className="form-input"
                            disabled={savingEdit}
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Current Condition / Investigation Update</label>
                        <input
                          type="text"
                          placeholder="e.g. CCTV lead checked at railway station; follow-up in progress"
                          value={editConditionNotes}
                          onChange={(e) => setEditConditionNotes(e.target.value)}
                          className="form-input"
                          disabled={savingEdit}
                        />
                      </div>

                      <div className="form-group">
                        <label>Identifying Details / Notes</label>
                        <textarea
                          rows={2}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="form-input"
                          disabled={savingEdit}
                        />
                      </div>

                      <div className="review-buttons">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={savingEdit}
                          onClick={() => handleSaveUpdate(c.id)}
                        >
                          {savingEdit ? 'Saving Update...' : 'Save Changes'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={savingEdit}
                          onClick={() => setEditingCaseId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Archive Confirmation */}
                  {isArchiving && (
                    <div className="review-controls">
                      <div className="security-notice" style={{ marginBottom: 0 }}>
                        <strong>Archive Case {c.case_number}?</strong> It will be removed from
                        active cases, AI matching, and public tracking, while staying safely stored
                        in the Admin&apos;s Archived Cases Vault.
                      </div>

                      <input
                        type="text"
                        placeholder="Optional reason for archiving (e.g. Duplicate entry, Resolved)..."
                        value={archiveReason}
                        onChange={(e) => setArchiveReason(e.target.value)}
                        className="form-input"
                        disabled={deletingId === c.id}
                      />

                      <div className="review-buttons">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={deletingId === c.id}
                          onClick={() => handleConfirmArchive(c)}
                        >
                          {deletingId === c.id ? 'Archiving...' : 'Confirm Archive'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={deletingId === c.id}
                          onClick={() => {
                            setArchivingCaseId(null);
                            setArchiveReason('');
                          }}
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