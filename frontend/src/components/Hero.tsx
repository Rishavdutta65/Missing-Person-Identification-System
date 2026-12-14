import React from 'react';

export const Hero: React.FC = () => {
  return (
    <section className="ts-hero">
      <div className="ts-hero-grid">
        <div className="ts-hero-left">
          <div className="ts-status-pill">
            <span className="ts-pulse-dot" />
            <span>InsightFace 512-D Vectors &bull; Mandatory Human Verification</span>
          </div>

          <h1 className="ts-hero-title">
            Locate the Missing. <span className="gradient-text">Empower Investigators.</span>
          </h1>

          <p className="ts-hero-desc">
            TraceSight is an AI-assisted missing-person identification platform built for
            authorized investigators. Reference photographs are converted into 512-dimensional
            facial embeddings to rank potential candidates fast—while keeping human officers in
            100% control of every verification decision.
          </p>

          <div className="ts-hero-metrics">
            <div className="ts-metric-box">
              <span className="ts-metric-val">512-D</span>
              <span className="ts-metric-lbl">Facial Embedding Vector</span>
            </div>
            <div className="ts-metric-box">
              <span className="ts-metric-val">100%</span>
              <span className="ts-metric-lbl">Human-Reviewed Matches</span>
            </div>
            <div className="ts-metric-box">
              <span className="ts-metric-val">Private</span>
              <span className="ts-metric-lbl">Encrypted Photo Vault</span>
            </div>
          </div>

          <a href="#workflow" className="ts-scroll-cue">
            <span>Explore How the Pipeline Works</span>
            <span aria-hidden="true">&darr;</span>
          </a>
        </div>

        {/* Live Animated Biometric HUD Graphic */}
        <div className="ts-hud-card" aria-label="Live biometric workflow visualization">
          <div className="ts-hud-topbar">
            <span>Biometric Analysis Engine</span>
            <span className="ts-hud-live">
              <span className="ts-pulse-dot" />
              buffalo_l Active
            </span>
          </div>

          <div className="ts-scanner-viewport">
            <div className="ts-scan-line" />
            <svg width="160" height="160" viewBox="0 0 160 160" fill="none" aria-hidden="true">
              {/* Target Corners */}
              <path
                d="M18 40V18H40M120 18H142V40M142 120V142H120M40 142H18V120"
                stroke="#22d3ee"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* Stylized Face Mesh Nodes */}
              <ellipse
                cx="80"
                cy="78"
                rx="34"
                ry="44"
                stroke="#6366f1"
                strokeWidth="1.6"
                strokeDasharray="4 4"
              />
              <path
                d="M54 68C61 63 68 63 72 68M88 68C92 63 99 63 106 68M80 70V88M70 100C76 104 84 104 90 100"
                stroke="#67e8f9"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="64" cy="68" r="2.5" fill="#22d3ee" />
              <circle cx="96" cy="68" r="2.5" fill="#22d3ee" />
              <circle cx="80" cy="88" r="2.5" fill="#a78bfa" />
              <circle cx="70" cy="100" r="2" fill="#22d3ee" />
              <circle cx="90" cy="100" r="2" fill="#22d3ee" />
            </svg>
          </div>

          <div className="ts-hud-telemetry">
            <span>FACES: 1 VALID</span>
            <span>NORM: L2 UNIT</span>
            <span>RANKING SIGNAL</span>
          </div>

          <div className="ts-hud-bars">
            <div className="ts-hud-bar-row">
              <div className="ts-hud-bar-head">
                <span>Candidate Rank #1 (Sample Case)</span>
                <strong>0.8140</strong>
              </div>
              <div className="ts-progress-track">
                <div className="ts-progress-fill-high" />
              </div>
            </div>

            <div className="ts-hud-bar-row">
              <div className="ts-hud-bar-head">
                <span>Unrelated Profile Comparison</span>
                <span>0.1420</span>
              </div>
              <div className="ts-progress-track">
                <div className="ts-progress-fill-low" />
              </div>
            </div>
          </div>

          <div className="ts-hud-footer-note">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
            <span>Advisory signal only — human investigator verification required</span>
          </div>
        </div>
      </div>
    </section>
  );
};