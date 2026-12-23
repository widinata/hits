import React, { useEffect, useState } from 'react';
import { AppStoreProvider, useAppStore } from './context/AppStore';
import { ThemeProvider } from './context/ThemeContext';
import { FloatingThemePanel } from './components/shared/FloatingThemePanel';
import { AuthGate } from './components/AuthGate';
import { StudentWorkspace } from './components/views/StudentWorkspace';
import { IndustryAdminWorkspace } from './components/views/IndustryAdminWorkspace';
import { TeacherWorkspace } from './components/views/TeacherWorkspace';
import { SuperAdminWorkspace } from './components/views/SuperAdminWorkspace';

const GoogleMapsQuotaBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handler = () => setVisible(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="alert"
      className="sticky top-0 z-[100] w-full bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 shadow-sm"
    >
      <p className="font-medium leading-snug">
        This app has temporarily run out of Google Maps API quota. Please try again later, or see{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-bold hover:text-amber-800"
        >
          Quota Exceeded guidance
        </a>{' '}
        for how to resolve it.
      </p>
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="px-2.5 py-1 rounded border border-amber-400 bg-white/70 hover:bg-white font-semibold cursor-pointer"
      >
        Tutup
      </button>
    </div>
  );
};

const RoleRouter: React.FC = () => {
  const { currentUser } = useAppStore();

  if (!currentUser) {
    return <AuthGate />;
  }

  switch (currentUser.role) {
    case 'siswa':
      return <StudentWorkspace />;
    case 'admin_industri':
      return <IndustryAdminWorkspace />;
    case 'guru':
      return <TeacherWorkspace />;
    case 'super_admin':
      return <SuperAdminWorkspace />;
    default:
      return <AuthGate />;
  }
};

const AppShellContent: React.FC = () => {
  const { currentUser } = useAppStore();
  return (
    <>
      <GoogleMapsQuotaBanner />
      <RoleRouter />
      <FloatingThemePanel hasBottomNav={Boolean(currentUser)} />
    </>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AppStoreProvider>
        <AppShellContent />
      </AppStoreProvider>
    </ThemeProvider>
  );
}
