#!/usr/bin/env python3
"""Análise do benchmark: descritiva por (caso, grupo), comparação pareada por caso, auditoria de contaminação.

Uso: analyze.py [--summary results/summary.json] [--out results]
Métrica de qualidade por execução: q = média de (det_pass/det_total) e (judge_pass/judge_total) disponíveis.
Comparação: para cada caso, média de q no grupo X menos no grupo Y; IC 95% por bootstrap sobre execuções
(reamostragem dentro de cada célula, 10.000 réplicas, semente fixa). Com n=2 por célula, os ICs são largos;
leia como evidência fraca. Contaminação: procura nos eventos caminhos de outras execuções ou do repositório.
"""
from __future__ import annotations

import argparse
import json
import random
import re
import statistics as st
from collections import defaultdict
from pathlib import Path

BENCH = Path(__file__).resolve().parent.parent


def q(r):
    parts = []
    if r.get("det_total"):
        parts.append(r["det_pass"] / r["det_total"])
    if r.get("judge_total"):
        parts.append(r["judge_pass"] / r["judge_total"])
    return st.mean(parts) if parts else None


def boot_diff(xs, ys, n=10000, seed=1):
    rnd = random.Random(seed)
    obs = st.mean(xs) - st.mean(ys)
    ds = sorted(st.mean(rnd.choices(xs, k=len(xs))) - st.mean(rnd.choices(ys, k=len(ys))) for _ in range(n))
    return obs, ds[int(0.025 * n)], ds[int(0.975 * n)]


def contamination(run_dir: Path):
    hits = []
    own = run_dir.name
    for line in (run_dir / "events.jsonl").read_text(errors="replace").splitlines():
        if '"tool_use"' not in line:
            continue
        for m in re.findall(r"(?:scratchpad/bench/|uiux-aplicado|ux-ui-optimization|/benchmarks/runs)[^\"\\\s]*", line):
            if own not in m:
                hits.append(m[:120])
    return sorted(set(hits))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--summary", default=str(BENCH / "results/summary.json"))
    ap.add_argument("--out", default=str(BENCH / "results"))
    a = ap.parse_args()
    rows = json.loads(Path(a.summary).read_text())
    cells = defaultdict(list)
    for r in rows:
        r["q"] = q(r)
        cells[(r["case"], r["group"])].append(r)
    groups = sorted({g for _, g in cells})
    cases = sorted({c for c, _ in cells})
    desc = []
    for (c, g), rs in sorted(cells.items()):
        qs = [r["q"] for r in rs if r["q"] is not None]
        tok = [(r["input_tokens"] or 0) + (r["cache_creation"] or 0) + (r["cache_read"] or 0) for r in rs]
        desc.append({"case": c, "group": g, "n": len(rs), "q_mean": round(st.mean(qs), 3) if qs else None,
                     "q_values": [round(x, 3) for x in qs], "critical_fail_runs": sum((r["det_critical_fail"] or 0) > 0 for r in rs),
                     "cost_mean": round(st.mean(r["cost_usd"] or 0 for r in rs), 3), "duration_mean_s": round(st.mean(r["duration_s"] for r in rs), 1),
                     "input_tokens_total_mean": round(st.mean(tok)), "output_tokens_mean": round(st.mean(r["output_tokens"] or 0 for r in rs)),
                     "tool_calls_mean": round(st.mean(r["tool_calls"] for r in rs), 1), "skill_invoked": sum(bool(r["skill_invoked"]) for r in rs),
                     "skill_reads_mean": round(st.mean(r["skill_reads"] for r in rs), 1)})
    comps = []
    for x, y in (("C", "B"), ("C", "A"), ("B", "A"), ("C1", "B"), ("C1", "A"), ("C1", "C"), ("X1", "C"), ("X2", "C"), ("E2", "B"), ("E3", "B"), ("E1", "B"), ("E2", "A"), ("E3", "A"), ("E1", "A")):
        per_case = []
        for c in cases:
            xs = [r["q"] for r in cells.get((c, x), []) if r["q"] is not None]
            ys = [r["q"] for r in cells.get((c, y), []) if r["q"] is not None]
            if xs and ys:
                d, lo, hi = boot_diff(xs, ys)
                per_case.append({"case": c, "diff": round(d, 3), "ci95": [round(lo, 3), round(hi, 3)], "n": [len(xs), len(ys)]})
        if per_case:
            ds = [p["diff"] for p in per_case]
            comps.append({"comparison": f"{x}-{y}", "mean_diff_over_cases": round(st.mean(ds), 3),
                          "cases_better": sum(d > 0 for d in ds), "cases_worse": sum(d < 0 for d in ds), "cases_tied": sum(d == 0 for d in ds),
                          "per_case": per_case})
    cont = {}
    for r in rows:
        h = contamination(BENCH / "runs" / r["run_id"])
        if h:
            cont[r["run_id"]] = h
    out = {"descriptive": desc, "comparisons": comps, "contamination": cont, "groups": groups, "cases": cases}
    Path(a.out, "analysis.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
    print(f'{"caso":30} {"g":3} {"n":>2} {"q":>6} {"crit":>4} {"US$":>6} {"s":>6} {"tok_in":>8} {"tools":>5} {"skill":>5}')
    for d in desc:
        print(f'{d["case"]:30} {d["group"]:3} {d["n"]:>2} {str(d["q_mean"]):>6} {d["critical_fail_runs"]:>4} {d["cost_mean"]:>6} {d["duration_mean_s"]:>6} {d["input_tokens_total_mean"]:>8} {d["tool_calls_mean"]:>5} {d["skill_invoked"]:>5}')
    for cpar in comps:
        print(f'\n{cpar["comparison"]}: diferença média {cpar["mean_diff_over_cases"]} · melhor em {cpar["cases_better"]}, pior em {cpar["cases_worse"]}, empate {cpar["cases_tied"]}')
        for p in cpar["per_case"]:
            print(f'   {p["case"]:30} {p["diff"]:+.3f} IC95 {p["ci95"]} n={p["n"]}')
    print(f"\ncontaminação: {len(cont)} execução(ões) com caminhos externos" + ("".join(f"\n  {k}: {v[:3]}" for k, v in cont.items())))


if __name__ == "__main__":
    main()
