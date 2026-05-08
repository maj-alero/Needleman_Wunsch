/* ── DOM refs ───────────────────────────────────────────────────── */
const seq1Input   = document.getElementById("seq1");
const seq2Input   = document.getElementById("seq2");
const matchInput  = document.getElementById("match");
const mismatchInput = document.getElementById("mismatch");
const gapInput    = document.getElementById("gap");
const alignBtn    = document.getElementById("alignBtn");
const swapBtn     = document.getElementById("swapBtn");
const errorBox    = document.getElementById("errorBox");
const resultPanel = document.getElementById("resultPanel");
const alignDisp   = document.getElementById("alignmentDisplay");
const matrixCont  = document.getElementById("matrixContainer");

/* ── Stat elements ──────────────────────────────────────────────── */
const statScore      = document.getElementById("statScore");
const statIdentity   = document.getElementById("statIdentity");
const statLength     = document.getElementById("statLength");
const statMatches    = document.getElementById("statMatches");
const statMismatches = document.getElementById("statMismatches");
const statGaps       = document.getElementById("statGaps");

/* ── Sequence length counters ───────────────────────────────────── */
function updateLen(textarea, display) {
  const val = textarea.value.replace(/\s/g, "").toUpperCase();
  display.textContent = val.length + " bp";
}
seq1Input.addEventListener("input", () => updateLen(seq1Input, document.getElementById("len1")));
seq2Input.addEventListener("input", () => updateLen(seq2Input, document.getElementById("len2")));

/* ── Swap sequences ─────────────────────────────────────────────── */
swapBtn.addEventListener("click", () => {
  [seq1Input.value, seq2Input.value] = [seq2Input.value, seq1Input.value];
  updateLen(seq1Input, document.getElementById("len1"));
  updateLen(seq2Input, document.getElementById("len2"));
});

/* ── Example buttons ────────────────────────────────────────────── */
document.querySelectorAll(".example-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    seq1Input.value = btn.dataset.s1;
    seq2Input.value = btn.dataset.s2;
    updateLen(seq1Input, document.getElementById("len1"));
    updateLen(seq2Input, document.getElementById("len2"));
  });
});

/* ── Run alignment ──────────────────────────────────────────────── */
alignBtn.addEventListener("click", runAlignment);
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") runAlignment();
});

async function runAlignment() {
  hideError();
  setLoading(true);

  const payload = {
    seq1:     seq1Input.value.trim(),
    seq2:     seq2Input.value.trim(),
    match:    parseInt(matchInput.value),
    mismatch: parseInt(mismatchInput.value),
    gap:      parseInt(gapInput.value),
  };

  try {
    const res = await fetch("/align", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      showError(data.error || "Unknown error from server.");
      return;
    }

    renderResults(data);
  } catch (err) {
    showError("Network error: could not reach the server.");
  } finally {
    setLoading(false);
  }
}

/* ── Render results ─────────────────────────────────────────────── */
function renderResults(data) {
  const { seq1, seq2, match_line, score, stats, score_matrix, traceback_path } = data;

  // Stats
  statScore.textContent      = score;
  statIdentity.textContent   = stats.identity + "%";
  statLength.textContent     = stats.length;
  statMatches.textContent    = stats.matches;
  statMismatches.textContent = stats.mismatches;
  statGaps.textContent       = stats.gaps;

  // Colour score based on value
  statScore.style.color = score >= 0 ? "var(--green)" : "var(--red)";

  // Aligned sequences
  renderAlignment(seq1, seq2, match_line);

  // Score matrix
  renderMatrix(score_matrix, traceback_path, data.seq1.replace(/-/g,""), data.seq2.replace(/-/g,""));

  resultPanel.classList.remove("hidden");
  resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ── Alignment display ──────────────────────────────────────────── */
const CHUNK = 60;

function renderAlignment(s1, s2, ml) {
  alignDisp.innerHTML = "";

  for (let i = 0; i < s1.length; i += CHUNK) {
    const chunk1 = s1.slice(i, i + CHUNK);
    const chunk2 = s2.slice(i, i + CHUNK);
    const chunkM = ml.slice(i, i + CHUNK);
    const pos    = i + 1;

    alignDisp.appendChild(makeAlnRow("SEQ 1", chunk1, chunkM, "seq1-char"));
    alignDisp.appendChild(makeMatchRow(chunkM));
    alignDisp.appendChild(makeAlnRow("SEQ 2", chunk2, chunkM, "seq2-char"));

    if (i + CHUNK < s1.length) {
      const spacer = document.createElement("div");
      spacer.style.height = ".6rem";
      alignDisp.appendChild(spacer);
    }
  }
}

function makeAlnRow(label, seq, matchLine, cls) {
  const row = document.createElement("div");
  row.className = "aln-row";

  const lbl = document.createElement("span");
  lbl.className = "aln-row-label";
  lbl.textContent = label;
  row.appendChild(lbl);

  const seqSpan = document.createElement("span");
  seqSpan.className = "aln-seq";

  for (let k = 0; k < seq.length; k++) {
    const ch = document.createElement("span");
    ch.className = "aln-char";
    ch.textContent = seq[k];

    const m = matchLine[k];
    if (seq[k] === "-") {
      ch.classList.add("gap");
    } else if (m === "|") {
      ch.classList.add("match");
    } else if (m === ".") {
      ch.classList.add("mismatch");
    } else {
      ch.classList.add("neutral");
    }
    seqSpan.appendChild(ch);
  }
  row.appendChild(seqSpan);
  return row;
}

function makeMatchRow(ml) {
  const row = document.createElement("div");
  row.className = "aln-row match-line";

  const lbl = document.createElement("span");
  lbl.className = "aln-row-label";
  row.appendChild(lbl);

  const seqSpan = document.createElement("span");
  seqSpan.className = "aln-seq";
  for (const ch of ml) {
    const span = document.createElement("span");
    span.className = "aln-char neutral";
    span.textContent = ch;
    seqSpan.appendChild(span);
  }
  row.appendChild(seqSpan);
  return row;
}

/* ── Score matrix ───────────────────────────────────────────────── */
function renderMatrix(matrix, tbPath, origSeq1, origSeq2) {
  // Build a Set of "i,j" strings for O(1) lookup
  const tbSet = new Set(tbPath.map(([i, j]) => `${i},${j}`));

  const m = matrix.length - 1;
  const n = matrix[0].length - 1;

  // Cap matrix display at 30x30 to avoid DOM overload
  const maxDisplay = 30;
  const rowLimit = Math.min(m, maxDisplay);
  const colLimit = Math.min(n, maxDisplay);
  const truncated = m > maxDisplay || n > maxDisplay;

  const table = document.createElement("table");

  // Header row: col labels
  const thead = document.createElement("thead");
  const hRow  = document.createElement("tr");
  hRow.appendChild(th("")); // empty corner
  hRow.appendChild(th("ε")); // gap init column
  for (let j = 0; j < colLimit; j++) {
    hRow.appendChild(th(origSeq2[j] || ""));
  }
  thead.appendChild(hRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  for (let i = 0; i <= rowLimit; i++) {
    const tr = document.createElement("tr");

    // Row label
    const rowLabel = i === 0 ? "ε" : (origSeq1[i - 1] || "");
    tr.appendChild(th(rowLabel));

    for (let j = 0; j <= colLimit; j++) {
      const td = document.createElement("td");
      td.textContent = matrix[i][j];
      if (tbSet.has(`${i},${j}`)) {
        td.classList.add("traceback");
      }
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  matrixCont.innerHTML = "";

  if (truncated) {
    const note = document.createElement("div");
    note.style.cssText = "padding:.5rem 1rem;font-family:var(--font-mono);font-size:.7rem;color:var(--yellow);border-bottom:1px solid var(--border);";
    note.textContent = `⚠ Matrix truncated to ${maxDisplay}×${maxDisplay} for display. Full alignment used all ${m}×${n} cells.`;
    matrixCont.appendChild(note);
  }

  matrixCont.appendChild(table);
}

function th(text) {
  const el = document.createElement("th");
  el.textContent = text;
  return el;
}

/* ── UI helpers ─────────────────────────────────────────────────── */
function setLoading(on) {
  if (on) {
    alignBtn.classList.add("loading");
    alignBtn.querySelector(".btn-text").textContent = "ALIGNING";
    alignBtn.querySelector(".btn-arrow").innerHTML = '<span class="loading-spinner"></span>';
  } else {
    alignBtn.classList.remove("loading");
    alignBtn.querySelector(".btn-text").textContent = "RUN ALIGNMENT";
    alignBtn.querySelector(".btn-arrow").textContent = "→";
  }
}

function showError(msg) {
  errorBox.textContent = "⚠ " + msg;
  errorBox.classList.remove("hidden");
}

function hideError() {
  errorBox.classList.add("hidden");
  errorBox.textContent = "";
}
