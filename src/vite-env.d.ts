/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  // Set only in Cloudflare's Production environment (#105). Missing = no error reports.
  readonly VITE_SENTRY_DSN?: string;
  // Phone notifications (#73): the VAPID public key of this environment. Missing = the settings
  // say this device cannot get them.
  readonly VITE_VAPID_PUBLIC_KEY?: string;
  // The commit being built (Cloudflare's CF_PAGES_COMMIT_SHA), set in vite.config.ts.
  readonly VITE_RELEASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
