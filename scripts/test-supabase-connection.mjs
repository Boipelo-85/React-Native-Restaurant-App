import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const envPath = resolve(process.cwd(), '.env.local');
let envText;
try {
  envText = readFileSync(envPath, 'utf8');
} catch {
  console.error('Supabase smoke test blocked: .env.local is missing.');
  process.exit(1);
}

function readEnv(name) {
  const match = envText.match(new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=\\s*(.*?)\\s*$`, 'm'));
  return match?.[1]?.replace(/^['"]|['"]$/g, '') ?? '';
}

const projectUrl = readEnv('EXPO_PUBLIC_SUPABASE_URL');
const publishableKey = readEnv('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
if (!projectUrl || !publishableKey) {
  console.error('Supabase smoke test blocked: set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.');
  process.exit(1);
}

let baseUrl;
try {
  baseUrl = new URL(projectUrl).origin;
} catch {
  console.error('Supabase smoke test failed: EXPO_PUBLIC_SUPABASE_URL is not a valid URL.');
  process.exit(1);
}

async function request(path) {
  return fetch(new URL(path, baseUrl), {
    headers: { apikey: publishableKey, Authorization: `Bearer ${publishableKey}` },
    signal: AbortSignal.timeout(15000),
  });
}

const publicTables = ['restaurants', 'categories', 'menu_items'];
const protectedTables = ['profiles', 'orders', 'order_items', 'order_status_history', 'payments'];
let failed = false;

for (const table of publicTables) {
  try {
    const response = await request(`/rest/v1/${table}?select=id&limit=1`);
    if (response.ok) console.log(`PASS public read: ${table}`);
    else {
      failed = true;
      console.error(`FAIL public read: ${table} returned HTTP ${response.status}`);
    }
  } catch (error) {
    failed = true;
    console.error(`FAIL public read: ${table} (${error instanceof Error ? error.message : 'request failed'})`);
  }
}

for (const table of protectedTables) {
  try {
    const response = await request(`/rest/v1/${table}?select=id&limit=1`);
    if (response.status === 401 || response.status === 403) console.log(`PASS anonymous access blocked: ${table}`);
    else {
      failed = true;
      console.error(`FAIL anonymous access check: ${table} returned HTTP ${response.status}; expected 401 or 403`);
    }
  } catch (error) {
    failed = true;
    console.error(`FAIL access check: ${table} (${error instanceof Error ? error.message : 'request failed'})`);
  }
}

if (failed) process.exit(1);
console.log('Supabase backend smoke test passed.');
