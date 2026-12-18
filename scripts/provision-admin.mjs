import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  const values = {};
  for (const sourceLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = sourceLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator < 1) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

const env = {
  ...readEnvFile(resolve(".env")),
  ...readEnvFile(resolve(".env.admin.local")),
  ...readEnvFile(resolve(".env.test.local")),
  ...process.env,
};
const baseUrl = (env.SUPABASE_URL || env.EXPO_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
const email = env.ADMIN_EMAIL?.trim().toLowerCase();
const password = env.ADMIN_PASSWORD;

if (!baseUrl || !serviceKey || !email || !password) {
  console.error("Missing Supabase URL, service-role key, or admin credentials. Check the ignored .env and .env.admin.local files.");
  process.exit(1);
}

async function request(path, { key = serviceKey, token = key, ...options } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body?.msg || body?.message || body?.error_description || body?.error || "Request failed";
    const error = new Error(`${response.status}: ${message}`);
    error.status = response.status;
    throw error;
  }
  return body;
}

async function main() {
  let user;
  try {
    user = await request("/auth/v1/admin/users", {
      method: "POST",
      body: JSON.stringify({ email, password, email_confirm: true }),
    });
  } catch (createError) {
    if (createError.status !== 422 && createError.status !== 409) throw createError;
    const result = await request("/auth/v1/admin/users?page=1&per_page=1000");
    user = result?.users?.find((candidate) => candidate.email?.toLowerCase() === email);
    if (!user) throw createError;
    await request(`/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
      method: "PUT",
      body: JSON.stringify({ password, email_confirm: true }),
    });
  }

  if (!user?.id) throw new Error("Supabase Auth did not return the demo user's ID.");
  const profiles = await request(`/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ role: "admin" }),
  });
  if (!Array.isArray(profiles) || profiles.length !== 1) {
    throw new Error("Auth account exists, but its profile row was not found. Check the auth-to-profile trigger before retrying.");
  }
  console.log("Admin account is ready. Sign in through the admin login screen using the local credentials.");
}

main().catch((error) => {
  if (error instanceof Error && /401:.*invalid api key/i.test(error.message)) {
    console.error("The Supabase service-role key in .env does not match the project URL in .env.admin.local. Set the service-role key from that same Supabase project, then retry. The key value is never printed.");
  } else {
    console.error(error instanceof Error ? error.message : "Admin provisioning failed.");
  }
  process.exitCode = 1;
});
