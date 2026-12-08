import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const envPath = resolve(process.cwd(), '.env.local');
let envText;
try {
  envText = readFileSync(envPath, 'utf8');
} catch {
  console.error('Supabase smoke test blocked: .env.local is missing. Copy the project URL and publishable key into it first.');
  process.exit(1);
}

function readEnv(name) {
  const match = envText.match(new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=\\s*(.*?)\\s*$`, 'm'));
  return match?.[1]?.replace(/^['"]|['"]$/g, '') ?? '';
}

const projectUrl = readEnv('EXPO_PUBLIC_SUPABASE_URL');
const publishableKey = readEnv('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
if (!projectUrl || !publishableKey) {
  console.error('Supabase smoke test blocked: .env.local must define EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  process.exit(1);
}

let endpoint;
try {
  endpoint = new URL('/rest/v1/restaurants?select=id&limit=1', projectUrl);
} catch {
  console.error('Supabase smoke test failed: EXPO_PUBLIC_SUPABASE_URL is not a valid URL.');
  process.exit(1);
}

try {
  const response = await fetch(endpoint, {
    headers: { apikey: publishableKey, Authorization: `Bearer ${publishableKey}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error(`Supabase smoke test failed: restaurants endpoint returned HTTP ${response.status}.`);
    if (detail) console.error(detail.slice(0, 500));
    process.exit(1);
  }
  console.log('Supabase connection passed: restaurants table is reachable with the publishable key.');
} catch (error) {
  console.error(`Supabase smoke test failed: ${error instanceof Error ? error.message : 'request failed'}.`);
  process.exit(1);
}
