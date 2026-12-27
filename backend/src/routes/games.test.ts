import { test } from "node:test";
import assert from "node:assert/strict";
import { resolvePlayer1KingdomName } from "./games.js";

test("logged-in player's account kingdom name wins over the request body", () => {
  assert.equal(
    resolvePlayer1KingdomName("Kerajaan Terdaftar", "Nama Bebas Lain"),
    "Kerajaan Terdaftar"
  );
});

test("guest keeps the free-form kingdom name from the body", () => {
  assert.equal(resolvePlayer1KingdomName(null, "Kerajaan Tamu"), "Kerajaan Tamu");
  assert.equal(
    resolvePlayer1KingdomName(undefined, "Kerajaan Tamu"),
    "Kerajaan Tamu"
  );
  assert.equal(resolvePlayer1KingdomName("   ", "Kerajaan Tamu"), "Kerajaan Tamu");
});
