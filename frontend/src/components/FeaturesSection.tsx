import React from 'react';
import { useScrollReveal } from '../hooks/useScrollReveal';

export const FeaturesSection: React.FC = () => {
  const { ref, isVisible } = useScrollReveal<HTMLElement>();

  const features = [
    {
      title: 'Private Biometric Vault',
      description:
        'Case and investigation photographs are stored inside private Supabase Storage buckets accessed only via short-lived signed URLs.',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      ),
    },
    {
      title: 'Role-Verified Access',
      description:
        'Strict separation between public tracking, approved investigator workspaces, and Admin controls for approving new ID-verified personnel.',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      title: 'Live Public Case Tracking',
      description:
        'Families and witnesses can check real-time case milestones by Case ID without exposing private photos or confidential notes.',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      ),
    },
    {
      title: 'Safe Archive & Audit Trail',
      description:
        'Soft-archived cases preserve historical investigation integrity inside an Admin Vault with full restore or permanent purge controls.',
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="21 8 21 21 3 21 3 8" />
          <rect x="1" y="3" width="22" height="5" />
          <line x1="10" y1="12" x2="14" y2="12" />
        </svg>
      ),
    },
  ];

  return (
    <section
      id="capabilities"
      ref={ref}
      className={`section features-section reveal ${isVisible ? 'is-visible' : ''}`}
    >
      <div className="section-header">
        <span className="section-tag">Platform Foundation</span>
        <h2 className="section-title">Built for Accuracy, Privacy &amp; Accountability</h2>
        <p className="section-subtitle">
          Modular React, FastAPI, Supabase, and InsightFace architecture designed for practical
          investigative workflows.
        </p>
      </div>

      <div className="features-grid">
        {features.map((feature, idx) => (
          <div
            key={idx}
            className={`feature-card reveal ${isVisible ? 'is-visible' : ''} reveal-delay-${
              idx + 1
            }`}
          >
            <div className="feature-icon">{feature.icon}</div>
            <h3 className="feature-title">{feature.title}</h3>
            <p className="feature-description">{feature.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
};