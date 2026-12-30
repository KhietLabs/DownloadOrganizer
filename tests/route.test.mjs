import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultRules,
  decodeRulesBackup,
  encodeRulesBackup,
  isSpoofedExecutable,
  previewRoute,
  route,
  validate,
} from "../extension/route.mjs";

test("routes normal HTTP/HTTPS downloads by first matching rule", () => {
  const rules = defaultRules();
  const out = route(
    { filename: "Q4-Report.pdf", url: "https://portal.example.org/Q4-Report.pdf" },
    { enabled: true, rules },
  );
  assert.deepEqual(out, {
    filename: "Documents/Q4-Report.pdf",
    conflictAction: "uniquify",
  });
});

test("quarantines disguised double-extension executables before normal rules", () => {
  assert.equal(isSpoofedExecutable("invoice-2026.pdf.exe"), true);
  assert.equal(isSpoofedExecutable("photo.jpg.scr"), true);
  assert.equal(isSpoofedExecutable("archive.tar.gz"), false);

  const preview = previewRoute(
    { filename: "invoice-2026.pdf.exe", url: "https://cdn.example.org/invoice-2026.pdf.exe" },
    defaultRules(),
    true,
  );
  assert.equal(preview.quarantined, true);
  assert.equal(preview.result?.filename, "Quarantine/VERIFY-invoice-2026.pdf.exe");
});

test("blocks Windows reserved device names, path traversal, and incognito downloads", () => {
  assert.throws(() =>
    validate([{ suffixes: "txt", folder: "../escape", host: "", contains: "", prefix: "" }]),
  );
  assert.throws(() =>
    validate([{ suffixes: "txt", folder: "CON", host: "", contains: "", prefix: "" }]),
  );
  assert.equal(
    route(
      { filename: "secret.pdf", url: "https://example.org/secret.pdf", incognito: true },
      { enabled: true, rules: defaultRules() },
    ),
    undefined,
  );
});

test("JSON rules backup roundtrip preserves rules and quarantine flag", () => {
  const raw = encodeRulesBackup(defaultRules(), false);
  const restored = decodeRulesBackup(raw);
  assert.equal(restored.quarantine, false);
  assert.equal(restored.rules.length, 5);
});
