import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeId = 'asli' | 'lembut' | 'ceria';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  description: string;
  swatches: [string, string, string];
}

export const THEME_OPTIONS: ReadonlyArray<ThemeOption> = [
  {
    id: 'asli',
    label: 'Asli',
    description: 'Biru Navy & Emas Klasik',
    swatches: ['#112238', '#C99A3B', '#FAF8F4'],
  },
  {
    id: 'lembut',
    label: 'Lembut',
    description: 'Hijau Sage Pastel & Linen',
    swatches: ['#2B463C', '#74A892', '#F3F6F4'],
  },
  {
    id: 'ceria',
    label: 'Ceria',
    description: 'Biru Laut Cerah & Kuning Hangat',
    swatches: ['#0F4C81', '#FFB703', '#FFFBF2'],
  },
];

const STORAGE_KEY = 'simapraktik_theme';

function isValidTheme(val: string | null): val is ThemeId {
  return val === 'asli' || val === 'lembut' || val === 'ceria';
}

function readStoredTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isValidTheme(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'asli';
}

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setThemeState] = useState<ThemeId>(() => readStoredTheme());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const setTheme = (next: ThemeId) => {
    if (isValidTheme(next)) {
      setThemeState(next);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
