// DiffReceipt core logic. Pure functions, no DOM, no network.
// Parse a unified diff, score merge risk with named rules, read test
// output, and seal the result into a hash stamped receipt.

const K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
];

export function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input));
  const bitLen = bytes.length * 8;
  const padded = new Uint8Array((((bytes.length + 9 + 63) >> 6) << 6));
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, bitLen >>> 0);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 4294967296));
  let h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let block = 0; block < padded.length; block += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(block + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >>> 3);
      const s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
    }
    let [a,b,c,d,e,f,g,hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h = h.map((v, i) => (v + [a,b,c,d,e,f,g,hh][i]) >>> 0);
  }
  return h.map(v => v.toString(16).padStart(8, "0")).join("");
}

const TEST_RE = /(^|\/)(tests?|__tests__|spec|e2e)(\/|$)|\.(test|spec)\.[a-z]+$|_test\.[a-z]+$|test_[^/]+\.py$/i;
const SOURCE_RE = /\.(js|mjs|cjs|ts|tsx|jsx|py|go|rs|java|rb|php|cs|swift|kt|vue|svelte)$/i;

export function classifyPath(path) {
  const p = path.toLowerCase();
  if (TEST_RE.test(p)) return "test";
  if (/(^|\/)(migrations?|db\/migrate)(\/|$)|\.sql$/.test(p)) return "migration";
  if (/(auth|session|password|token|permission|security|crypto|login|oauth)/.test(p)) return "security";
  if (/(^|\/)(\.env|.*\.env(\.|$)|config|settings)(\/|$|\.)/.test(p) || /\.(ya?ml|toml|ini)$/.test(p)) return "config";
  if (/(package\.json|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|requirements\.txt|pyproject\.toml|go\.mod|cargo\.toml|gemfile|composer\.json)$/.test(p)) return "dependencies";
  if (/\.(md|txt|rst)$/.test(p) || /(^|\/)docs?\//.test(p)) return "docs";
  if (SOURCE_RE.test(p)) return "source";
  return "other";
}

export function parseDiff(text) {
  const files = [];
  let current = null;
  let hunk = null;
  const lines = String(text || "").split(/\r?\n/);
  const push = () => { if (current) files.push(current); };
  for (const line of lines) {
    const gitMatch = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
    if (gitMatch) {
      push();
      current = { path: gitMatch[2], oldPath: gitMatch[1], status: "modified", additions: 0, deletions: 0, hunks: 0, binary: false, addedLines: [], removedLines: [] };
      hunk = null;
      continue;
    }
    if (!current) {
      // Tolerate a bare unified diff that starts at --- / +++.
      if (line.startsWith("+++ ")) {
        current = { path: line.slice(4).replace(/^b\//, "").trim(), oldPath: "", status: "modified", additions: 0, deletions: 0, hunks: 0, binary: false, addedLines: [], removedLines: [] };
      }
      continue;
    }
    if (line.startsWith("new file")) current.status = "added";
    else if (line.startsWith("deleted file")) current.status = "deleted";
    else if (line.startsWith("rename from ")) { current.oldPath = line.slice(12).trim(); current.status = "renamed"; }
    else if (line.startsWith("rename to ")) current.path = line.slice(10).trim();
    else if (line.startsWith("Binary files")) current.binary = true;
    else if (line.startsWith("--- ")) {
      const p = line.slice(4).replace(/^a\//, "").trim();
      if (p === "/dev/null") current.status = "added"; else current.oldPath = p;
    } else if (line.startsWith("+++ ")) {
      const p = line.slice(4).replace(/^b\//, "").trim();
      if (p === "/dev/null") current.status = "deleted"; else current.path = p;
    } else if (line.startsWith("@@")) {
      current.hunks += 1;
      hunk = line;
    } else if (hunk && line.startsWith("+")) {
      current.additions += 1;
      current.addedLines.push(line.slice(1));
    } else if (hunk && line.startsWith("-")) {
      current.deletions += 1;
      current.removedLines.push(line.slice(1));
    }
  }
  push();
  for (const file of files) {
    file.kind = classifyPath(file.path);
    file.churn = file.additions + file.deletions;
  }
  return {
    files,
    totals: {
      files: files.length,
      additions: files.reduce((s, f) => s + f.additions, 0),
      deletions: files.reduce((s, f) => s + f.deletions, 0),
      hunks: files.reduce((s, f) => s + f.hunks, 0)
    }
  };
}

const SECRET_PATTERNS = [
  { name: "AWS access key id", re: /AKIA[0-9A-Z]{16}/ },
  { name: "private key block", re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: "generic assigned secret", re: /(api[_-]?key|secret|password|passwd|auth[_-]?token)\s*[:=]\s*["'][^"'\s]{8,}["']/i },
  { name: "bearer token literal", re: /Bearer\s+[A-Za-z0-9._-]{20,}/ },
  { name: "GitHub token", re: /gh[pousr]_[A-Za-z0-9]{20,}/ }
];

export function redactSecrets(text) {
  let out = String(text);
  for (const { re } of SECRET_PATTERNS) out = out.replace(new RegExp(re.source, "gi"), "[redacted]");
  return out;
}

export function assessRisk(parsed, testEvidence = null) {
  const findings = [];
  const add = (level, points, rule, detail) => findings.push({ level, points, rule, detail });
  const files = parsed.files;
  const source = files.filter(f => ["source", "security"].includes(f.kind));
  const tests = files.filter(f => f.kind === "test");

  for (const file of files) {
    if (file.kind === "security") add("high", 18, "Security surface touched", file.path + " looks like auth, session or permission code. A reviewer who owns security should read this file line by line.");
    if (file.kind === "migration") add("high", 16, "Database migration", file.path + " changes stored data shape. Confirm it runs forward and backward on a copy of production data.");
    if (file.kind === "config") add("medium", 8, "Config change", file.path + " can change behaviour in every environment at once. Confirm staging and production values.");
    if (file.kind === "dependencies") add("medium", 8, "Dependency manifest changed", file.path + " changed. Check for new packages, version jumps and lockfile drift.");
    if (file.churn >= 400) add("high", 14, "Very large file change", file.path + " churns " + file.churn + " lines. Split it or review it in a dedicated pass.");
    else if (file.churn >= 150) add("medium", 7, "Large file change", file.path + " churns " + file.churn + " lines.");
    if (file.status === "deleted" && file.kind === "test") add("high", 15, "Test file deleted", file.path + " was deleted. Deleting the test that would catch a regression needs a written reason.");
    if (file.binary) add("medium", 6, "Binary file changed", file.path + " cannot be reviewed as text. Confirm its source and size.");
    for (const line of file.addedLines) {
      for (const pattern of SECRET_PATTERNS) {
        if (pattern.re.test(line)) add("critical", 40, "Possible secret in added code", "A " + pattern.name + " pattern appears in " + file.path + ". The value is redacted in this receipt. Rotate it if it is real, then move it to a secret store.");
      }
      if (/\b(TODO|FIXME|XXX|HACK)\b/.test(line)) add("low", 2, "Unfinished marker added", file.path + " adds a TODO or FIXME style marker.");
      if (/\b(console\.log|debugger|pdb\.set_trace|print\()/.test(line) && file.kind !== "test") add("low", 3, "Debug output added", file.path + " adds debug output that may ship to production logs.");
      if (/:\s*any\b|as any\b|@ts-ignore|eslint-disable/.test(line)) add("medium", 6, "Type or lint check bypassed", file.path + " adds an any cast or a checker suppression.");
      if (/\b(drop\s+table|truncate\s+table|delete\s+from)\b/i.test(line)) add("critical", 30, "Destructive data statement", file.path + " adds a destructive SQL statement. Confirm scope, backup and rollback before merge.");
    }
  }

  if (source.length > 0 && tests.length === 0) {
    add("high", 16, "Source changed, no test changed", source.length + " source file(s) changed and no test file changed. Either add coverage or record why existing tests already cover this.");
  }
  if (files.length >= 15) add("medium", 8, "Wide blast radius", files.length + " files changed in one agent run. Wide changes hide the one file that matters.");
  if (parsed.totals.additions + parsed.totals.deletions >= 1000) add("high", 12, "Thousand line change", "Total churn is " + (parsed.totals.additions + parsed.totals.deletions) + " lines. Review in slices, not in one sitting.");

  if (!testEvidence || testEvidence.status === "missing") {
    add("high", 15, "No test evidence attached", "The receipt has no test run attached. An agent claim of done is not evidence.");
  } else if (testEvidence.failed > 0) {
    add("critical", 35, "Failing tests attached", testEvidence.failed + " test(s) failed in the attached run. Do not merge on red.");
  } else if (testEvidence.passed > 0) {
    add("good", -10, "Passing test evidence attached", testEvidence.passed + " test(s) passed, 0 failed in the attached run.");
  }
  if (tests.length > 0 && source.length > 0) {
    add("good", -6, "Tests moved with source", tests.length + " test file(s) changed alongside source.");
  }

  // De-duplicate repeated rule hits per file detail, keep the first.
  const seen = new Set();
  const unique = findings.filter(f => {
    const key = f.rule + "|" + f.detail;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const raw = unique.reduce((s, f) => s + f.points, 0);
  const score = Math.max(0, Math.min(100, raw));
  const verdict = unique.some(f => f.level === "critical") || score >= 60
    ? "Do not merge yet"
    : score >= 30 ? "Merge only after careful review" : "Looks mergeable with normal review";
  return { score, verdict, findings: unique.sort((a, b) => b.points - a.points) };
}

export function parseTestOutput(text) {
  const raw = String(text || "");
  if (!raw.trim()) return { status: "missing", passed: 0, failed: 0, skipped: 0, runner: "none" };
  let passed = 0, failed = 0, skipped = 0, runner = "unknown";
  const grab = (re) => { const m = raw.match(re); return m ? Number(m[1]) : null; };
  // node --test summary
  let v = grab(/pass\s+(\d+)/i); if (v != null && /fail\s+\d+/i.test(raw)) { passed = v; failed = grab(/fail\s+(\d+)/i) || 0; skipped = grab(/skipped\s+(\d+)/i) || 0; runner = "node test runner"; }
  // Jest / Vitest style
  v = grab(/(\d+)\s+passed/i); if (v != null && runner === "unknown") { passed = v; failed = grab(/(\d+)\s+failed/i) || 0; skipped = grab(/(\d+)\s+skipped/i) || 0; runner = "jest or vitest style"; }
  // pytest style
  v = grab(/(\d+)\s+passed/i);
  if (/=+.*(passed|failed).*in\s+[\d.]+s/.test(raw)) { passed = v || 0; failed = grab(/(\d+)\s+failed/i) || 0; runner = "pytest"; }
  // Generic check marks and crosses, last resort
  if (runner === "unknown") {
    passed = (raw.match(/✓|✔|PASS/g) || []).length;
    failed = (raw.match(/✗|✘|FAIL/g) || []).length;
    runner = passed + failed > 0 ? "counted from pass and fail markers" : "unrecognised";
  }
  return { status: failed > 0 ? "failing" : passed > 0 ? "passing" : "unrecognised", passed, failed, skipped, runner };
}

export function buildReceipt(input) {
  const { title, agent, testText, notes } = input;
  const diffText = input.diffText != null ? input.diffText : (input.diff || "");
  const parsed = parseDiff(diffText);
  const evidence = parseTestOutput(testText);
  const risk = assessRisk(parsed, evidence);
  const body = {
    title: title || "Untitled agent change",
    agent: agent || "coding agent (unspecified)",
    notes: notes || "",
    files: parsed.files.map(f => ({ path: f.path, oldPath: f.oldPath, status: f.status, kind: f.kind, additions: f.additions, deletions: f.deletions, hunks: f.hunks })),
    totals: parsed.totals,
    evidence,
    score: risk.score,
    verdict: risk.verdict,
    findings: risk.findings
  };
  const hash = sha256Hex(JSON.stringify(body) + "|" + sha256Hex(diffText || ""));
  return { ...body, hash, code: "DR-" + hash.slice(0, 4).toUpperCase() + "-" + hash.slice(4, 8).toUpperCase() };
}

export function receiptMarkdown(receipt) {
  const lines = [];
  lines.push("# DiffReceipt " + receipt.code);
  lines.push("");
  lines.push("**Change:** " + receipt.title);
  lines.push("**Agent:** " + receipt.agent);
  lines.push("**Verdict:** " + receipt.verdict + " (risk score " + receipt.score + " of 100)");
  lines.push("**Seal:** `" + receipt.hash + "`");
  lines.push("");
  lines.push("## Files touched (" + receipt.totals.files + ", +" + receipt.totals.additions + " / -" + receipt.totals.deletions + ")");
  for (const f of receipt.files) lines.push("- `" + f.path + "` " + f.status + ", " + f.kind + ", +" + f.additions + " / -" + f.deletions + ", " + f.hunks + " hunk(s)");
  lines.push("");
  lines.push("## Test evidence");
  lines.push("- Runner read as: " + receipt.evidence.runner);
  lines.push("- Passed: " + receipt.evidence.passed + ", failed: " + receipt.evidence.failed + ", skipped: " + receipt.evidence.skipped);
  lines.push("");
  lines.push("## Risks and credits");
  if (!receipt.findings.length) lines.push("- No rule fired. Normal review still applies.");
  for (const f of receipt.findings) lines.push("- [" + f.level + "] " + f.rule + ": " + redactSecrets(f.detail));
  if (receipt.notes) { lines.push(""); lines.push("## Reviewer notes"); lines.push(receipt.notes); }
  lines.push("");
  lines.push("Generated by DiffReceipt prototype. Paste the same diff and test output to reproduce this seal.");
  return lines.join("\n");
}

export const SAMPLES = {
  safe: {
    title: "Add receipt total helper with tests",
    agent: "Kilo sample run (fictional)",
    testText: "tests 12\npass 12\nfail 0\nskipped 0",
    diff: [
      "diff --git a/src/total.js b/src/total.js",
      "--- a/src/total.js",
      "+++ b/src/total.js",
      "@@ -1,3 +1,7 @@",
      " export function total(items) {",
      "-  return items.length;",
      "+  return items.reduce((sum, item) => sum + item.price * item.qty, 0);",
      " }",
      "+export function formatTotal(items) {",
      "+  return total(items).toFixed(2);",
      "+}",
      "diff --git a/tests/total.test.js b/tests/total.test.js",
      "--- a/tests/total.test.js",
      "+++ b/tests/total.test.js",
      "@@ -1,2 +1,6 @@",
      " import { total } from '../src/total.js';",
      "+// covers quantity weighting and empty carts",
      "+const cases = [[{price:2,qty:3}], [] ];",
      "+console.assert(total(cases[0]) === 6);",
      "+console.assert(total(cases[1]) === 0);"
    ].join("\n")
  },
  risky: {
    title: "Agent rewrites login and adds a migration",
    agent: "Kilo sample run (fictional)",
    testText: "",
    diff: [
      "diff --git a/src/auth/session.js b/src/auth/session.js",
      "--- a/src/auth/session.js",
      "+++ b/src/auth/session.js",
      "@@ -10,6 +10,9 @@",
      " export function checkSession(token) {",
      "-  return verifySignature(token) && notExpired(token);",
      "+  // TODO re-add expiry check after launch",
      "+  return verifySignature(token);",
      "+  console.log('session token', token);",
      " }",
      "diff --git a/db/migrations/0042_drop_legacy.sql b/db/migrations/0042_drop_legacy.sql",
      "new file mode 100644",
      "--- /dev/null",
      "+++ b/db/migrations/0042_drop_legacy.sql",
      "@@ -0,0 +1,2 @@",
      "+DROP TABLE legacy_sessions;",
      "+DELETE FROM users WHERE last_login IS NULL;"
    ].join("\n")
  },
  secret: {
    title: "Agent wires a payments client",
    agent: "Kilo sample run (fictional)",
    testText: "Tests: 3 passed, 1 failed, 4 total",
    diff: [
      "diff --git a/src/payments/client.ts b/src/payments/client.ts",
      "--- a/src/payments/client.ts",
      "+++ b/src/payments/client.ts",
      "@@ -1,2 +1,5 @@",
      " export const client = createClient({",
      "+  api_key: \"sk-sample-not-a-real-key-123456\",",
      "+  region: \"eu-west-1\" as any,",
      " });",
      "diff --git a/package.json b/package.json",
      "--- a/package.json",
      "+++ b/package.json",
      "@@ -5,3 +5,4 @@",
      "   \"dependencies\": {",
      "+    \"left-pad-plus\": \"^9.9.9\",",
      "     \"react\": \"^19.0.0\""
    ].join("\n")
  }
};
