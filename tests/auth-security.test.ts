import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { validateAuthSecret } from "../src/lib/auth-env";
import {
  createSessionToken,
  isCurrentSession,
  verifySessionToken,
  type SessionPayload,
} from "../src/lib/session-token";

const strongSecret = "test-only-secret-with-more-than-32-characters";
const payload: SessionPayload = {
  userId: "00000000-0000-4000-8000-000000000001",
  username: "owner051",
  displayName: "Owner",
  role: "OWNER",
  tokenVersion: 3,
};

function withAuthSecret<T>(secret: string | undefined, run: () => Promise<T>) {
  const previous = process.env.AUTH_SECRET;
  if (secret === undefined) {
    delete process.env.AUTH_SECRET;
  } else {
    process.env.AUTH_SECRET = secret;
  }

  return run().finally(() => {
    if (previous === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = previous;
    }
  });
}

test("AUTH_SECRET must be present, long, and not a placeholder", () => {
  assert.throws(() => validateAuthSecret(undefined), /AUTH_SECRET/);
  assert.throws(() => validateAuthSecret("too-short"), /AUTH_SECRET/);
  assert.throws(
    () =>
      validateAuthSecret(
        "change-this-to-a-secure-random-secret-in-heroku-config-vars"
      ),
    /AUTH_SECRET/
  );
  assert.equal(validateAuthSecret(strongSecret), strongSecret);
});

test("session token carries tokenVersion and rejects another secret", async () => {
  const token = await withAuthSecret(strongSecret, () =>
    createSessionToken(payload)
  );

  const verified = await withAuthSecret(strongSecret, () =>
    verifySessionToken(token)
  );
  assert.deepEqual(verified, payload);

  const forgedCheck = await withAuthSecret(
    "another-test-secret-with-more-than-32-characters",
    () => verifySessionToken(token)
  );
  assert.equal(forgedCheck, null);
});

test("session creation fails closed without a valid AUTH_SECRET", async () => {
  await assert.rejects(
    withAuthSecret(undefined, () => createSessionToken(payload)),
    /AUTH_SECRET/
  );
});

test("revoked, inactive, and role-changed sessions are not current", () => {
  const currentUser = {
    id: payload.userId,
    username: payload.username,
    displayName: payload.displayName,
    role: payload.role,
    isActive: true,
    tokenVersion: payload.tokenVersion,
  };

  assert.equal(isCurrentSession(payload, currentUser), true);
  assert.equal(
    isCurrentSession(payload, { ...currentUser, tokenVersion: 4 }),
    false
  );
  assert.equal(
    isCurrentSession(payload, { ...currentUser, isActive: false }),
    false
  );
  assert.equal(
    isCurrentSession(payload, { ...currentUser, role: "BENDAHARA" }),
    false
  );
  assert.equal(isCurrentSession(payload, null), false);
});

test("seed and release path contain no default admin credential flow", () => {
  const seed = readFileSync("prisma/seed.ts", "utf8");
  const procfile = readFileSync("Procfile", "utf8");
  const schema = readFileSync("prisma/schema.prisma", "utf8");

  assert.doesNotMatch(seed, /SEED_OWNER_PASSWORD\s*\|\|/);
  assert.doesNotMatch(seed, /SEED_BENDAHARA_PASSWORD\s*\|\|/);
  assert.doesNotMatch(procfile, /seed/);
  assert.match(schema, /tokenVersion\s+Int\s+@default\(0\)/);
});
