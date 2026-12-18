import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const defaultEnvFile = resolve(process.cwd(), '.env.admin.local');
const pageSize = 1000;

export function parseEnvFile(contents) {
  const values = {};
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;

    let value = match[2];
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

export function isLocalSupabaseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('SUPABASE_URL must be a valid HTTP(S) URL.');
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('SUPABASE_URL must use HTTP or HTTPS.');
  }
  return ['localhost', '127.0.0.1', '::1'].includes(url.hostname.replace(/^\[|\]$/g, ''));
}

export function assertTargetAllowed(url, allowRemote) {
  if (!isLocalSupabaseUrl(url) && !allowRemote) {
    throw new Error(
      'Refusing to modify a non-local Supabase project. Review the target and pass --allow-remote explicitly if intended.',
    );
  }
}

export function assertPasswordStrength(password) {
  if (password !== undefined && password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
  }
}

async function findUserByEmail(authAdmin, email) {
  const targetEmail = email.toLowerCase();
  for (let page = 1; ; page += 1) {
    let response;
    try {
      response = await authAdmin.listUsers({ page, perPage: pageSize });
    } catch (error) {
      if (/fetch failed|failed to fetch|network error|econnrefused|enotfound/i.test(error?.message ?? '')) {
        throw new Error(
          'Cannot reach Supabase Auth. Start Docker Desktop and the local Supabase stack with `npx supabase --workdir backend start`, then retry.',
        );
      }
      throw error;
    }

    const { data, error } = response;
    if (error) {
      if (/fetch failed|failed to fetch|network error|econnrefused|enotfound/i.test(error.message)) {
        throw new Error(
          'Cannot reach Supabase Auth. Start Docker Desktop and the local Supabase stack with `npx supabase --workdir backend start`, then retry.',
        );
      }
      throw new Error(`Could not list Auth users: ${error.message}`);
    }
    const users = data.users ?? [];
    const match = users.find((user) => user.email?.toLowerCase() === targetEmail);
    if (match) return match;
    if (users.length < pageSize) return null;
  }
}

export async function provisionAdmin(client, { email, password, name, surname }) {
  if (!email?.trim()) throw new Error('ADMIN_EMAIL is required.');
  assertPasswordStrength(password);

  const normalizedEmail = email.trim().toLowerCase();
  let user = await findUserByEmail(client.auth.admin, normalizedEmail);
  let created = false;

  if (!user) {
    if (!password) {
      throw new Error('ADMIN_PASSWORD is required when creating a new admin account.');
    }

    const userMetadata = {};
    if (name) userMetadata.name = name;
    if (surname) userMetadata.surname = surname;
    const { data, error } = await client.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: userMetadata,
    });

    if (error) {
      if (!/already registered|already exists/i.test(error.message)) {
        throw new Error(`Could not create the Auth user: ${error.message}`);
      }
      user = await findUserByEmail(client.auth.admin, normalizedEmail);
      if (!user) throw new Error(`Could not find the existing Auth account for ${normalizedEmail}.`);
    } else {
      user = data.user;
      created = true;
    }
  }

  if (!user?.id) throw new Error('Supabase Auth did not return a user ID.');

  if (!created) {
    const userMetadata = { ...(user.user_metadata ?? {}) };
    if (name) userMetadata.name = name;
    if (surname) userMetadata.surname = surname;
    const update = { email_confirm: true };
    if (password) update.password = password;
    if (name || surname) update.user_metadata = userMetadata;
    const { error } = await client.auth.admin.updateUserById(user.id, update);
    if (error) throw new Error(`Could not update the existing Auth user: ${error.message}`);
  }

  const profile = {
    id: user.id,
    email: user.email ?? normalizedEmail,
    role: 'admin',
  };
  if (name) profile.name = name;
  if (surname) profile.surname = surname;
  const { error: profileError } = await client.from('profiles').upsert(profile, { onConflict: 'id' });
  if (profileError) {
    throw new Error(`Auth user ${normalizedEmail} exists, but its admin profile could not be saved: ${profileError.message}`);
  }

  return {
    userId: user.id,
    email: normalizedEmail,
    role: 'admin',
    created,
    passwordUpdated: Boolean(password),
  };
}

function parseArguments(args) {
  const options = { allowRemote: false, showPassword: false, envFile: defaultEnvFile };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--allow-remote') {
      options.allowRemote = true;
    } else if (arg === '--show-password') {
      options.showPassword = true;
    } else if (arg === '--env-file') {
      const file = args[index + 1];
      if (!file) throw new Error('--env-file requires a path.');
      options.envFile = resolve(file);
      index += 1;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return options;
}

async function main(args) {
  const options = parseArguments(args);
  if (!existsSync(options.envFile)) {
    throw new Error(`Credential file not found: ${options.envFile}`);
  }

  const fileValues = parseEnvFile(readFileSync(options.envFile, 'utf8'));
  const value = (key) => fileValues[key];
  const url = value('SUPABASE_URL');
  const serviceRoleKey = value('SUPABASE_SERVICE_ROLE_KEY');
  const email = value('ADMIN_EMAIL');
  const password = value('ADMIN_PASSWORD') || undefined;
  const name = value('ADMIN_NAME') || undefined;
  const surname = value('ADMIN_SURNAME') || undefined;
  const loginUrl = value('ADMIN_LOGIN_URL') || 'http://localhost:8081/login';

  if (!url) throw new Error('SUPABASE_URL is required in the admin env file.');
  if (!serviceRoleKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required in the admin env file.');
  if (!email) throw new Error('ADMIN_EMAIL is required in the admin env file.');
  assertTargetAllowed(url, options.allowRemote);
  if (!isLocalSupabaseUrl(url)) {
    console.warn(`WARNING: --allow-remote enabled. This will modify the remote Supabase project at ${url}.`);
  }

  const client = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
  const result = await provisionAdmin(client, { email, password, name, surname });

  console.log(`Admin account ${result.created ? 'created' : 'updated'}:`);
  console.log(`Email: ${result.email}`);
  console.log(`Role: ${result.role}`);
  console.log(`Login page: ${loginUrl}`);
  if (options.showPassword && password) console.log(`Password: ${password}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`Admin provisioning failed: ${error.message}`);
    process.exitCode = 1;
  });
}
