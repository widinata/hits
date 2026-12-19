import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  registerSW({ immediate: true });

  const dispatchQuotaBanner = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };

  (window as any).gm_authFailure = () => {
    dispatchQuotaBanner();
  };

  const originalConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      const joined = args.map((a) => (typeof a === 'string' ? a : '')).join(' ');
      if (
        joined.includes('OverQuotaMapError') ||
        joined.includes('QuotaExceededError') ||
        joined.includes('RESOURCE_EXHAUSTED')
      ) {
        dispatchQuotaBanner();
      }
    } catch {
      // Ignore inspection errors
    }
    originalConsoleError(...args);
  };
}

createRoot(document.getElementById('root')!).render(<App />);
