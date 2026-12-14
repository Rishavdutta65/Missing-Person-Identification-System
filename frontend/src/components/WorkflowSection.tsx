import React from 'react';
import { useScrollReveal } from '../hooks/useScrollReveal';

export const WorkflowSection: React.FC = () => {
  const { ref, isVisible } = useScrollReveal<HTMLElement>();

  const steps = [
    {
      number: '01',
      title: 'Case Registration & Private Vault',
      description:
        'Authorized investigators log missing-person details and upload a reference photo. Photos stay inside a private encrypted Supabase bucket—never exposed publicly.',
      badge: 'Secure Intake',
    },
    {
      number: '02',
      title: '512-D AI Facial Embedding',
      description:
        'InsightFace (buffalo_l) verifies that exactly one face is present, rejects invalid or multi-face photos, and computes a normalized 512-dimensional vector.',
      badge: 'InsightFace AI',
    },
    {
      number: '03',
      title: 'Cosine Similarity Ranking',
      description:
        'When a new investigation photo is submitted, its vector is compared against active cases. Candidates above threshold are ranked, or "No Match Found" is returned clearly.',
      badge: 'Vector Search',
    },
    {
      number: '04',
      title: 'Mandatory Human Verification',
      description:
        'AI never declares a confirmed identity. Investigators inspect side-by-side photos, record notes, and mark Possible Match, Escalated, or Not a Match.',
      badge: 'Human Oversight',
      highlight: true,
    },
  ];

  return (
    <section
      id="workflow"
      ref={ref}
      className={`section workflow-section reveal ${isVisible ? 'is-visible' : ''}`}
    >
      <div className="section-header">
        <span className="section-tag">System Architecture &amp; Flow</span>
        <h2 className="section-title">How TraceSight Works Step by Step</h2>
        <p className="section-subtitle">
          A clear, auditable pipeline from missing-person intake to human-verified resolution.
        </p>
      </div>

      {/* Live Connected Architecture Diagram */}
      <div className="ts-pipeline-diagram" aria-label="Data flow diagram">
        <div className="ts-pipe-node">
          <div className="ts-pipe-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <span className="ts-pipe-node-title">1. Case Intake</span>
          <span className="ts-pipe-node-sub">React + FastAPI</span>
        </div>

        <div className="ts-pipe-connector" />

        <div className="ts-pipe-node">
          <div className="ts-pipe-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <circle cx="12" cy="10" r="3" />
              <path d="M7 18c1-2.5 3-3.5 5-3.5s4 1 5 3.5" />
            </svg>
          </div>
          <span className="ts-pipe-node-title">2. Face Check</span>
          <span className="ts-pipe-node-sub">1-Face Rule</span>
        </div>

        <div className="ts-pipe-connector" />

        <div className="ts-pipe-node">
          <div className="ts-pipe-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <span className="ts-pipe-node-title">3. 512-D Match</span>
          <span className="ts-pipe-node-sub">Cosine Ranking</span>
        </div>

        <div className="ts-pipe-connector" />

        <div className="ts-pipe-node">
          <div className="ts-pipe-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <span className="ts-pipe-node-title">4. Human Review</span>
          <span className="ts-pipe-node-sub">Final Decision</span>
        </div>
      </div>

      <div className="steps-grid">
        {steps.map((step, idx) => (
          <div
            key={step.number}
            className={`step-card ${step.highlight ? 'step-card-highlight' : ''} reveal ${
              isVisible ? 'is-visible' : ''
            } reveal-delay-${idx + 1}`}
          >
            <div className="step-card-header">
              <span className="step-number">{step.number}</span>
              <span className="badge badge-accent">{step.badge}</span>
            </div>
            <h3 className="step-title">{step.title}</h3>
            <p className="step-description">{step.description}</p>
            {step.highlight && (
              <div className="step-notice">
                <strong>Safety Guarantee:</strong> Zero autonomous conclusions. Investigators
                retain 100% control over case status and verification.
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};