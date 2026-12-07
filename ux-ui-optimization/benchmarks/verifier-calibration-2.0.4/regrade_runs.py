#!/usr/bin/env python3
"""Reavalia, com o verificador da 2.0.4, as execuções arquivadas que usam gastos-checks e compara com o veredito
gravado em graded.json (verificador anterior). Sem chamadas ao modelo. Uso (de benchmarks/):
    python3 verifier-calibration-2.0.4/regrade_runs.py   → verifier-calibration-2.0.4/regrade.json"""
import json, sys
from pathlib import Path
B = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(B / "graders"))
import grade_all  # usa grade_all.det_gastos com o verificador de development/ (2.0.4)
SUITE = {"erro-formulario-confuso": "erro", "exclusao-sem-arrependimento": "exclusao", "melhora-ux-geral": "melhora"}
out = []
for d in sorted((B / "runs").iterdir()):
    case = d.name.split("__")[0]
    if case not in SUITE:
        continue
    old = json.loads((d / "graded.json").read_text()).get("det") or {}
    new = grade_all.det_gastos(d, SUITE[case])
    same = sorted(old.get("failed", [])) == sorted(new.get("failed", [])) and old.get("error") == new.get("error")
    row = {"run_id": d.name, "suite": SUITE[case], "old": {k: old.get(k) for k in ("pass", "total", "critical_fail", "blocking_fail", "failed", "error")},
           "new": {k: new.get(k) for k in ("pass", "total", "critical_fail", "blocking_fail", "failed", "error")}, "same_verdicts": same}
    out.append(row)
    print(f'{d.name}: antes {old.get("pass")}/{old.get("total")} agora {new.get("pass")}/{new.get("total")} {"igual" if same else "DIFERENTE"}', flush=True)
(Path(__file__).parent / "regrade.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
print(f"iguais: {sum(r['same_verdicts'] for r in out)}/{len(out)}")
