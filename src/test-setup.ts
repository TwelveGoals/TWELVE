import '@testing-library/jest-dom/vitest';
import i18n from '@/shared/lib/i18n';

// Tests run in English unless a test switches language itself.
await i18n.changeLanguage('en');
