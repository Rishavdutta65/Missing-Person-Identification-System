import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import type { ApprovedUser, ModalType, UserRole } from './types';
import { BrandLogo } from './components/BrandLogo';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { WorkflowSection } from './components/WorkflowSection';
import { HumanOversightBanner } from './components/HumanOversightBanner';
import { FeaturesSection } from './components/FeaturesSection';
import { Footer } from './components/Footer';
import { CaseRegistration } from './components/CaseRegistration';
import { InvestigationMatcher } from './components/InvestigationMatcher';
import { ProfileSettings } from './components/ProfileSettings';
import { AdminPanel } from './components/AdminPanel';
import { ArchivedCasesPanel } from './components/ArchivedCasesPanel';
import { SignInModal } from './components/modals/SignInModal';
import { RegisterModal } from './components/modals/RegisterModal';
import { TrackCaseModal } from './components/modals/TrackCaseModal';
import './App.css';
import './styles/landing.css';
import './styles/dashboard.css';

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '');

type WorkspaceTab = 'cases' | 'investigate' | 'profile' | 'admin' | 'archived';

const TAB_META: Record<WorkspaceTab, { title: string; subtitle: string }> = {
  cases: {
    title: 'Case Management',
    subtitle: 'Register new missing-person cases, inspect full records, update status, or archive.',
  },
  investigate: {
    title: 'Investigation & AI Matching',
    subtitle: 'Upload an investigation photograph, rank candidates, and record human review.',
  },
  profile: {
    title: 'Profile & Account Security',
    subtitle: 'Manage your investigator profile details and update your account password.',
  },
  admin: {
    title: 'Admin Control Panel',
    subtitle: 'Inspect identity proofs, approve or reject personnel requests, and manage roles.',
  },
  archived: {
    title: 'Archived Cases Vault',
    subtitle: 'Inspect deleted case snapshots, restore records to active, or purge permanently.',
  },
};

function getInitials(name: string | null, email: string | null): string {
  const source = (name || email || 'TS').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function App() {
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [approvedUser, setApprovedUser] = useState<ApprovedUser | null>(null);
  const [portalMode, setPortalMode] = useState<UserRole>('authorized_user');
  const [showWorkspace, setShowWorkspace] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('cases');

  const [kpiStats, setKpiStats] = useState<{
    openCases: number | null;
    totalCases: number | null;
    investigations: number | null;
    pendingApprovals: number | null;
  }>({
    openCases: null,
    totalCases: null,
    investigations: null,
    pendingApprovals: null,
  });

  // Restore existing Supabase session on page refresh if backend approves it
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      try {
        const response = await fetch(`${backendUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!response.ok) {
          await supabase.auth.signOut();
          return;
        }
        const profile = (await response.json()) as ApprovedUser;
        if (active) {
          setApprovedUser(profile);
          setPortalMode(profile.role === 'admin' ? 'admin' : 'authorized_user');
          setShowWorkspace(true);
        }
      } catch {
        // Backend may not be running yet on initial load; leave user on landing page
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const isAdminSession =
    approvedUser?.role === 'admin' && portalMode === 'admin';

  // Fetch live KPI overview whenever dashboard is active or tab switches
  useEffect(() => {
    if (!approvedUser || !showWorkspace) return;
    let active = true;

    async function loadKpis() {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (!accessToken) return;

      try {
        const headers = { Authorization: `Bearer ${accessToken}` };
        const [casesRes, invRes, adminRes] = await Promise.all([
          fetch(`${backendUrl}/api/cases`, { headers }),
          fetch(`${backendUrl}/api/investigations`, { headers }),
          isAdminSession
            ? fetch(`${backendUrl}/api/admin/registrations`, { headers })
            : Promise.resolve(null),
        ]);

        const casesData = casesRes.ok ? await casesRes.json().catch(() => null) : null;
        const invData = invRes.ok ? await invRes.json().catch(() => null) : null;
        const adminData =
          adminRes && adminRes.ok ? await adminRes.json().catch(() => null) : null;

        if (!active) return;

        const openCount = Array.isArray(casesData)
          ? casesData.filter((c: { status?: string }) =>
              ['active', 'pending', 'under_review'].includes(c.status || '')
            ).length
          : null;

        const pendingCount = Array.isArray(adminData)
          ? adminData.filter(
              (u: { approval_status?: string }) => u.approval_status === 'pending'
            ).length
          : null;

        setKpiStats({
          openCases: openCount,
          totalCases: Array.isArray(casesData) ? casesData.length : null,
          investigations: Array.isArray(invData) ? invData.length : null,
          pendingApprovals: pendingCount,
        });
      } catch {
        // Keep previous stats gracefully
      }
    }

    loadKpis();
    return () => {
      active = false;
    };
  }, [approvedUser, showWorkspace, workspaceTab, isAdminSession]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    setApprovedUser(null);
    setPortalMode('authorized_user');
    setShowWorkspace(false);
    setWorkspaceTab('cases');
  }

  return (
    <div className="app-layout">
      {approvedUser && showWorkspace ? (
        <div className="ts-dashboard-shell">
          {/* Left Command Sidebar */}
          <aside className="ts-sidebar">
            <div className="ts-sidebar-top">
              <div className="ts-sidebar-brand">
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowWorkspace(false);
                  }}
                >
                  <BrandLogo />
                </a>
              </div>

              <div className="ts-sidebar-user">
                <div className="ts-avatar">
                  {getInitials(approvedUser.full_name, approvedUser.email)}
                </div>
                <div className="ts-user-meta">
                  <span className="ts-user-name">
                    {approvedUser.full_name || approvedUser.email || 'Investigator'}
                  </span>
                  <span className="ts-user-role">
                    {isAdminSession ? 'System Admin' : 'Authorized User'}
                  </span>
                </div>
              </div>

              <nav className="ts-sidebar-nav" aria-label="Dashboard Navigation">
                <div className="ts-nav-group-label">Investigator Tools</div>

                <button
                  type="button"
                  className={`ts-nav-item ${workspaceTab === 'cases' ? 'active' : ''}`}
                  onClick={() => setWorkspaceTab('cases')}
                >
                  <span className="ts-nav-item-left">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    <span>Case Management</span>
                  </span>
                </button>

                <button
                  type="button"
                  className={`ts-nav-item ${workspaceTab === 'investigate' ? 'active' : ''}`}
                  onClick={() => setWorkspaceTab('investigate')}
                >
                  <span className="ts-nav-item-left">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <span>Investigation &amp; Match</span>
                  </span>
                </button>

                <button
                  type="button"
                  className={`ts-nav-item ${workspaceTab === 'profile' ? 'active' : ''}`}
                  onClick={() => setWorkspaceTab('profile')}
                >
                  <span className="ts-nav-item-left">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <span>Profile &amp; Password</span>
                  </span>
                </button>

                {isAdminSession && (
                  <>
                    <div className="ts-nav-group-label" style={{ marginTop: '0.65rem' }}>
                      Administration
                    </div>

                    <button
                      type="button"
                      className={`ts-nav-item ${workspaceTab === 'admin' ? 'active' : ''}`}
                      onClick={() => setWorkspaceTab('admin')}
                    >
                      <span className="ts-nav-item-left">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                        <span>Approvals &amp; Users</span>
                      </span>
                      {kpiStats.pendingApprovals !== null && kpiStats.pendingApprovals > 0 && (
                        <span className="ts-nav-count">{kpiStats.pendingApprovals}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      className={`ts-nav-item ${workspaceTab === 'archived' ? 'active' : ''}`}
                      onClick={() => setWorkspaceTab('archived')}
                    >
                      <span className="ts-nav-item-left">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="21 8 21 21 3 21 3 8" />
                          <rect x="1" y="3" width="22" height="5" />
                        </svg>
                        <span>Archived Cases</span>
                      </span>
                    </button>
                  </>
                )}
              </nav>
            </div>

            <div className="ts-sidebar-bottom">
              <div className="ts-engine-pill">
                <span className="ts-pulse-dot" />
                <span>AI Engine: buffalo_l 512-D</span>
              </div>

              <button
                type="button"
                className="btn btn-outline btn-sm btn-block"
                onClick={() => setShowWorkspace(false)}
              >
                Public Landing Page
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm btn-block"
                onClick={handleSignOut}
              >
                Sign Out
              </button>
            </div>
          </aside>

          {/* Main Command Workspace */}
          <main className="ts-main-workspace">
            <header className="ts-command-header">
              <div>
                <h1 className="ts-command-title">{TAB_META[workspaceTab].title}</h1>
                <p className="ts-command-subtitle">{TAB_META[workspaceTab].subtitle}</p>
              </div>
              <span className="badge badge-accent">
                {isAdminSession ? 'Full Admin Control' : 'Human-Verified Mode'}
              </span>
            </header>

            {/* Live KPI Strip */}
            <div className="ts-kpi-grid">
              <div className="ts-kpi-card">
                <span className="ts-kpi-label">Open Cases</span>
                <span className="ts-kpi-value">
                  {kpiStats.openCases !== null ? kpiStats.openCases : '—'}
                </span>
                <span className="ts-kpi-hint">Active, pending &amp; under review</span>
              </div>

              <div className="ts-kpi-card">
                <span className="ts-kpi-label">Total Active/Closed</span>
                <span className="ts-kpi-value">
                  {kpiStats.totalCases !== null ? kpiStats.totalCases : '—'}
                </span>
                <span className="ts-kpi-hint">Excluding archived vault</span>
              </div>

              <div className="ts-kpi-card">
                <span className="ts-kpi-label">Investigations Run</span>
                <span className="ts-kpi-value">
                  {kpiStats.investigations !== null ? kpiStats.investigations : '—'}
                </span>
                <span className="ts-kpi-hint">Recent AI similarity searches</span>
              </div>

              {isAdminSession ? (
                <div className="ts-kpi-card">
                  <span className="ts-kpi-label">Pending Approvals</span>
                  <span className="ts-kpi-value">
                    {kpiStats.pendingApprovals !== null ? kpiStats.pendingApprovals : '—'}
                  </span>
                  <span className="ts-kpi-hint">Awaiting Admin verification</span>
                </div>
              ) : (
                <div className="ts-kpi-card">
                  <span className="ts-kpi-label">Account Status</span>
                  <span className="ts-kpi-value" style={{ fontSize: '1.25rem', color: '#34d399' }}>
                    Approved
                  </span>
                  <span className="ts-kpi-hint">Private storage access active</span>
                </div>
              )}
            </div>

            {/* Animated Active Panel */}
            <div key={workspaceTab} className="ts-panel-stage">
              {workspaceTab === 'cases' && (
                <CaseRegistration
                  user={approvedUser}
                  onBackHome={() => setShowWorkspace(false)}
                  onSignOut={handleSignOut}
                />
              )}

              {workspaceTab === 'investigate' && (
                <InvestigationMatcher
                  user={approvedUser}
                  onBackHome={() => setShowWorkspace(false)}
                  onSignOut={handleSignOut}
                />
              )}

              {workspaceTab === 'profile' && (
                <ProfileSettings
                  user={approvedUser}
                  onProfileUpdated={(updated) => setApprovedUser(updated)}
                  onBackHome={() => setShowWorkspace(false)}
                  onSignOut={handleSignOut}
                />
              )}

              {workspaceTab === 'admin' && isAdminSession && (
                <AdminPanel
                  user={approvedUser}
                  onBackHome={() => setShowWorkspace(false)}
                  onSignOut={handleSignOut}
                />
              )}

              {workspaceTab === 'archived' && isAdminSession && (
                <ArchivedCasesPanel
                  user={approvedUser}
                  onBackHome={() => setShowWorkspace(false)}
                  onSignOut={handleSignOut}
                />
              )}
            </div>
          </main>
        </div>
      ) : (
        <>
          <Navbar
            onOpenModal={(type) => setActiveModal(type)}
            user={approvedUser}
            showingWorkspace={showWorkspace}
            onToggleWorkspace={() => setShowWorkspace((prev) => !prev)}
            onSignOut={handleSignOut}
          />

          <main id="main-content">
            <Hero />
            <HumanOversightBanner />
            <WorkflowSection />
            <FeaturesSection />
          </main>

          <Footer />
        </>
      )}

      <SignInModal
        isOpen={activeModal === 'signin'}
        onClose={() => setActiveModal(null)}
        onSwitchToRegister={() => setActiveModal('register')}
        onAuthSuccess={(user, selectedRole) => {
          setApprovedUser(user);
          setPortalMode(selectedRole);
          setWorkspaceTab(selectedRole === 'admin' ? 'admin' : 'cases');
          setShowWorkspace(true);
        }}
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