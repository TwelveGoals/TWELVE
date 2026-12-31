import '@/shared/lib/zod';
import '@/styles/fonts';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/shared/lib/i18n';
import { applyTheme, readStoredTheme } from '@/shared/lib/theme';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { reactErrorHandler, startMonitoring } from '@/shared/lib/monitoring';
import { listenForInstall } from '@/features/install/install';

// Error reports, production only (#105). First, so errors during start-up are caught too.
const monitoring = startMonitoring();

// Before the first render, so a saved light or dark choice shows without a flash.
applyTheme(readStoredTheme(), 'profile');

// Android's install dialog is offered once, early: caught before the first render (31.12).
listenForInstall();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

createRoot(
  rootElement,
  monitoring
    ? {
        onUncaughtError: reactErrorHandler(),
        onCaughtError: reactErrorHandler(),
        onRecoverableError: reactErrorHandler(),
      }
    : undefined,
).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
