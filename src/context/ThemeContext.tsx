import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeId = 'biru-elegan' | 'ceria' | 'hijau-modern';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  description: string;
  swatches: [string, string, string];
}

export const THEME_OPTIONS: ReadonlyArray<ThemeOption> = [
  {
    id: 'biru-elegan',
    label: 'Biru Elegan',
    description: 'Biru Navy (#112238), Emas (#C99A3B), Ivory (#FAF8F4)',
    swatches: ['#112238', '#C99A3B', '#FAF8F4'],
  },
  {
    id: 'ceria',
    label: 'Ceria',
    description: 'Deep Sea Green (#065247), Manhattan (#F4C194), Sea Nymph (#7AA4A0), Turbo (#EFE303), Christine (#E67B0F), Disco (#931C7A), Milano Red (#BE0E0C)',
    swatches: ['#065247', '#F4C194', '#E67B0F'],
  },
  {
    id: 'hijau-modern',
    label: 'Hijau Modern',
    description: 'Hijau Tua (#143D2B), Krem/Putih (#FAF7F0), Emas (#D4AF37)',
    swatches: ['#143D2B', '#D4AF37', '#FAF7F0'],
  },
];

const STORAGE_KEY = 'simapraktik_theme';

function isValidTheme(val: string | null): val is ThemeId {
  return val === 'biru-elegan' || val === 'ceria' || val === 'hijau-modern';
}

function readStoredTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isValidTheme(saved)) return saved;
    if (saved === 'hits') return 'biru-elegan';
    if (saved === 'skensaba') return 'ceria';
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'biru-elegan';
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
