import assert from "node:assert/strict";
import test from "node:test";
import {
    assertPasswordStrength,
    assertTargetAllowed,
    isLocalSupabaseUrl,
    parseEnvFile,
    provisionAdmin,
} from "../scripts/create-admin.mjs";

test("parses env values without truncating service keys at equals signs", () => {
  assert.deepEqual(
    parseEnvFile(
      'ADMIN_EMAIL="owner@example.com"\nSUPABASE_SERVICE_ROLE_KEY=local.key==\n# comment',
    ),
    {
      ADMIN_EMAIL: "owner@example.com",
      SUPABASE_SERVICE_ROLE_KEY: "local.key==",
    },
  );
});

test("allows loopback Supabase URLs and refuses remote targets without the explicit flag", () => {
  assert.equal(isLocalSupabaseUrl("http://127.0.0.1:54321"), true);
  assert.equal(isLocalSupabaseUrl("http://localhost:54321"), true);
  assert.equal(isLocalSupabaseUrl("https://project.supabase.co"), false);
  assert.throws(
    () => assertTargetAllowed("https://project.supabase.co", false),
    /Refusing to modify a non-local/,
  );
  assert.doesNotThrow(() =>
    assertTargetAllowed("https://project.supabase.co", true),
  );
});

test("rejects passwords shorter than twelve characters", () => {
  assert.throws(
    () => assertPasswordStrength("short"),
    /at least 12 characters/,
  );
  assert.doesNotThrow(() => assertPasswordStrength("long-enough-password"));
});

test("creates a confirmed admin without placing a role in Auth metadata", async () => {
  const calls = { create: [], profile: [] };
  const client = {
    auth: {
      admin: {
        async listUsers() {
          return { data: { users: [] }, error: null };
        },
        async createUser(input) {
          calls.create.push(input);
          return {
            data: {
              user: {
                id: "user-1",
                email: input.email,
                user_metadata: input.user_metadata,
              },
            },
            error: null,
          };
        },
      },
    },
    from(table) {
      assert.equal(table, "profiles");
      return {
        async upsert(profile, options) {
          calls.profile.push({ profile, options });
          return { error: null };
        },
      };
    },
  };

  const result = await provisionAdmin(client, {
    email: "Owner@example.com",
    password: "a-strong-local-password",
    name: "Restaurant",
    surname: "Owner",
  });

  assert.equal(result.created, true);
  assert.equal(result.role, "admin");
  assert.equal(calls.create[0].email, "owner@example.com");
  assert.equal(calls.create[0].email_confirm, true);
  assert.deepEqual(calls.create[0].user_metadata, {
    name: "Restaurant",
    surname: "Owner",
  });
  assert.equal(calls.create[0].user_metadata.role, undefined);
  assert.deepEqual(calls.profile[0].profile, {
    id: "user-1",
    email: "owner@example.com",
    role: "admin",
    name: "Restaurant",
    surname: "Owner",
  });
});

test("updates the existing account instead of creating a duplicate", async () => {
  const calls = { create: 0, update: [], profile: [] };
  const existingUser = {
    id: "existing-user",
    email: "owner@example.com",
    user_metadata: { display_name: "Existing Owner" },
  };
  const client = {
    auth: {
      admin: {
        async listUsers() {
          return { data: { users: [existingUser] }, error: null };
        },
        async createUser() {
          calls.create += 1;
          return { data: { user: null }, error: null };
        },
        async updateUserById(id, update) {
          calls.update.push({ id, update });
          return { data: { user: existingUser }, error: null };
        },
      },
    },
    from() {
      return {
        async upsert(profile) {
          calls.profile.push(profile);
          return { error: null };
        },
      };
    },
  };

  const result = await provisionAdmin(client, {
    email: "OWNER@example.com",
    name: "Restaurant",
  });

  assert.equal(result.created, false);
  assert.equal(calls.create, 0);
  assert.deepEqual(calls.update, [
    {
      id: "existing-user",
      update: {
        email_confirm: true,
        user_metadata: { display_name: "Existing Owner", name: "Restaurant" },
      },
    },
  ]);
  assert.equal(calls.profile[0].role, "admin");
});

test("reports an actionable error when local Supabase Auth is unreachable", async () => {
  const client = {
    auth: {
      admin: {
        async listUsers() {
          return { data: { users: [] }, error: { message: "fetch failed" } };
        },
      },
    },
  };

  await assert.rejects(
    provisionAdmin(client, {
      email: "owner@example.com",
      password: "a-strong-local-password",
    }),
    /Cannot reach Supabase Auth\. Start Docker Desktop and the local Supabase stack/,
  );
});
