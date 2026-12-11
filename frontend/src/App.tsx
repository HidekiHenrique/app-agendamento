import { useState } from 'react';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { SchedulePage } from './pages/SchedulePage';
import { TreatmentsPage } from './pages/TreatmentsPage';
import { ClientsPage } from './pages/ClientsPage';
import { BookAppointmentPage } from './pages/BookAppointmentPage';
import { MyAppointmentsPage } from './pages/MyAppointmentsPage';
import { HistoryPage } from './pages/HistoryPage';
import { StatementPage } from './pages/StatementPage';
import { BrandHeader } from './components/BrandHeader';
import { FeedbackProvider } from './components/Feedback';

type AdminTab = 'schedule' | 'history' | 'statement' | 'treatments' | 'clients';
type ClientTab = 'book' | 'my-appointments';

/** Layout comum: barra superior, abas e conteúdo. */
function AppShell<Tab extends string>({
  subtitle,
  greeting,
  tabs,
  activeTab,
  onTabChange,
  children,
}: {
  subtitle: string;
  greeting: ReactNode;
  tabs: { id: Tab; label: string }[];
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  children: ReactNode;
}) {
  const { logout } = useAuth();

  return (
    <div style={styles.appLayout}>
      <header style={styles.topBar}>
        <BrandHeader compact subtitle={subtitle} />
        <div style={styles.topBarRight}>
          {greeting}
          <button onClick={logout} className="btn btn-secondary" style={styles.logoutButton}>
            Sair
          </button>
        </div>
      </header>

      <nav style={styles.nav}>
        {tabs.map((tab) => (
          <button key={tab.id} onClick={() => onTabChange(tab.id)} style={styles.navPill(activeTab === tab.id)}>
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="container">{children}</main>
    </div>
  );
}

function AdminApp() {
  const [tab, setTab] = useState<AdminTab>('schedule');
  const { user } = useAuth();

  return (
    <AppShell
      subtitle="Painel da Administradora"
      greeting={<span style={styles.userEmail}>{user?.email}</span>}
      tabs={[
        { id: 'schedule', label: 'Agenda' },
        { id: 'history', label: 'Histórico' },
        { id: 'statement', label: 'Extrato' },
        { id: 'treatments', label: 'Serviços' },
        { id: 'clients', label: 'Clientes' },
      ]}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'schedule' && <SchedulePage />}
      {tab === 'history' && <HistoryPage />}
      {tab === 'statement' && <StatementPage />}
      {tab === 'treatments' && <TreatmentsPage />}
      {tab === 'clients' && <ClientsPage />}
    </AppShell>
  );
}

function ClientApp() {
  const [tab, setTab] = useState<ClientTab>('book');
  const { user } = useAuth();

  return (
    <AppShell
      subtitle="Estética & Bem-Estar"
      greeting={
        <span style={styles.userName}>
          Olá, <strong>{user?.name?.split(' ')[0] || 'Cliente'}</strong>
        </span>
      }
      tabs={[
        { id: 'book', label: 'Agendar Horário' },
        { id: 'my-appointments', label: 'Meus Agendamentos' },
      ]}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'book' ? (
        <BookAppointmentPage onBooked={() => setTab('my-appointments')} />
      ) : (
        <MyAppointmentsPage onNewAppointment={() => setTab('book')} />
      )}
    </AppShell>
  );
}

function Content() {
  const { loggedIn, role } = useAuth();
  const [authScreen, setAuthScreen] = useState<'login' | 'signup'>('login');

  if (!loggedIn) {
    return authScreen === 'signup' ? (
      <SignupPage onGoToLogin={() => setAuthScreen('login')} />
    ) : (
      <LoginPage onGoToSignup={() => setAuthScreen('signup')} />
    );
  }

  return role === 'admin' ? <AdminApp /> : <ClientApp />;
}

function App() {
  return (
    <AuthProvider>
      <FeedbackProvider>
        <Content />
      </FeedbackProvider>
    </AuthProvider>
  );
}

const styles = {
  appLayout: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column' as const,
    backgroundColor: 'var(--color-bg)',
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.85rem 1.25rem',
    background: '#FFFFFF',
    borderBottom: '1px solid var(--color-border)',
    position: 'sticky' as const,
    top: 0,
    zIndex: 100,
    boxShadow: '0 1px 4px rgba(0,0,0,0.02)',
  },
  topBarRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  userName: {
    fontSize: '0.85rem',
    color: 'var(--color-text-secondary)',
  },
  userEmail: {
    fontSize: '0.8rem',
    color: 'var(--color-text-muted)',
    display: 'none',
    '@media (min-width: 500px)': {
      display: 'inline',
    },
  },
  logoutButton: {
    padding: '0.4rem 0.8rem',
    fontSize: '0.8rem',
  },
  nav: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '0.5rem',
    justifyContent: 'center',
    padding: '1rem 0.75rem 0.5rem',
    borderBottom: '1px solid var(--color-border-subtle)',
    background: '#FFFFFF',
  },
  navPill: (active: boolean) => ({
    border: 'none',
    background: active ? 'var(--color-primary)' : 'var(--color-surface)',
    color: active ? '#FFFFFF' : 'var(--color-text-secondary)',
    padding: '0.55rem 1.15rem',
    borderRadius: 'var(--radius-full)',
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontWeight: active ? 600 : 500,
    transition: 'var(--transition)',
    boxShadow: active ? 'var(--shadow-primary)' : 'none',
    fontFamily: 'var(--font-family)',
  }),
};

export default App;
