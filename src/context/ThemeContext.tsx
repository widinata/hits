import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeId =
  | 'tropical-serenity'
  | 'emerald-highlands'
  | 'heritage-soul'
  | 'hidden-gem-village'
  | 'adventure-adrenaline'
  | 'luxury-wellness';

export type BorderRadiusMode = 'sharp' | 'medium' | 'round';

export interface ThemeHexTokens {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
}

export interface ThemeOption {
  id: ThemeId;
  label: string;
  description: string;
  isDark?: boolean;
  displayFont: string;
  bodyFont: string;
  swatches: [string, string, string, string];
  hex: ThemeHexTokens;
}

export const THEME_OPTIONS: ReadonlyArray<ThemeOption> = [
  {
    id: 'tropical-serenity',
    label: 'Tropical Serenity',
    description: 'Beach / Ocean',
    displayFont: 'Plus Jakarta Sans',
    bodyFont: 'Plus Jakarta Sans',
    swatches: ['#0B4F6C', '#145C9E', '#E07A5F', '#F5EFE6'],
    hex: {
      primary: '#0B4F6C',
      secondary: '#145C9E',
      accent: '#E07A5F',
      background: '#F5EFE6',
      text: '#0E2433',
    },
  },
  {
    id: 'emerald-highlands',
    label: 'Emerald Highlands',
    description: 'Terraces / Mountains',
    displayFont: 'Playfair Display',
    bodyFont: 'Inter',
    swatches: ['#1B4332', '#52796F', '#6C584C', '#F8F9F4'],
    hex: {
      primary: '#1B4332',
      secondary: '#52796F',
      accent: '#6C584C',
      background: '#F8F9F4',
      text: '#162920',
    },
  },
  {
    id: 'heritage-soul',
    label: 'Heritage & Soul',
    description: 'Culture',
    displayFont: 'Cormorant Garamond',
    bodyFont: 'Inter',
    swatches: ['#9E2A2B', '#C9A227', '#2B2D42', '#FAF6F0'],
    hex: {
      primary: '#9E2A2B',
      secondary: '#2B2D42',
      accent: '#C9A227',
      background: '#FAF6F0',
      text: '#2B2D42',
    },
  },
  {
    id: 'hidden-gem-village',
    label: 'Hidden Gem Village',
    description: 'Earth Tones',
    displayFont: 'Lora',
    bodyFont: 'DM Sans',
    swatches: ['#5C4033', '#8C6A4A', '#D9A05B', '#F7F3EE'],
    hex: {
      primary: '#5C4033',
      secondary: '#8C6A4A',
      accent: '#D9A05B',
      background: '#F7F3EE',
      text: '#3A2820',
    },
  },
  {
    id: 'adventure-adrenaline',
    label: 'Adventure & Adrenaline',
    description: 'Dark Mode',
    isDark: true,
    displayFont: 'Montserrat',
    bodyFont: 'Montserrat',
    swatches: ['#121212', '#1F1F1F', '#FF6B00', '#FFFFFF'],
    hex: {
      primary: '#121212',
      secondary: '#1F1F1F',
      accent: '#FF6B00',
      background: '#121212',
      text: '#FFFFFF',
    },
  },
  {
    id: 'luxury-wellness',
    label: 'Luxury Wellness',
    description: 'Minimalist',
    displayFont: 'Cormorant Garamond',
    bodyFont: 'Plus Jakarta Sans',
    swatches: ['#2C2C2C', '#8E8A82', '#C5B9A5', '#FCFAF8'],
    hex: {
      primary: '#2C2C2C',
      secondary: '#8E8A82',
      accent: '#C5B9A5',
      background: '#FCFAF8',
      text: '#2C2C2C',
    },
  },
];

export const RADIUS_OPTIONS: ReadonlyArray<{
  id: BorderRadiusMode;
  label: string;
}> = [
  { id: 'sharp', label: 'Sharp' },
  { id: 'medium', label: 'Medium' },
  { id: 'round', label: 'Round' },
];

const THEME_STORAGE_KEY = 'simapraktik_theme';
const RADIUS_STORAGE_KEY = 'simapraktik_radius';

function isValidTheme(val: string | null): val is ThemeId {
  return THEME_OPTIONS.some((opt) => opt.id === val);
}

function isValidRadius(val: string | null): val is BorderRadiusMode {
  return val === 'sharp' || val === 'medium' || val === 'round';
}

function readStoredTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidTheme(saved)) return saved;
    if (saved === 'biru-elegan' || saved === 'hits') return 'tropical-serenity';
    if (saved === 'ceria' || saved === 'skensaba') return 'heritage-soul';
    if (saved === 'hijau-modern') return 'emerald-highlands';
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'tropical-serenity';
}

function readStoredRadius(): BorderRadiusMode {
  try {
    const saved = window.localStorage.getItem(RADIUS_STORAGE_KEY);
    if (isValidRadius(saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'medium';
}

interface ThemeContextValue {
  theme: ThemeId;
  activeTheme: ThemeOption;
  setTheme: (next: ThemeId) => void;
  radius: BorderRadiusMode;
  setRadius: (next: BorderRadiusMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setThemeState] = useState<ThemeId>(() => readStoredTheme());
  const [radius, setRadiusState] = useState<BorderRadiusMode>(() => readStoredRadius());

  const activeTheme =
    THEME_OPTIONS.find((opt) => opt.id === theme) ?? THEME_OPTIONS[0];

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-color-scheme', activeTheme.isDark ? 'dark' : 'light');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', activeTheme.hex.primary);
    }
  }, [theme, activeTheme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-radius', radius);
    try {
      window.localStorage.setItem(RADIUS_STORAGE_KEY, radius);
    } catch {
      // Ignore storage write errors
    }
  }, [radius]);

  const setTheme = (next: ThemeId) => {
    if (isValidTheme(next)) {
      setThemeState(next);
    }
  };

  const setRadius = (next: BorderRadiusMode) => {
    if (isValidRadius(next)) {
      setRadiusState(next);
    }
  };

  return (
    <ThemeContext.Provider
      value={{ theme, activeTheme, setTheme, radius, setRadius }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
