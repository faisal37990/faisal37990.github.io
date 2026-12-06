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

updateRubric();
updatePassK();
updateCompactBench();
