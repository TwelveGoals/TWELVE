// The account emails (#122): called only by the database (pg_net), from closing, restoring and the
// hourly deletion job. It checks a shared secret, builds the email in the user's language and sends
// it with Resend. Secrets, set by hand on each project (`supabase secrets set`), never in the repo:
// RESEND_API_KEY (sending only), ACCOUNT_EMAIL_SECRET (the same value as account_email_secret in
// Vault) and SITE_URL (the app's address for links, default https://twelvegoals.app).
import { accountEmail, parseRequest } from './email.ts';

const FROM = 'Twelve <noreply@twelvegoals.app>';

// Compares without stopping at the first different character.
function sameSecret(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = Deno.env.get('ACCOUNT_EMAIL_SECRET') ?? '';
  const apiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  if (!secret || !apiKey) return new Response('Not configured', { status: 500 });
  if (!sameSecret(request.headers.get('x-twelve-secret') ?? '', secret)) {
    return new Response('Forbidden', { status: 403 });
  }

  let input;
  try {
    input = parseRequest(await request.json());
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const siteUrl = (Deno.env.get('SITE_URL') ?? 'https://twelvegoals.app').replace(/\/$/, '');
  const email = accountEmail({ ...input, siteUrl });
  const sent = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: FROM,
      to: [input.email],
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  });
  if (!sent.ok) {
    // The address is not logged: only the kind and Resend's status.
    console.error(`account-email ${input.kind}: Resend answered ${sent.status}`);
    return new Response('Sending failed', { status: 502 });
  }
  return new Response('Sent', { status: 200 });
});
