from flask import Flask, render_template, request, jsonify
import json

app = Flask(__name__)

# ── Scoring parameters ────────────────────────────────────────────────────────
MATCH_SCORE    =  2
MISMATCH_SCORE = -1
GAP_PENALTY    = -2

DNA_BASES = set("ACGT")


def validate_sequence(seq: str) -> tuple[bool, str]:
    seq = seq.upper().strip()
    if not seq:
        return False, "Sequence cannot be empty."
    invalid = set(seq) - DNA_BASES
    if invalid:
        return False, f"Invalid characters: {', '.join(sorted(invalid))}. Only A, C, G, T are allowed."
    if len(seq) > 500:
        return False, "Sequence too long. Maximum length is 500 bases."
    return True, seq


def needleman_wunsch(seq1: str, seq2: str,
                     match: int = MATCH_SCORE,
                     mismatch: int = MISMATCH_SCORE,
                     gap: int = GAP_PENALTY):
    """
    Needleman-Wunsch global alignment.
    Returns aligned sequences, score matrix, traceback matrix, and final score.
    """
    m, n = len(seq1), len(seq2)

    # Initialise score and traceback matrices
    score = [[0] * (n + 1) for _ in range(m + 1)]
    trace = [[""] * (n + 1) for _ in range(m + 1)]  # "D"iag, "U"p, "L"eft

    for i in range(1, m + 1):
        score[i][0] = i * gap
        trace[i][0] = "U"
    for j in range(1, n + 1):
        score[0][j] = j * gap
        trace[0][j] = "L"

    # Fill
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            s = match if seq1[i - 1] == seq2[j - 1] else mismatch
            diag = score[i - 1][j - 1] + s
            up   = score[i - 1][j]     + gap
            left = score[i][j - 1]     + gap

            best = max(diag, up, left)
            score[i][j] = best

            if best == diag:
                trace[i][j] = "D"
            elif best == up:
                trace[i][j] = "U"
            else:
                trace[i][j] = "L"

    # Traceback
    aligned1, aligned2, traceback_path = [], [], []
    i, j = m, n
    while i > 0 or j > 0:
        traceback_path.append((i, j))
        t = trace[i][j]
        if t == "D":
            aligned1.append(seq1[i - 1])
            aligned2.append(seq2[j - 1])
            i -= 1; j -= 1
        elif t == "U":
            aligned1.append(seq1[i - 1])
            aligned2.append("-")
            i -= 1
        else:
            aligned1.append("-")
            aligned2.append(seq2[j - 1])
            j -= 1
    traceback_path.append((0, 0))

    aligned1 = "".join(reversed(aligned1))
    aligned2 = "".join(reversed(aligned2))

    # Build match line
    match_line = ""
    for a, b in zip(aligned1, aligned2):
        if a == b:
            match_line += "|"
        elif a == "-" or b == "-":
            match_line += " "
        else:
            match_line += "."

    # Stats
    matches    = match_line.count("|")
    mismatches = match_line.count(".")
    gaps       = match_line.count(" ")
    length     = len(aligned1)
    identity   = round(matches / length * 100, 1) if length else 0

    return {
        "seq1":           aligned1,
        "seq2":           aligned2,
        "match_line":     match_line,
        "score":          score[m][n],
        "score_matrix":   score,
        "trace_matrix":   trace,
        "traceback_path": traceback_path,
        "stats": {
            "length":     length,
            "matches":    matches,
            "mismatches": mismatches,
            "gaps":       gaps,
            "identity":   identity,
        },
        "params": {
            "match":    match,
            "mismatch": mismatch,
            "gap":      gap,
        }
    }


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/align", methods=["POST"])
def align():
    data = request.get_json()

    raw1 = data.get("seq1", "")
    raw2 = data.get("seq2", "")

    try:
        match    = int(data.get("match",    MATCH_SCORE))
        mismatch = int(data.get("mismatch", MISMATCH_SCORE))
        gap      = int(data.get("gap",      GAP_PENALTY))
    except (ValueError, TypeError):
        return jsonify({"error": "Scoring parameters must be integers."}), 400

    ok1, res1 = validate_sequence(raw1)
    if not ok1:
        return jsonify({"error": f"Sequence 1: {res1}"}), 400

    ok2, res2 = validate_sequence(raw2)
    if not ok2:
        return jsonify({"error": f"Sequence 2: {res2}"}), 400

    result = needleman_wunsch(res1, res2, match, mismatch, gap)
    return jsonify(result)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
