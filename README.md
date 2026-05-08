# NW Aligner — Global DNA Sequence Alignment

A full-stack web app implementing the **Needleman-Wunsch** global alignment algorithm for DNA sequences.

Built with **Flask** (backend) + **HTML/CSS/JS** (frontend).

---

## Project Structure

```
dna_aligner/
├── app.py                  # Flask app + NW algorithm
├── requirements.txt
├── templates/
│   └── index.html          # Main UI
└── static/
    ├── css/
    │   └── style.css
    └── js/
        └── main.js         # API calls + DOM rendering
```

---

## Setup & Run

### 1. Create a virtual environment (recommended)
```bash
python -m venv venv
source venv/bin/activate        # Mac/Linux
venv\Scripts\activate           # Windows
```

### 2. Install dependencies
```bash
pip install -r requirements.txt
```

### 3. Run the app
```bash
python app.py
```

### 4. Open in browser
```
http://localhost:5000
```

---

## Features

- **Needleman-Wunsch** global alignment (pure Python, no external bio libraries)
- **Configurable scoring** — match, mismatch, gap penalty
- **Visual alignment display** — colour-coded matches (green), mismatches (red), gaps (yellow)
- **Full score matrix** with traceback path highlighted
- **Alignment statistics** — score, % identity, length, matches, mismatches, gaps
- **Input validation** — only A, C, G, T accepted; max 500 bp per sequence
- **3 example pairs** pre-loaded for quick testing

---

## API

### POST `/align`

**Request body (JSON):**
```json
{
  "seq1":     "GCATGCG",
  "seq2":     "GATTACA",
  "match":    2,
  "mismatch": -1,
  "gap":      -2
}
```

**Response (JSON):**
```json
{
  "seq1":           "GCA-TGCG",
  "seq2":           "G-ATTACA",
  "match_line":     "| | || |",
  "score":          0,
  "score_matrix":   [[...]],
  "trace_matrix":   [[...]],
  "traceback_path": [[8,7], ...],
  "stats": {
    "length":     8,
    "matches":    5,
    "mismatches": 1,
    "gaps":       2,
    "identity":   62.5
  },
  "params": { "match": 2, "mismatch": -1, "gap": -2 }
}
```

---

## Algorithm

The Needleman-Wunsch algorithm runs in **O(mn)** time and space where m and n are the lengths of the two sequences.

**Scoring:**
- Match: +2 (default)
- Mismatch: -1 (default)
- Gap: -2 (default, linear gap penalty)

Traceback follows the optimal path from cell (m, n) back to (0, 0), producing the globally optimal alignment.
