import test from "node:test";
import assert from "node:assert/strict";
import {
  sha256Hex, parseDiff, classifyPath, assessRisk, parseTestOutput,
  buildReceipt, receiptMarkdown, redactSecrets, SAMPLES
} from "../core.js";

test("sha256 matches the published abc vector", () => {
  assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("parser reads files, counts and kinds from a git diff", () => {
  const parsed = parseDiff(SAMPLES.safe.diff);
  assert.equal(parsed.totals.files, 2);
  assert.equal(parsed.files[0].path, "src/total.js");
  assert.equal(parsed.files[0].kind, "source");
  assert.equal(parsed.files[1].kind, "test");
  assert.equal(parsed.files[0].additions, 4);
  assert.equal(parsed.files[0].deletions, 1);
});

test("parser handles new, deleted and renamed files", () => {
  const diff = [
    "diff --git a/old.js b/new.js",
    "rename from old.js",
    "rename to new.js",
    "diff --git a/gone.test.js b/gone.test.js",
    "deleted file mode 100644",
    "--- a/gone.test.js",
    "+++ /dev/null",
    "@@ -1,2 +0,0 @@",
    "-test one",
    "-test two",
    "diff --git a/fresh.js b/fresh.js",
    "new file mode 100644",
    "--- /dev/null",
    "+++ b/fresh.js",
    "@@ -0,0 +1,1 @@",
    "+export const x = 1;"
  ].join("\n");
  const parsed = parseDiff(diff);
  assert.equal(parsed.files[0].status, "renamed");
  assert.equal(parsed.files[0].path, "new.js");
  assert.equal(parsed.files[1].status, "deleted");
  assert.equal(parsed.files[2].status, "added");
});

test("path classification names the surfaces reviewers care about", () => {
  assert.equal(classifyPath("src/auth/login.ts"), "security");
  assert.equal(classifyPath("db/migrations/0001.sql"), "migration");
  assert.equal(classifyPath("package.json"), "dependencies");
  assert.equal(classifyPath(".env.production"), "config");
  assert.equal(classifyPath("src/app.test.js"), "test");
  assert.equal(classifyPath("README.md"), "docs");
});

test("safe sample scores low with passing evidence", () => {
  const receipt = buildReceipt({ ...SAMPLES.safe, notes: "" });
  assert.ok(receipt.score < 30, "score was " + receipt.score);
  assert.match(receipt.verdict, /mergeable/);
  assert.equal(receipt.evidence.passed, 12);
  assert.match(receipt.code, /^DR-[0-9A-F]{4}-[0-9A-F]{4}$/);
});

test("risky sample is blocked: auth, migration, destructive SQL, no tests", () => {
  const receipt = buildReceipt({ ...SAMPLES.risky, notes: "" });
  assert.equal(receipt.verdict, "Do not merge yet");
  const rules = receipt.findings.map(f => f.rule);
  assert.ok(rules.includes("Security surface touched"));
  assert.ok(rules.includes("Database migration"));
  assert.ok(rules.includes("Destructive data statement"));
  assert.ok(rules.includes("No test evidence attached"));
  assert.ok(rules.includes("Source changed, no test changed"));
});

test("secret sample flags the key pattern and redacts it in markdown", () => {
  const receipt = buildReceipt({ ...SAMPLES.secret, notes: "" });
  assert.ok(receipt.findings.some(f => f.rule === "Possible secret in added code"));
  const md = receiptMarkdown(receipt);
  assert.ok(!md.includes("sk-sample-not-a-real-key-123456"));
  assert.equal(receipt.evidence.failed, 1);
  assert.equal(receipt.verdict, "Do not merge yet");
});

test("test output parser reads node, jest style and pytest summaries", () => {
  assert.deepEqual(parseTestOutput("pass 9\nfail 1"), { status: "failing", passed: 9, failed: 1, skipped: 0, runner: "node test runner" });
  const jest = parseTestOutput("Tests: 2 failed, 10 passed, 12 total");
  assert.equal(jest.passed, 10);
  assert.equal(jest.failed, 2);
  const pytest = parseTestOutput("===== 7 passed, 1 failed in 0.42s =====");
  assert.equal(pytest.runner, "pytest");
  assert.equal(pytest.passed, 7);
  assert.equal(parseTestOutput("").status, "missing");
  assert.equal(parseTestOutput("hello world").status, "unrecognised");
});

test("receipt seal is deterministic and changes when the diff changes", () => {
  const a = buildReceipt({ ...SAMPLES.safe, notes: "" });
  const b = buildReceipt({ ...SAMPLES.safe, notes: "" });
  assert.equal(a.hash, b.hash);
  const c = buildReceipt({ ...SAMPLES.safe, diffText: SAMPLES.safe.diff + "\n", notes: "" });
  assert.notEqual(a.hash, c.hash);
});

test("empty diff does not crash and still demands evidence", () => {
  const parsed = parseDiff("");
  assert.equal(parsed.totals.files, 0);
  const risk = assessRisk(parsed, parseTestOutput(""));
  assert.ok(risk.findings.some(f => f.rule === "No test evidence attached"));
  assert.equal(redactSecrets('api_key: "abcdefgh12345678"'), "[redacted]");
});
