import React, { useState } from 'react';
import { ModalBackdrop } from './ModalBackdrop';

interface RegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToSignIn: () => void;
}

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

const COUNTRY_CODES = [
  { code: '+91', label: '+91 (IN)' },
  { code: '+1', label: '+1 (US/CA)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+61', label: '+61 (AU)' },
  { code: '+971', label: '+971 (UAE)' },
  { code: '+65', label: '+65 (SG)' },
];

const DESIGNATION_TO_DEPARTMENTS: Record<string, string[]> = {
  'Investigating Officer': [
    'Criminal Investigation Department (CID)',
    'Missing Persons Bureau',
    'Local Police Station / Precinct',
    'Special Task Force',
  ],
  'Senior Police Officer': [
    'State Police Headquarters',
    'District Superintendent Office',
    'Crime Branch',
    'Anti-Human Trafficking Unit (AHTU)',
  ],
  'Forensic / Cyber Analyst': [
    'State Forensic Science Laboratory',
    'Digital & Biometric Forensics Unit',
    'Cyber Crime Cell',
  ],
  'Missing Persons Case Coordinator': [
    'Childline / Child Protection Unit',
    'State Missing Persons Cell',
    'District Welfare & Recovery Unit',
  ],
  'Accredited NGO Case Worker': [
    'Child Rights & Rescue NGO',
    'Senior Citizen Care & Recovery NGO',
    'Disaster & Missing Relief Foundation',
  ],
};

const DESIGNATIONS = Object.keys(DESIGNATION_TO_DEPARTMENTS);

export const RegisterModal: React.FC<RegisterModalProps> = ({
  isOpen,
  onClose,
  onSwitchToSignIn,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [designation, setDesignation] = useState('');
  const [organization, setOrganization] = useState('');
  const [password, setPassword] = useState('');
  const [idProof, setIdProof] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const departmentOptions = designation
    ? DESIGNATION_TO_DEPARTMENTS[designation] || []
    : [];

  const handleDesignationChange = (nextDesignation: string) => {
    setDesignation(nextDesignation);
    setOrganization(''); // Reset department so user picks a matching one
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setIsError(false);

    if (!designation || !organization) {
      setIsError(true);
      setNotice('Please select both your Designation and Department.');
      return;
    }

    if (!idProof) {
      setIsError(true);
      setNotice('Please upload a Proof of Identity file (JPG, PNG, WebP, or PDF).');
      return;
    }

    if (password.length < 8) {
      setIsError(true);
      setNotice('Password must be at least 8 characters long.');
      return;
    }

    const cleanedDigits = phoneNumber.replace(/\s+/g, '').trim();
    if (!cleanedDigits || cleanedDigits.length < 7) {
      setIsError(true);
      setNotice('Please enter a valid mobile number.');
      return;
    }

    setBusy(true);

    try {
      const formData = new FormData();
      formData.append('full_name', fullName.trim());
      formData.append('email', email.trim());
      formData.append('password', password);
      formData.append('phone', `${countryCode} ${cleanedDigits}`);
      formData.append('designation', designation);
      formData.append('organization', organization);
      formData.append('id_proof', idProof);

      const response = await fetch(`${backendUrl}/api/public/register`, {
        method: 'POST',
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        setIsError(true);
        setNotice(result?.detail || `Registration failed (${response.status}).`);
        return;
      }

      setIsError(false);
      setNotice(
        result?.message ||
          'Registration submitted! Please wait for Admin approval before signing in.'
      );
      setFullName('');
      setEmail('');
      setCountryCode('+91');
      setPhoneNumber('');
      setDesignation('');
      setOrganization('');
      setPassword('');
      setIdProof(null);
      setFileInputKey((k) => k + 1);
    } catch (err) {
      setIsError(true);
      setNotice(
        err instanceof Error ? err.message : 'Unable to submit registration right now.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalBackdrop isOpen={isOpen} onClose={onClose} titleId="register-modal-title">
      <div className="modal-header">
        <div>
          <span className="badge badge-warning">Authorized Personnel</span>
          <h2 id="register-modal-title">New Registration Request</h2>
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

      <div className="security-notice">
        <strong>Admin Approval Required:</strong> Choose your designation and matching department,
        set a password, and upload Proof of Identity. Your account stays <strong>pending</strong>{' '}
        until approved by the Admin.
      </div>

      {notice && (
        <div
          className={isError ? 'security-notice' : 'prototype-banner'}
          role="status"
        >
          {notice}
        </div>
      )}

      <form onSubmit={handleSubmit} className="modal-form">
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="reg-fullname">Full Name *</label>
            <input
              id="reg-fullname"
              type="text"
              required
              placeholder="Officer Jane Doe"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="form-input"
              disabled={busy}
            />
          </div>
          <div className="form-group">
            <label htmlFor="reg-email">Official Email *</label>
            <input
              id="reg-email"
              type="email"
              required
              placeholder="jane.doe@agency.gov"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="form-input"
              disabled={busy}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="reg-phone">Mobile Number *</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <select
                aria-label="Country code"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="form-select"
                style={{ width: '122px', flexShrink: 0 }}
                disabled={busy}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                id="reg-phone"
                type="tel"
                required
                placeholder="9876543210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="form-input"
                disabled={busy}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="reg-password">Choose Password (min 8 chars) *</label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              placeholder="Create a secure password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="form-input"
              disabled={busy}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="reg-designation">Designation *</label>
            <select
              id="reg-designation"
              required
              value={designation}
              onChange={(e) => handleDesignationChange(e.target.value)}
              className="form-select"
              disabled={busy}
            >
              <option value="">-- Select Designation --</option>
              {DESIGNATIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="reg-org">Department *</label>
            <select
              id="reg-org"
              required
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="form-select"
              disabled={busy || !designation}
            >
              <option value="">
                {designation ? '-- Select Department --' : 'Select Designation First'}
              </option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="reg-id-proof">Proof of Identity (JPG, PNG, WebP, or PDF) *</label>
          <input
            key={fileInputKey}
            id="reg-id-proof"
            type="file"
            accept="image/*,.pdf"
            required
            onChange={(e) => setIdProof(e.target.files?.[0] ?? null)}
            className="form-input"
            disabled={busy}
          />
          {idProof && (
            <span className="form-helper">
              Selected: {idProof.name} ({Math.round(idProof.size / 1024)} KB)
            </span>
          )}
        </div>

        <div className="modal-actions">
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Submitting Registration...' : 'Submit Registration for Approval'}
          </button>
        </div>

        <div className="modal-footer">
          <span>Already approved?</span>{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              onClose();
              onSwitchToSignIn();
            }}
          >
            Sign in here
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
};