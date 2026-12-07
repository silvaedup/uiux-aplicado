#!/usr/bin/env python3
"""Compara modos de busca da base local: P@1, Recall@3, MRR@5. Uso: python3 run_retrieval_benchmark.py [--json out.json]"""
import json, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "scripts"))
import search_knowledge as sk  # noqa: E402

docs = sk.load()
QFILE = sys.argv[sys.argv.index("--queries") + 1] if "--queries" in sys.argv else "queries_dev.jsonl"
qs = [json.loads(l) for l in (HERE / QFILE).read_text(encoding="utf-8").splitlines() if l.strip()]
out = {}
for mode in ("substring", "bm25-plain", "bm25"):
    p1 = r3 = mrr = 0.0
    misses = []
    for q in qs:
        ids = [d["id"] for _, d in sk.search(q["q"], docs, limit=5, mode=mode)]
        rel = set(q["relevant"])
        p1 += 1 if ids[:1] and ids[0] in rel else 0
        r3 += len(rel & set(ids[:3])) / len(rel)
        rank = next((i + 1 for i, x in enumerate(ids) if x in rel), None)
        mrr += 1 / rank if rank else 0
        if not (ids[:1] and ids[0] in rel):
            misses.append({"q": q["q"], "top3": ids[:3], "relevant": q["relevant"]})
    n = len(qs)
    out[mode] = {"n": n, "P@1": round(p1 / n, 3), "Recall@3": round(r3 / n, 3), "MRR@5": round(mrr / n, 3), "misses_at_1": misses}
for m, r in out.items():
    print(f"{m:11s} P@1={r['P@1']:.3f}  Recall@3={r['Recall@3']:.3f}  MRR@5={r['MRR@5']:.3f}  erros@1={len(r['misses_at_1'])}")
if "--json" in sys.argv:
    Path(sys.argv[sys.argv.index("--json") + 1]).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
