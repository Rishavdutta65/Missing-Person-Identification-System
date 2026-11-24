import React, { useState } from 'react';
import { ModalBackdrop } from './ModalBackdrop';

interface RegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToSignIn: () => void;
}

export const RegisterModal: React.FC<RegisterModalProps> = ({
  isOpen,
  onClose,
  onSwitchToSignIn,
}) => {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    agency: '',
    badgeNumber: '',
    roleRequested: 'investigator',
    stationLocation: '',
  });
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(
      'Prototype Notice: Registration requests are queued for administrative review. Backend credential verification will be connected in subsequent phases.'
    );
  };

  return (
    <ModalBackdrop isOpen={isOpen} onClose={onClose} titleId="register-modal-title">
      <div className="modal-header">
        <div>
          <span className="badge badge-warning">Law Enforcement &amp; NGO</span>
          <h2 id="register-modal-title">Register as Authorized Personnel</h2>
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
        <strong>Authorization Requirement:</strong> Privileged accounts (investigator, officer) require manual badge and agency verification by a system administrator before access to forensic match tools is granted.
      </div>

      {notice && <div className="prototype-banner" role="status">{notice}</div>}

      <form onSubmit={handleSubmit} className="modal-form">
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="reg-fullname">Full Name</label>
            <input
              id="reg-fullname"
              type="text"
              required
              placeholder="Officer Jane Doe"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label htmlFor="reg-email">Official Agency Email</label>
            <input
              id="reg-email"
              type="email"
              required
              placeholder="jane.doe@police.gov"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="form-input"
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="reg-agency">Department / Agency</label>
            <input
              id="reg-agency"
              type="text"
              required
              placeholder="State Police / Child Protection"
              value={formData.agency}
              onChange={(e) => setFormData({ ...formData, agency: e.target.value })}
              className="form-input"
            />
          </div>
          <div className="form-group">
            <label htmlFor="reg-badge">Official Badge or ID Number</label>
            <input
              id="reg-badge"
              type="text"
              required
              placeholder="e.g. BADGE-49210"
              value={formData.badgeNumber}
              onChange={(e) => setFormData({ ...formData, badgeNumber: e.target.value })}
              className="form-input"
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="reg-role">Requested Role</label>
            <select
              id="reg-role"
              className="form-select"
              value={formData.roleRequested}
              onChange={(e) => setFormData({ ...formData, roleRequested: e.target.value })}
            >
              <option value="investigator">Lead Investigator</option>
              <option value="officer">Field Verification Officer</option>
              <option value="ngo_analyst">Accredited NGO Case Worker</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="reg-phone">Contact Phone</label>
            <input
              id="reg-phone"
              type="tel"
              placeholder="+1 (555) 019-2834"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="form-input"
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="reg-station">Police Station / Jurisdiction Office</label>
          <input
            id="reg-station"
            type="text"
            placeholder="Central District Precinct 4"
            value={formData.stationLocation}
            onChange={(e) => setFormData({ ...formData, stationLocation: e.target.value })}
            className="form-input"
          />
        </div>

        <div className="modal-actions">
          <button type="submit" className="btn btn-primary btn-block">
            Submit Credentials for Verification
          </button>
        </div>

        <div className="modal-footer">
          <span>Already authorized?</span>{' '}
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
