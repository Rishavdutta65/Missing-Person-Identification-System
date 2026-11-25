import { useState } from 'react';
import { supabase } from '../lib/supabase';

interface InvestigationUploadProps {
  onClose: () => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

export function InvestigationUpload({ onClose }: InvestigationUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [embeddingSize, setEmbeddingSize] = useState<number | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setEmbeddingSize(null);

    if (!file) {
      setNotice('Choose an image first.');
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) throw error;

      const accessToken = data.session?.access_token;
      if (!accessToken) {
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
        setNotice(result?.detail || `Upload failed (${response.status}).`);
        return;
      }

      const embedding = result?.embedding;
      if (!Array.isArray(embedding)) {
        setNotice('The backend responded, but no embedding array was returned.');
        return;
      }

      setEmbeddingSize(embedding.length);
      setNotice('Image processed successfully. This is an embedding, not a match result.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not process the image.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="investigation-upload">
      <button type="button" onClick={onClose}>
        Back to home
      </button>

      <h1>Investigation image</h1>
      <p>
        Upload a test image to generate its face embedding. Candidate matching
        will be connected in a later step.
      </p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="investigation-image">Choose image</label>
        <input
          id="investigation-image"
          type="file"
          accept="image/*"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setNotice('');
            setEmbeddingSize(null);
          }}
        />

        {file && <p>Selected: {file.name}</p>}

        <button type="submit" disabled={busy || !file}>
          {busy ? 'Processing…' : 'Process test image'}
        </button>
      </form>

      {notice && <p role="status">{notice}</p>}
      {embeddingSize !== null && (
        <p>Embedding dimensions: {embeddingSize}</p>
      )}
    </section>
  );
}