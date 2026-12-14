import { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { ApprovedUser } from '../types';

interface InvestigationUploadProps {
  user: ApprovedUser;
  onClose: () => void;
  onSignOut: () => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

export function InvestigationUpload({
  user,
  onClose,
  onSignOut,
}: InvestigationUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [isError, setIsError] = useState(false);
  const [embeddingSize, setEmbeddingSize] = useState<number | null>(null);
  const [embeddingPreview, setEmbeddingPreview] = useState<number[] | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setIsError(false);
    setEmbeddingSize(null);
    setEmbeddingPreview(null);

    if (!file) {
      setIsError(true);
      setNotice('Choose an image first.');
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      const accessToken = data.session?.access_token;
      if (!accessToken) {
        setIsError(true);
        setNotice('Your session has expired. Sign in again.');
        return;
      }

      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${backendUrl}/api/ai/embed`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        setIsError(true);
        setNotice(result?.detail || `Upload failed (${response.status}).`);
        return;
      }

      // Backend /api/ai/embed returns a raw JSON array of 512 floats
      const embedding = Array.isArray(result) ? result : result?.embedding;
      if (!Array.isArray(embedding)) {
        setIsError(true);
        setNotice('The backend responded, but no embedding array was returned.');
        return;
      }

      setEmbeddingSize(embedding.length);
      setEmbeddingPreview(embedding.slice(0, 6));
      setNotice(
        'Face embedding extracted successfully. Note: This is a numeric facial representation, not a match result.'
      );
    } catch (error) {
      setIsError(true);
      setNotice(
        error instanceof Error ? error.message : 'Could not process the image.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section investigation-section">
      <div className="investigation-card">
        <div className="investigation-topbar">
          <div>
            <span className="badge badge-primary">Approved Investigator Workspace</span>
            <h1 className="investigation-title">Investigation Image Embedding Test</h1>
            <p className="investigation-subtitle">
              Signed in as <strong>{user.full_name || user.user_id}</strong> ({user.approval_status})
            </p>
          </div>

          <div className="investigation-topbar-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
              Back to Home
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onSignOut}>
              Sign Out
            </button>
          </div>
        </div>

        <p className="modal-description">
          Upload a synthetic or consented test image containing exactly one face. The backend will
          forward it to the Colab InsightFace (<code>buffalo_l</code>) service and return its
          normalized 512-dimensional embedding. Database-backed candidate ranking will be added in
          the next milestone.
        </p>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label htmlFor="investigation-image">Choose Test Image</label>
            <input
              id="investigation-image"
              type="file"
              accept="image/*"
              className="form-input"
              disabled={busy}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setNotice('');
                setIsError(false);
                setEmbeddingSize(null);
                setEmbeddingPreview(null);
              }}
            />
            {file && (
              <span className="form-helper">
                Selected file: {file.name} ({Math.round(file.size / 1024)} KB)
              </span>
            )}
          </div>

          <div className="modal-actions">
            <button type="submit" className="btn btn-primary" disabled={busy || !file}>
              {busy ? 'Processing via Backend & Colab AI...' : 'Extract Face Embedding'}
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

        {embeddingSize !== null && (
          <div className="embedding-result-box">
            <div>
              <strong>Embedding dimensions:</strong> {embeddingSize}
            </div>
            {embeddingPreview && (
              <div className="embedding-preview">
                <strong>Sample values (first 6):</strong>{' '}
                <code>
                  [{embeddingPreview.map((v) => Number(v).toFixed(5)).join(', ')}, ...]
                </code>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}