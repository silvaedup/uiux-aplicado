#!/usr/bin/env python3
"""Concordância do juiz consigo mesmo: compara judge.json e judge_2.json (segunda chamada independente) por critério.
Uso: judge_agreement.py  → grava results/judge_agreement.json com ids completos das execuções."""
import json
from pathlib import Path

B = Path(__file__).resolve().parent.parent
agree = total = 0
dis = []
for d in sorted((B / "runs").iterdir()):
    j1, j2 = d / "judge.json", d / "judge_2.json"
    if not (j1.exists() and j2.exists()):
        continue
    a = {c["id"]: c["pass"] for c in json.loads(j1.read_text()).get("criteria", [])}
    b = {c["id"]: c["pass"] for c in json.loads(j2.read_text()).get("criteria", [])}
    for k in sorted(a.keys() & b.keys()):
        total += 1
        if a[k] == b[k]:
            agree += 1
        else:
            dis.append({"run_id": d.name, "criterion": k, "judge_1": a[k], "judge_2": b[k]})
out = {"agreement": agree, "total": total, "rate": round(agree / total, 3) if total else None, "disagreements": dis}
(B / "results/judge_agreement.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
print(agree, total, out["rate"], len(dis))
