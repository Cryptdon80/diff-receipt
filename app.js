import { SAMPLES, buildReceipt, receiptMarkdown, redactSecrets } from "./core.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let currentReceipt = null;

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3200);
}

// Menu: hamburger lines become an X, words with small arrows.
const burger = $("burger"), menu = $("menu");
function setMenu(open) {
  burger.classList.toggle("open", open);
  menu.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  menu.setAttribute("aria-hidden", String(!open));
}
burger.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
menu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) entry.target.classList.add("in");
}, { threshold: 0.1 });
document.querySelectorAll(".reveal").forEach(el => observer.observe(el));

// 3D tilt on the terminal card.
const terminal = $("terminalCard");
if (matchMedia("(pointer:fine)").matches) {
  terminal.parentElement.addEventListener("pointermove", e => {
    const r = terminal.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    terminal.style.transform = `rotateY(${x * 15}deg) rotateX(${-y * 11}deg) rotate(1deg)`;
  });
  terminal.parentElement.addEventListener("pointerleave", () => { terminal.style.transform = ""; });
}

function verdictClass(receipt) {
  if (receipt.verdict.startsWith("Do not")) return "bad";
  if (receipt.verdict.startsWith("Merge only")) return "warn";
  return "ok";
}

function renderDiff(diffText) {
  const lines = redactSecrets(diffText).split("\n");
  $("diffView").innerHTML = lines.map(line => {
    let cls = "ctx";
    if (line.startsWith("diff --git") || line.startsWith("@@") || line.startsWith("---") || line.startsWith("+++")) cls = "meta";
    else if (line.startsWith("+")) cls = "add";
    else if (line.startsWith("-")) cls = "del";
    return `<span class="${cls}">${esc(line) || " "}</span>`;
  }).join("");
}

function generate() {
  const receipt = buildReceipt({
    title: $("title").value.trim(),
    agent: $("agent").value.trim(),
    diffText: $("diffText").value,
    testText: $("testText").value,
    notes: $("notes").value.trim()
  });
  currentReceipt = receipt;
  const cls = verdictClass(receipt);

  $("statScore").textContent = receipt.score;
  $("statFiles").textContent = receipt.totals.files;
  $("statTests").textContent = receipt.evidence.passed + " / " + receipt.evidence.failed;
  $("receiptTitle").textContent = receipt.title;
  $("receiptMeta").textContent = `${receipt.agent}. Receipt ${receipt.code}. ${receipt.totals.files} file(s), +${receipt.totals.additions} / -${receipt.totals.deletions}, ${receipt.totals.hunks} hunk(s).`;
  $("scoreValue").textContent = receipt.score;
  $("scoreValue").style.color = cls === "bad" ? "var(--red)" : cls === "warn" ? "var(--amber)" : "var(--lime)";
  $("scoreFill").style.width = receipt.score + "%";
  const verdict = $("verdict");
  verdict.className = "verdict " + cls;
  verdict.textContent = receipt.verdict + ". Risk score " + receipt.score + " of 100 from " + receipt.findings.length + " named finding(s).";

  const maxChurn = Math.max(1, ...receipt.files.map(f => f.additions + f.deletions));
  $("fileList").innerHTML = receipt.files.length ? receipt.files.map(f => `
    <div class="file-row">
      <span class="kind ${esc(f.kind)}">${esc(f.kind)}</span>
      <span class="path">${esc(f.path)}</span>
      <span class="counts">${esc(f.status)} <b class="add">+${f.additions}</b> <b class="del">-${f.deletions}</b></span>
      <span class="churn"><span class="a" style="width:${(f.additions / maxChurn) * 100}%"></span><span class="d" style="width:${(f.deletions / maxChurn) * 100}%"></span></span>
    </div>`).join("")
    : '<p class="muted">No files parsed. Paste a git diff to begin.</p>';

  $("evidenceLine").textContent = receipt.evidence.status === "missing"
    ? "No test output attached. The receipt says so, loudly."
    : `Read as ${receipt.evidence.runner}: ${receipt.evidence.passed} passed, ${receipt.evidence.failed} failed, ${receipt.evidence.skipped} skipped.`;

  $("findingList").innerHTML = receipt.findings.length ? receipt.findings.map(f => `
    <li><span class="lvl ${esc(f.level)}">${esc(f.level)} ${f.points > 0 ? "+" : ""}${f.points}</span>
    <span><strong>${esc(f.rule)}</strong><small>${esc(redactSecrets(f.detail))}</small></span></li>`).join("")
    : '<li><span class="lvl good">clear</span><span><strong>No rule fired</strong><small>Normal review still applies.</small></span></li>';

  $("sealLine").textContent = "Seal " + receipt.hash + ". Paste the same diff and test output anywhere DiffReceipt runs and you get this exact seal.";

  const top = receipt.findings[0];
  $("terminalBody").innerHTML = [
    `<span class="dim">$</span> diffreceipt seal ${esc(receipt.code)}`,
    `change   ${esc(receipt.title)}`,
    `files    ${receipt.totals.files} touched, <span class="ok">+${receipt.totals.additions}</span> / <span class="bad">-${receipt.totals.deletions}</span>`,
    `tests    ${receipt.evidence.passed} passed, ${receipt.evidence.failed} failed <span class="dim">(${esc(receipt.evidence.runner)})</span>`,
    `risk     <span class="${cls}">${receipt.score} / 100</span>`,
    top ? `top flag ${esc(top.rule)} <span class="dim">(${top.points > 0 ? "+" : ""}${top.points})</span>` : `top flag none`,
    `verdict  <span class="${cls}">${esc(receipt.verdict)}</span>`,
    `seal     <span class="dim">${esc(receipt.hash.slice(0, 24))}...</span>`
  ].join("\n");

  renderDiff($("diffText").value);
  $("builderMsg").textContent = "Receipt " + receipt.code + " generated locally. Nothing was uploaded.";
  return receipt;
}

function loadSample(name) {
  const sample = SAMPLES[name];
  if (!sample) return;
  $("title").value = sample.title;
  $("agent").value = sample.agent;
  $("diffText").value = sample.diff;
  $("testText").value = sample.testText;
  $("notes").value = "";
  document.querySelectorAll("[data-sample]").forEach(btn => btn.classList.toggle("active", btn.dataset.sample === name));
  generate();
}

document.querySelectorAll("[data-sample]").forEach(btn => {
  btn.addEventListener("click", () => { loadSample(btn.dataset.sample); toast("Sample loaded. Receipt regenerated."); });
});
$("heroRisky").addEventListener("click", () => {
  loadSample("risky");
  document.getElementById("receipt").scrollIntoView({ behavior: "smooth" });
});
$("generateBtn").addEventListener("click", () => { generate(); toast("Receipt generated: " + currentReceipt.code); });
for (const id of ["title", "agent", "diffText", "testText", "notes"]) {
  $(id).addEventListener("input", () => {
    document.querySelectorAll("[data-sample]").forEach(btn => btn.classList.remove("active"));
  });
}

$("copyMdBtn").addEventListener("click", async () => {
  const md = receiptMarkdown(currentReceipt);
  try {
    await navigator.clipboard.writeText(md);
    toast("Markdown receipt copied. Paste it on the pull request.");
  } catch {
    toast("Clipboard blocked here. Use the download button instead.");
  }
});

$("downloadMdBtn").addEventListener("click", () => {
  const blob = new Blob([receiptMarkdown(currentReceipt)], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "diffreceipt-" + currentReceipt.code.toLowerCase() + ".md";
  a.click();
  URL.revokeObjectURL(a.href);
  toast("Markdown receipt downloaded");
});

loadSample("safe");

/* Next loop 26 Dec: side-by-side agent diff vs human receipt */
(function(){function go(){if(document.getElementById('next26'))return;var s=document.createElement('section');s.id='next26';s.style.cssText='max-width:1100px;margin:32px auto;padding:24px;border:2px solid #38bdf8;border-radius:18px;font-family:system-ui;background:#06121d;color:#fff';s.innerHTML='<h2>Side-by-Side: Agent Diff vs Human Receipt</h2><p>Paste what the agent changed on the left and the human-readable receipt on the right. Compare line-by-line, get a match verdict, save and export.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:16px"><label>Agent diff<textarea id=n26a rows=8 style="width:100%">+ added login guard\n+ fixed null check\n- removed dead code</textarea></label><label>Human receipt<textarea id=n26h rows=8 style="width:100%">Login is now guarded.\nNull crash fixed.\nDead code removed.</textarea></label></div><p><button id=n26cmp type=button>Compare side-by-side</button> <button id=n26exp type=button>Export comparison</button></p><pre id=n26out aria-live=polite style="white-space:pre-wrap">Ready to compare.</pre>';(document.querySelector('main')||document.body).appendChild(s);var last=null;document.getElementById('n26cmp').onclick=function(){var a=document.getElementById('n26a').value.split(/\n/).filter(Boolean),h=document.getElementById('n26h').value.split(/\n/).filter(Boolean),n=Math.max(a.length,h.length),rows=[];for(var i=0;i<n;i++)rows.push((a[i]||'(missing)')+'  ||  '+(h[i]||'(missing)'));var score=n?Math.round(Math.min(a.length,h.length)/n*100):0;last={feature:'side-by-side agent diff vs human receipt',at:new Date().toISOString(),agentLines:a,humanLines:h,coverage:score,verdict:score===100?'PASS: every diff line has a human receipt line':'CHECK: '+Math.abs(a.length-h.length)+' line(s) unmatched'};localStorage.setItem('diff-next26',JSON.stringify(last));document.getElementById('n26out').textContent=rows.join('\n')+'\n\n'+last.verdict+' ('+score+'% coverage)'};document.getElementById('n26exp').onclick=function(){if(!last)document.getElementById('n26cmp').click();var x=document.createElement('a');x.href=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'}));x.download='diff-receipt-side-by-side.json';x.click()}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go()})();
