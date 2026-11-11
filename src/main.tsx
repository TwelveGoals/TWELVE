import '@/shared/lib/zod';
import '@/styles/fonts';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/shared/lib/i18n';
import { applyTheme, readStoredTheme } from '@/shared/lib/theme';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';

// Before the first render, so a saved light or dark choice shows without a flash.
applyTheme(readStoredTheme(), 'profile');

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
