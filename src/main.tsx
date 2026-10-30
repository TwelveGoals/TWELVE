import '@/shared/lib/zod';
import '@/styles/fonts';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/shared/lib/i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
