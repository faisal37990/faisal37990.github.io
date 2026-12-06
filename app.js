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
updateRubric();
updatePassK();
