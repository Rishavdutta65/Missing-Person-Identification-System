import React from 'react';

export const WorkflowSection: React.FC = () => {
  const steps = [
    {
      number: '01',
      title: 'Incident Intake & Dossier Creation',
      description:
        'Citizens or reporting officers lodge a missing person report with physical traits, last seen location, and reference photos stored in private encrypted storage.',
      badge: 'Data Intake',
    },
    {
      number: '02',
      title: 'AI Facial Feature Extraction',
      description:
        'The dedicated AI service detects face geometry, normalizes angle and illumination variations, and computes high-dimensional vector embeddings.',
      badge: 'Deep Learning',
    },
    {
      number: '03',
      title: 'Candidate Match Discovery',
      description:
        'Surveillance feeds, CCTV snapshots, and community sightings are scored against active profiles. Matches above threshold are queued as potential candidates.',
      badge: 'Vector Search',
    },
    {
      number: '04',
      title: 'Mandatory Human Verification',
      description:
        'Crucial safeguard: AI never closes cases autonomously. Assigned lead investigators inspect the similarity metrics, cross-examine physical features, and authorize field actions.',
      badge: 'Investigator Review',
      highlight: true,
    },
  ];

  return (
    <section id="workflow" className="section workflow-section">
      <div className="section-header">
        <span className="section-tag">How It Works</span>
        <h2 className="section-title">End-to-End Investigation Workflow</h2>
        <p className="section-subtitle">
          Designed from the ground up for speed, transparency, and strict evidentiary integrity.
        </p>
      </div>

      <div className="steps-grid">
        {steps.map((step) => (
          <div key={step.number} className={`step-card ${step.highlight ? 'step-card-highlight' : ''}`}>
            <div className="step-card-header">
              <span className="step-number">{step.number}</span>
              <span className="badge badge-secondary">{step.badge}</span>
            </div>
            <h3 className="step-title">{step.title}</h3>
            <p className="step-description">{step.description}</p>
            {step.highlight && (
              <div className="step-notice">
                <strong>Safety Guarantee:</strong> Zero autonomous conclusions. Human decision-makers retain 100% control over case status.
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};
