import { useState } from 'react';
import type { ModalType } from './types';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { WorkflowSection } from './components/WorkflowSection';
import { HumanOversightBanner } from './components/HumanOversightBanner';
import { FeaturesSection } from './components/FeaturesSection';
import { Footer } from './components/Footer';
import { SignInModal } from './components/modals/SignInModal';
import { RegisterModal } from './components/modals/RegisterModal';
import { TrackCaseModal } from './components/modals/TrackCaseModal';
import './App.css';

function App() {
  const [activeModal, setActiveModal] = useState<ModalType>(null);

  return (
    <div className="app-layout">
      {/* Top Navigation */}
      <Navbar onOpenModal={(type) => setActiveModal(type)} />

      {/* Main Content Area */}
      <main id="main-content">
        <Hero onOpenModal={(type) => setActiveModal(type)} />
        <HumanOversightBanner />
        <WorkflowSection />
        <FeaturesSection />
      </main>

      {/* Footer */}
      <Footer onOpenModal={(type) => setActiveModal(type)} />

      {/* Modals */}
      <SignInModal
        isOpen={activeModal === 'signin'}
        onClose={() => setActiveModal(null)}
        onSwitchToRegister={() => setActiveModal('register')}
      />

      <RegisterModal
        isOpen={activeModal === 'register'}
        onClose={() => setActiveModal(null)}
        onSwitchToSignIn={() => setActiveModal('signin')}
      />

      <TrackCaseModal
        isOpen={activeModal === 'track'}
        onClose={() => setActiveModal(null)}
      />
    </div>
  );
}

export default App;
