import React from 'react';
import { BrandLogo } from './BrandLogo';

const CURRENT_YEAR = new Date().getFullYear();

export const Footer: React.FC = () => {
  return (
    <footer className="ts-footer">
      <div className="ts-footer-inner">
        <BrandLogo />

        <p className="ts-footer-note">
          <strong>Advisory Notice:</strong> TraceSight is an AI-assisted missing-person
          identification prototype. Similarity scores are ranking signals only and always require
          human investigative verification.
        </p>

        <div className="ts-footer-copy">
          &copy; {CURRENT_YEAR} TraceSight &bull; MPID Major Project
        </div>
      </div>
    </footer>
  );
};