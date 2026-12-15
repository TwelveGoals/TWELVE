import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '@/locales/en.json';
import heFemale from '@/locales/gender/he.female.json';
import heMale from '@/locales/gender/he.male.json';
import he from '@/locales/he.json';

export const LANGUAGES = ['en', 'he'] as const;
export type Language = (typeof LANGUAGES)[number];

const STORAGE_KEY = 'twelve.lang';
const RTL_LANGUAGES: readonly Language[] = ['he'];

// How Hebrew addresses the user (#95, decisions of 13.12): feminine, masculine, or neutral (null),
// which is he.json as it is. An override file holds only the sentences that change; everything
// else, and anything missing from it, comes from the neutral Hebrew. English is the same for all.
// The language stays 'he' either way, so the rest of the app never sees the difference.
export type Address = 'female' | 'male' | null;
const ADDRESS_KEY = 'twelve.address';
const OVERRIDES = { female: heFemale, male: heMale } as const;

type Tree = { [key: string]: string | Tree };

function merged(base: Tree, overrides: Tree): Tree {
  const out: Tree = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    const current = out[key];
    out[key] =
      typeof value === 'object' && typeof current === 'object' ? merged(current, value) : value;
  }
  return out;
}

export function hebrewFor(address: Address): Tree {
  return address ? merged(he as Tree, OVERRIDES[address] as Tree) : (he as Tree);
}

export function isAddress(value: unknown): value is Address {
  return value === null || value === 'female' || value === 'male';
}

// The last choice on this device, so Hebrew starts in the right form before the profile loads.
function storedAddress(): Address {
  try {
    const stored = localStorage.getItem(ADDRESS_KEY);
    return stored === 'female' || stored === 'male' ? stored : null;
  } catch {
    return null;
  }
}

let currentAddress: Address = storedAddress();

export function addressNow(): Address {
  return currentAddress;
}

export async function setAddress(address: Address) {
  try {
    if (address) localStorage.setItem(ADDRESS_KEY, address);
    else localStorage.removeItem(ADDRESS_KEY);
  } catch {
    // Not kept on this device; the profile still has it.
  }
  if (address === currentAddress) return;
  currentAddress = address;
  i18n.addResourceBundle('he', 'translation', hebrewFor(address), false, true);
  // Screens re-render on a language change; in Hebrew, announce the same language again.
  if (i18n.language === 'he') await i18n.changeLanguage('he');
}

export const resources = {
  en: { translation: en },
  he: { translation: hebrewFor(currentAddress) },
} as const;

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

export function directionOf(language: Language): 'rtl' | 'ltr' {
  return RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr';
}

// Until the user's saved preference exists (Settings), use the last choice on this device,
// then the browser language. English is the base language.
export function detectLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // Storage can be unavailable (private mode); fall through to the browser language.
  }
  const browser = typeof navigator === 'undefined' ? '' : navigator.language.toLowerCase();
  return browser.startsWith('he') || browser.startsWith('iw') ? 'he' : 'en';
}

function applyToDocument(language: Language) {
  document.documentElement.lang = language;
  document.documentElement.dir = directionOf(language);
}

export async function setLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Not persisted on this device; the choice still applies for this session.
  }
  await i18n.changeLanguage(language);
}

i18n.on('languageChanged', (lng) => {
  if (isLanguage(lng)) applyToDocument(lng);
});

void i18n.use(initReactI18next).init({
  resources,
  lng: detectLanguage(),
  fallbackLng: 'en',
  supportedLngs: LANGUAGES,
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

applyToDocument(isLanguage(i18n.language) ? i18n.language : 'en');

export default i18n;
