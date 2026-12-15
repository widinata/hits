import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeId = 'hits' | 'skensaba';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  shortLabel: string;
  description: string;
  logoSrc: string;
  swatches: [string, string, string];
}

export const THEME_OPTIONS: ReadonlyArray<ThemeOption> = [
  {
    id: 'hits',
    label: 'Tema HITS',
    shortLabel: 'HITS',
    description: 'Navy Elegan (#112238), Emas Filigree (#C99A3B), Ivory (#FAF8F4) — dari Logo HITS',
    logoSrc: '/assets/aistudio/eANRf_56812b56.jpg',
    swatches: ['#112238', '#C99A3B', '#FAF8F4'],
  },
  {
    id: 'skensaba',
    label: 'Tema SMKN 1',
    shortLabel: 'SMKN 1',
    description: 'Hijau Daun (#2D6A23 / #6FB83F), Oranye Pita (#E86A17), Kuning Padi (#EAB308) — dari Logo SMKN 1',
    logoSrc: '/assets/aistudio/logo_skensa1_f771e6f2.png',
    swatches: ['#2D6A23', '#6FB83F', '#E86A17'],
  },
];

const STORAGE_KEY = 'simapraktik_theme';

function isValidTheme(val: string | null): val is ThemeId {
  return val === 'hits' || val === 'skensaba';
}

function readStoredTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isValidTheme(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'hits';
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
