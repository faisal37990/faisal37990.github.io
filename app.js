function updateRubric() {
  const axes = [
    ["s-corr", "v-corr", 0.40],
    ["s-sch", "v-sch", 0.20],
    ["s-det", "v-det", 0.15],
    ["s-iso", "v-iso", 0.15],
    ["s-eff", "v-eff", 0.10],
  ];
  let total = 0;
  for (const [sid, vid, w] of axes) {
    const val = Number(document.getElementById(sid).value) / 100;
    document.getElementById(vid).textContent = val.toFixed(2);
    total += val * w;
  }
  document.getElementById("rubric-result").textContent = total.toFixed(4);
}

function comb(n, k) {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= k; i++) {
    res = (res * (n - k + i)) / i;
  }
  return res;
}

function updatePassK() {
  const n = Math.max(1, parseInt(document.getElementById("pk-n").value || "1", 10));
  const c = Math.max(0, Math.min(n, parseInt(document.getElementById("pk-c").value || "0", 10)));
  const k = Math.max(1, Math.min(n, parseInt(document.getElementById("pk-k").value || "1", 10)));
  const score = n - c < k ? 1.0 : 1.0 - comb(n - c, k) / comb(n, k);
  document.getElementById("passk-result").textContent = score.toFixed(4);
}

["s-corr", "s-sch", "s-det", "s-iso", "s-eff"].forEach((id) => {
  document.getElementById(id).addEventListener("input", updateRubric);
});
["pk-n", "pk-c", "pk-k"].forEach((id) => {
  document.getElementById(id).addEventListener("input", updatePassK);
});

function normalizeLogLine(line) {
  return line
    .replace(/\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/g, "<TS>")
    .replace(/\bnode-\d+\b/g, "node-<*>")
    .replace(/\b\d+(\.\d+)?\b/g, "<NUM>");
}

function updateCompactBench() {
  const raw = document.getElementById("cb-input").value || "";
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const sinkCount = Math.max(1, parseInt(document.getElementById("cb-sink").value || "2", 10));
  const winCount = Math.max(4, parseInt(document.getElementById("cb-win").value || "24", 10));

  const counts = new Map();
  const preservedCritical = [];
  let totalCritical = 0;

  for (const line of lines) {
    const isCritical = /\b(ERROR|WARN|FAIL|EXCEPTION)\b/i.test(line);
    if (isCritical) {
      totalCritical += 1;
      preservedCritical.push(line);
    } else {
      const tmpl = normalizeLogLine(line);
      counts.set(tmpl, (counts.get(tmpl) || 0) + 1);
    }
  }

  const compactedLines = [];
  for (const [tmpl, cnt] of counts.entries()) {
    compactedLines.push(`[x${cnt}] ${tmpl}`);
  }
  for (const crit of preservedCritical) {
    compactedLines.push(`[KEEP] ${crit}`);
  }

  const rawTokens = raw.trim() ? raw.trim().split(/\s+/) : [];
  const compactedText = compactedLines.join("\n");
  const compTokens = compactedText.trim() ? compactedText.trim().split(/\s+/) : [];
  const ratio = compTokens.length > 0 ? rawTokens.length / compTokens.length : 1.0;

  const kvCap = sinkCount + winCount;
  const keptKv = Math.min(rawTokens.length, kvCap);
  const evictedKv = Math.max(0, rawTokens.length - kvCap);
  const recallPct = totalCritical === 0 ? 100 : Math.round((preservedCritical.length / totalCritical) * 100);

  document.getElementById("cb-ratio").textContent = `${ratio.toFixed(2)}x`;
  document.getElementById("cb-templates").textContent = String(counts.size + preservedCritical.length);
  document.getElementById("cb-recall").textContent = `${recallPct}%`;
  document.getElementById("cb-kv").textContent = `${keptKv} / ${evictedKv}`;
  document.getElementById("cb-preview").textContent = compactedText || "(enter log lines above)";
}

["cb-input", "cb-sink", "cb-win"].forEach((id) => {
  document.getElementById(id).addEventListener("input", updateCompactBench);
});

function updateBigQueryGuard() {
  const sql = document.getElementById("bq-sql").value || "";
  const scanGb = Math.max(0, parseFloat(document.getElementById("bq-gb").value || "0"));
  const capUsd = Math.max(0, parseFloat(document.getElementById("bq-cap").value || "5"));
  const costUsd = (scanGb / 1024) * 6.25;
  const issues = [];

  if (/\bSELECT\s+\*/i.test(sql)) {
    issues.push("[HIGH] SELECT * scans every column; project only required fields.");
  }
  if (/\bCROSS\s+JOIN\b/i.test(sql)) {
    issues.push("[HIGH] CROSS JOIN detected; verify row cardinality or use an equi-join.");
  }
  const hasWhere = /\bWHERE\b/i.test(sql);
  const hasPartition = /\b(_PARTITIONDATE|_PARTITIONTIME|DATE\(|TIMESTAMP|event_date|valid_from|ingest_ts)\b/i.test(sql);
  if (!hasWhere || !hasPartition) {
    issues.push("[MEDIUM] Missing partition-pruning predicate in WHERE clause.");
  }
  if (costUsd > capUsd) {
    issues.push(`[CRITICAL] Dry-run scan ($${costUsd.toFixed(4)}) exceeds $${capUsd.toFixed(2)} cap.`);
  }

  const passed = issues.filter((i) => i.startsWith("[HIGH]") || i.startsWith("[CRITICAL]")).length === 0;
  document.getElementById("bq-cost").textContent = `$${costUsd.toFixed(4)}`;
  document.getElementById("bq-status").textContent = passed ? "PASS" : "BLOCK";
  document.getElementById("bq-flags").textContent = String(issues.length);
  document.getElementById("bq-report").textContent = issues.length ? issues.join("\n") : "All FinOps & partition-pruning checks passed.";
}

["bq-sql", "bq-gb", "bq-cap"].forEach((id) => {
  document.getElementById(id).addEventListener("input", updateBigQueryGuard);
});

function updateGCI() {
  const f1 = parseFloat(document.getElementById("gci-f1").value || "0");
  const f2 = parseFloat(document.getElementById("gci-f2").value || "0");
  const f3 = parseFloat(document.getElementById("gci-f3").value || "0");
  const r = Math.max(1.05, parseFloat(document.getElementById("gci-r").value || "2.0"));
  const eps21 = f2 - f1;
  const eps32 = f3 - f2;
  if (eps21 === 0) {
    document.getElementById("gci-p").textContent = "INF";
    document.getElementById("gci-ext").textContent = f1.toFixed(4);
    document.getElementById("gci-fine").textContent = "0.0000%";
    document.getElementById("gci-mono").textContent = "EXACT";
    return;
  }
  const ratio = eps32 / eps21;
  const mono = ratio > 1.0;
  const p = Math.log(Math.abs(ratio)) / Math.log(r);
  const rp = Math.pow(r, p);
  const fExt = rp !== 1.0 ? f1 - eps21 / (rp - 1.0) : f1;
  const denom = Math.abs(f1) || 1.0;
  const gciFine = rp !== 1.0 ? (1.25 * Math.abs(eps21 / denom) / Math.abs(rp - 1.0)) * 100.0 : 0.0;

  document.getElementById("gci-p").textContent = Number.isFinite(p) ? p.toFixed(4) : "N/A";
  document.getElementById("gci-ext").textContent = Number.isFinite(fExt) ? fExt.toFixed(4) : "N/A";
  document.getElementById("gci-fine").textContent = Number.isFinite(gciFine) ? `${gciFine.toFixed(4)}%` : "N/A";
  document.getElementById("gci-mono").textContent = mono ? "MONOTONE" : "OSCILLATORY";
}

["gci-f1", "gci-f2", "gci-f3", "gci-r"].forEach((id) => {
  document.getElementById(id).addEventListener("input", updateGCI);
});

updateRubric();
updatePassK();
updateCompactBench();
updateBigQueryGuard();
updateGCI();

function initProjectFilters() {
  const bar = document.getElementById("project-filters");
  if (!bar) return;
  const cards = Array.from(document.querySelectorAll("#projects .card-grid .card"));
  const buckets = {
    eval: /terminal-bench|compactbench|agentic-llm|rlvr|contamination|trace-replay|rag-retrieval|sql-agent|structured-output|judge-calibrator|multi-agent-orchestration|synthetic-data-quality|prompt-injection|vector-index|statistical-power|guardrails|reasoning-verifier|rubric-consistency|awesome-terminalbench/i,
    mcp: /mcp|pipeline-diagnostic|fde|rag-retrieval|sql-agent|structured-output|multi-agent-orchestration|prompt-injection|guardrails/i,
    data: /bigquery|iceberg|cdc|data-contract|pipeline-diagnostic|sql-agent|vector-index|multi-cloud-lakehouse|dbt-warehouse/i,
    infra: /harbor|sandbox-security|serving-slo|scientific-verifier|cuda-hpc|vector-index|cost-finops|multi-cloud-lakehouse|guardrails/i,
  };
  bar.querySelectorAll(".filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      bar.querySelectorAll(".filter-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const mode = btn.getAttribute("data-filter") || "all";
      cards.forEach((card) => {
        const title = (card.querySelector("h3") || {}).textContent || "";
        const show = mode === "all" || (buckets[mode] && buckets[mode].test(title));
        card.style.display = show ? "" : "none";
      });
    });
  });
}
initProjectFilters();
