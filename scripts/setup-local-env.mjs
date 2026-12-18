import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

// Writes the local Supabase connection values into .env (for the Expo app) and
// .env.test.local (for the backend/e2e test scripts). Run AFTER `supabase start`.
// Usage: npm run dev:setup

function upsertEnv(path, values) {
  const lines = existsSync(path) ? readFileSync(path, 'utf8').split(/\r?\n/) : [];
  const seen = new Set();
  const out = lines.map((line) => {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=/);
    if (match && match[1] in values) {
      seen.add(match[1]);
      return `${match[1]}=${values[match[1]]}`;
    }
    return line;
  });
  for (const [key, value] of Object.entries(values)) {
    if (!seen.has(key)) out.push(`${key}=${value}`);
  }
  writeFileSync(path, out.join('\n').replace(/\n+$/, '\n'));
}

function removeEnvKeys(path, keys) {
  if (!existsSync(path)) return;
  const remove = new Set(keys);
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  const filtered = lines.filter((line) => {
    const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=/);
    return !match || !remove.has(match[1]);
  });
  writeFileSync(path, filtered.join('\n').replace(/\n+$/, '\n'));
}

let output;
try {
  output = execFileSync('npx', ['supabase', '--workdir', 'backend', 'status', '-o', 'env'], { encoding: 'utf8', shell: true });
} catch {
  console.error('Supabase local stack is not running. Start it first:');
  console.error('  npx supabase --workdir backend start');
  process.exit(1);
}

const env = {};
for (const line of output.split(/\r?\n/)) {
  const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/);
  if (match) env[match[1]] = match[2];
}

const apiUrl = (env.API_URL || env.SUPABASE_URL || '').replace(/\/$/, '');
const anonKey = env.ANON_KEY || env.PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
const serviceKey = env.SERVICE_ROLE_KEY || env.SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
if (!apiUrl || !anonKey || !serviceKey) {
  console.error('Could not parse API_URL/ANON_KEY/SERVICE_ROLE_KEY from `supabase status -o env`.');
  console.error(output);
  process.exit(1);
}

upsertEnv(resolve('.env'), {
  EXPO_PUBLIC_SUPABASE_URL: apiUrl,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: anonKey,
});
removeEnvKeys(resolve('.env'), ['SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY']);
upsertEnv(resolve('.env.test.local'), {
  SUPABASE_URL: apiUrl,
  SUPABASE_ANON_KEY: anonKey,
  SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  PAYSTACK_SECRET_KEY: env.PAYSTACK_SECRET_KEY || 'sk_test_local_mock_only',
  PAYSTACK_WEBHOOK_SECRET: env.PAYSTACK_WEBHOOK_SECRET || 'whsec_local_mock_only',
  PAYSTACK_CALLBACK_URL: env.PAYSTACK_CALLBACK_URL || 'http://127.0.0.1:8081/payment-complete',
});

console.log(`Wrote local Supabase config to .env and .env.test.local`);
console.log(`  App URL: ${apiUrl}`);
console.log(`For an Android emulator, change EXPO_PUBLIC_SUPABASE_URL to http://10.0.2.2:54321 in .env`);
