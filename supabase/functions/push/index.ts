// Phone notifications (#73): called only by the database (pg_net), on every new notification of a
// kind the user wants on her phone. It checks a shared secret, builds the words in the user's
// language, sends one Web Push to each of her devices (PushForge, Web Crypto, no outside service)
// and reports back which devices got it and which the push service no longer knows (404 or 410), so
// those are deleted.
//
// Secrets, set by hand on each project (`supabase secrets set`), never in the repo:
// PUSH_SECRET (the same value as push_secret in Vault) and VAPID_PRIVATE_JWK (the private key, as
// JSON, from `npx @pushforge/builder vapid`; its public key goes to VITE_VAPID_PUBLIC_KEY on
// Cloudflare). SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are given to every function by Supabase.
import { buildPushHTTPRequest } from 'npm:@pushforge/builder@2.0.5';
import { parseRequest, pushMessage } from './message.ts';

// The push services may contact us here about our messages.
const CONTACT = 'https://twelvegoals.app';
// A reminder older than a day is no longer useful.
const TTL_SECONDS = 24 * 60 * 60;

// Compares without stopping at the first different character.
function sameSecret(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = Deno.env.get('PUSH_SECRET') ?? '';
  const privateJWK = Deno.env.get('VAPID_PRIVATE_JWK') ?? '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!secret || !privateJWK || !supabaseUrl || !serviceKey) {
    return new Response('Not configured', { status: 500 });
  }
  if (!sameSecret(request.headers.get('x-twelve-secret') ?? '', secret)) {
    return new Response('Forbidden', { status: 403 });
  }

  let input;
  try {
    input = parseRequest(await request.json());
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const payload = pushMessage(input.type, input.params, input.language);
  const sent: string[] = [];
  const gone: string[] = [];
  await Promise.all(
    input.subscriptions.map(async ({ endpoint, p256dh, auth }) => {
      try {
        const push = await buildPushHTTPRequest({
          privateJWK,
          subscription: { endpoint, keys: { p256dh, auth } },
          message: { payload, adminContact: CONTACT, options: { ttl: TTL_SECONDS } },
        });
        const answer = await fetch(push.endpoint, {
          method: 'POST',
          headers: push.headers,
          body: push.body,
        });
        if (answer.ok) sent.push(endpoint);
        else if (answer.status === 404 || answer.status === 410) gone.push(endpoint);
        // The endpoint is not logged: only the type and the push service's status.
        else console.error(`push ${input.type}: the push service answered ${answer.status}`);
      } catch (error) {
        console.error(`push ${input.type}: ${(error as Error).name}`);
      }
    }),
  );

  const report = await fetch(`${supabaseUrl}/rest/v1/rpc/push_results`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sent, gone }),
  });
  if (!report.ok) console.error(`push ${input.type}: reporting answered ${report.status}`);

  return Response.json({ sent: sent.length, gone: gone.length });
});
