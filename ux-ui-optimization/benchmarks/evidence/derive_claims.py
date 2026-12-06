#!/usr/bin/env python3
"""Recalcula, a partir dos dados brutos, os números citados nos relatórios 09, 10 e 12.

Não chama modelo nem gasta cota. Uso (de ux-ui-optimization/):
    python3 benchmarks/evidence/derive_claims.py        → imprime e grava benchmarks/evidence/claims.json
Requer Node 18+ só para a parte 5 (reprodução das falhas da 2.0.1 contra os testes da 2.0.2).
"""
from __future__ import annotations

import json
import shutil
import statistics as st
import subprocess
import tempfile
from collections import defaultdict
from pathlib import Path

W = Path(__file__).resolve().parents[2]          # ux-ui-optimization/
B = W / "benchmarks"
out = {}

# 1. Custo e tokens: C1 (2.0.1) vs B (1.x), média das médias por caso, casos com as duas células
rows = json.loads((B / "results/summary.json").read_text())
cell = defaultdict(list)
for r in rows:
    cell[(r["case"], r["group"])].append(r)
tok = lambda r: (r["input_tokens"] or 0) + (r["cache_creation"] or 0) + (r["cache_read"] or 0)
cases = sorted({c for c, g in cell if g == "C1" and (c, "B") in cell})
per = []
for c in cases:
    b, c1 = cell[(c, "B")], cell[(c, "C1")]
    per.append({"case": c, "n_B": len(b), "n_C1": len(c1),
                "cost_B": round(st.mean(r["cost_usd"] for r in b), 4), "cost_C1": round(st.mean(r["cost_usd"] for r in c1), 4),
                "tok_B": round(st.mean(map(tok, b))), "tok_C1": round(st.mean(map(tok, c1))),
                "dur_B": round(st.mean(r["duration_s"] for r in b), 1), "dur_C1": round(st.mean(r["duration_s"] for r in c1), 1),
                "tools_B": round(st.mean(r["tool_calls"] for r in b), 1), "tools_C1": round(st.mean(r["tool_calls"] for r in c1), 1)})
mB, mC = st.mean(p["cost_B"] for p in per), st.mean(p["cost_C1"] for p in per)
tB, tC = st.mean(p["tok_B"] for p in per), st.mean(p["tok_C1"] for p in per)
out["custo_C1_vs_B"] = {"versao_medida": "2.0.1 (a 2.0.2 não teve benchmark de custo)", "casos": per,
                        "custo_medio_B": round(mB, 3), "custo_medio_C1": round(mC, 3), "delta_custo_pct": round(100 * (mC / mB - 1), 1),
                        "tokens_medio_B": round(tB), "tokens_medio_C1": round(tC), "delta_tokens_pct": round(100 * (tC / tB - 1), 1),
                        "razao_custo_por_caso": [round(p["cost_C1"] / p["cost_B"], 2) for p in per]}

# 2 e 3. Ativação e roteamento
act = json.loads((B / "results/activation.json").read_text())
def act_stats(rs):
    pos = [r for r in rs if r["should_trigger"]]; neg = [r for r in rs if not r["should_trigger"]]
    inv = [r for r in pos if r["invoked"]]
    return {"linhas": len(rs), "acionou_quando_devia": f'{sum(r["invoked"] for r in pos)}/{len(pos)}',
            "acionou_quando_nao_devia": f'{sum(r["invoked"] for r in neg)}/{len(neg)}',
            "roteamento_refs_esperadas_lidas": f'{sum(r["routing_hits"] for r in inv)}/{sum(r["routing_total"] for r in inv)}',
            "perdas": sorted(f'{r["id"]} rep{r["rep"]}' for r in pos if not r["invoked"])}
out["ativacao"] = {"B_1.x": act_stats([r for r in act if r["group"] == "B"]),
                   "C_total": act_stats([r for r in act if r["group"] == "C"]),
                   "C_corpo_2.0.0": act_stats([r for r in act if r["group"] == "C" and r.get("skill_version") == "2.0.0"]),
                   "C_corpo_2.0.1": act_stats([r for r in act if r["group"] == "C" and r.get("skill_version") == "2.0.1"]),
                   "nota": "Descrição (o que decide a ativação) idêntica em 2.0.0, 2.0.1 e 2.0.2; o corpo só afeta roteamento. "
                           "Roteamento B não é comparável (nomes de arquivo diferentes)."}

# 4. Equivalência de qualidade
an = json.loads((B / "results/analysis.json").read_text())
out["qualidade"] = {c["comparison"]: {k: c[k] for k in ("mean_diff_over_cases", "cases_better", "cases_worse", "cases_tied", "per_case")}
                    for c in an["comparisons"] if c["comparison"] in ("C1-B", "C1-A", "B-A", "C-B", "C1-C")}

# 5. Falhas de perda de dados: testes da 2.0.2 rodados contra o código da 2.0.1
def run_against(version: str, module: str, test: str):
    src = W / "versions" / version / "ux-ui-web-completo"
    cur = W / "development/ux-ui-web-completo"
    with tempfile.TemporaryDirectory() as td:
        t = Path(td)
        (t / "assets/patterns").mkdir(parents=True); (t / "tests").mkdir()
        shutil.copy(src / "assets/patterns" / module, t / "assets/patterns" / module)
        shutil.copy(cur / "tests" / test, t / "tests" / test)
        p = subprocess.run(["node", "--test", f"tests/{test}"], cwd=t, capture_output=True, text=True, timeout=120)
    lines = p.stdout.splitlines()
    return {"codigo": f"versions/{version}/.../{module}", "testes": f"development/.../tests/{test} (2.0.2)",
            "falhas": [l for l in lines if l.startswith("not ok")], "resumo": [l for l in lines if l.startswith(("# pass", "# fail"))]}
try:
    out["perda_de_dados_2.0.1"] = run_against("2.0.1", "deferred-delete.mjs", "deferred-delete.test.mjs")
    out["parse_money_2.0.1"] = run_against("2.0.1", "money.mjs", "money.test.mjs")
    out["perda_de_dados_2.0.2"] = run_against("2.0.2", "deferred-delete.mjs", "deferred-delete.test.mjs")
except FileNotFoundError:
    out["perda_de_dados_2.0.1"] = "node não encontrado"

# 6. Ablação: erros de arquivo inexistente nas execuções X1/X2
abl = {}
for d in sorted((B / "runs").glob("*__X[12]__*")):
    ev = (d / "events.jsonl").read_text(errors="replace")
    hits = [l for l in ev.splitlines() if "tool_result" in l and ("does not exist" in l.lower() or "no such file" in l.lower())]
    removed = ("references", "templates") if "__X2__" in d.name else ("scripts", "assets", "knowledge")
    on_removed = [h for h in hits if any(f"{x}/" in h or f"{x}:" in h or f"{x}'" in h for x in removed)]
    abl[d.name] = {"resultados_de_ferramenta_com_arquivo_inexistente": len(hits), "em_pasta_removida_pela_ablacao": len(on_removed)}
out["ablacao"] = {"execucoes": abl, "com_erro": sum(v["resultados_de_ferramenta_com_arquivo_inexistente"] > 0 for v in abl.values()),
                  "com_erro_em_pasta_removida": sum(v["em_pasta_removida_pela_ablacao"] > 0 for v in abl.values()),
                  "total": len(abl), "montagem": "benchmarks/ablations/README.md; cópias em benchmarks/ablations/no-refs e no-tools (a partir da 2.0.0, SKILL.md intacto)"}

(Path(__file__).parent / "claims.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
print(json.dumps({k: (v if k not in ("qualidade",) else {kk: vv["mean_diff_over_cases"] for kk, vv in v.items()}) for k, v in out.items()
                  if k not in ("custo_C1_vs_B",)}, indent=1, ensure_ascii=False)[:4000])
c = out["custo_C1_vs_B"]
print(f'\ncusto B {c["custo_medio_B"]} C1 {c["custo_medio_C1"]} ({c["delta_custo_pct"]:+}%) · tokens {c["tokens_medio_B"]} → {c["tokens_medio_C1"]} ({c["delta_tokens_pct"]:+}%) · razões {c["razao_custo_por_caso"]}')
