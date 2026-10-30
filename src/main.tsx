import '@/styles/fonts';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/shared/lib/i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { z } from 'zod';
import { App } from '@/app/App';

// Our CSP blocks eval (#25). Without this, zod probes it with new Function and every page
// reports a violation, although zod would fall back anyway.
z.config({ jitless: true });

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
