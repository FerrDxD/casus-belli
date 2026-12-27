import { test } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "./password.js";

test("hashPassword produces a salted hash that verifies", () => {
  const hash = hashPassword("correct horse battery staple");
  assert.match(hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(verifyPassword("correct horse battery staple", hash), true);
});

test("same password hashes differently (unique salt)", () => {
  assert.notEqual(hashPassword("password123"), hashPassword("password123"));
});

test("wrong password fails verification", () => {
  const hash = hashPassword("password123");
  assert.equal(verifyPassword("password124", hash), false);
});

test("missing or malformed hash never verifies", () => {
  assert.equal(verifyPassword("password123", null), false);
  assert.equal(verifyPassword("password123", undefined), false);
  assert.equal(verifyPassword("password123", ""), false);
  assert.equal(verifyPassword("password123", "not-a-valid-hash"), false);
});
