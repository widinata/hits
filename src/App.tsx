import React from 'react';
import { AppStoreProvider, useAppStore } from './context/AppStore';
import { ThemeProvider } from './context/ThemeContext';
import { AuthGate } from './components/AuthGate';
import { StudentWorkspace } from './components/views/StudentWorkspace';
import { IndustryAdminWorkspace } from './components/views/IndustryAdminWorkspace';
import { TeacherWorkspace } from './components/views/TeacherWorkspace';
import { SuperAdminWorkspace } from './components/views/SuperAdminWorkspace';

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

export default function App() {
  return (
    <ThemeProvider>
      <AppStoreProvider>
        <RoleRouter />
      </AppStoreProvider>
    </ThemeProvider>
  );
}
