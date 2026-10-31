import { z } from 'zod';

// Our CSP blocks eval (#25). Without this, zod probes it with new Function when the first schema
// is built, and every page reports a violation, although zod would fall back anyway.
// Imported first in main.tsx: imports run before the importing module's code.
z.config({ jitless: true });
