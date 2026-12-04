#!/usr/bin/env python3
"""Ativação e roteamento: a skill é acionada quando deve (e só quando deve) e carrega as referências certas?

Uso: run_activation.py [--groups B,C] [--reps 1] [--budget 1] [--max-turns 6]

Cada pedido roda num projeto vazio e isolado com a skill instalada em .claude/skills/ux-ui-web-completo
(B = original, C = nova, mesmo nome). Ferramentas limitadas a Read/Glob/Grep/Skill (nada é escrito).
Mede: Skill acionada (sim/não) e quais arquivos references/ e knowledge/ foram lidos.
Grava benchmarks/results/activation.json e activation.csv. Código: 0 ok, 1 alguma execução falhou.
"""
from __future__ import annotations

import argparse
import csv
import json
import random
import re
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run_bench import SKILLS, SKILL_NAME, WORK_BASE, install_skill, OPT, BENCH  # noqa: E402

CASES = OPT / "development/ux-ui-web-completo/evals/activation/cases.jsonl"


def run(case, group, rep, a):
    rid = f'act__{case["id"]}__{group}__r{rep}'
    work = WORK_BASE / rid / "proj"
    shutil.rmtree(work.parent, ignore_errors=True)
    work.mkdir(parents=True)
    install_skill(SKILLS[group], work / ".claude/skills" / SKILL_NAME)
    subprocess.run(["git", "init", "-q"], cwd=work)
    cmd = ["claude", "-p", case["prompt"], "--output-format", "stream-json", "--verbose", "--max-turns", str(a.max_turns),
           "--max-budget-usd", str(a.budget), "--strict-mcp-config", "--tools", "Read,Glob,Grep,Skill",
           "--allowedTools", "Read", "Glob", "Grep", "Skill", "--no-session-persistence"]
    try:
        p = subprocess.run(cmd, cwd=work, capture_output=True, text=True, timeout=400)
        out = p.stdout
    except subprocess.TimeoutExpired as e:
        out = e.stdout or ""
    invoked, reads, cost = False, [], None
    for line in out.splitlines():
        try:
            ev = json.loads(line)
        except json.JSONDecodeError:
            continue
        if ev.get("type") == "assistant":
            for c in ev["message"].get("content", []):
                if c.get("type") == "tool_use":
                    s = json.dumps(c.get("input", {}), ensure_ascii=False)
                    if c["name"] == "Skill" and SKILL_NAME in s:
                        invoked = True
                    for m in re.findall(r"(references/[\w./-]+\.md|knowledge/[\w.-]+\.jsonl|SKILL\.md)", s):
                        reads.append(m)
        elif ev.get("type") == "result":
            cost = ev.get("total_cost_usd")
    shutil.rmtree(work.parent, ignore_errors=True)
    if "hit your" in out or not cost:
        print(f"{rid}: LIMITE DE USO ou falha sem custo; parando.", flush=True)
        sys.exit(3)
    refs = sorted({Path(r).stem for r in reads if r.startswith(("references", "knowledge"))})
    exp = case.get("expect_refs", [])
    hit = [any(alt in refs for alt in e.split("|")) for e in exp]
    row = {"id": case["id"], "group": group, "rep": rep, "should_trigger": case["trigger"], "invoked": invoked,
           "correct": invoked == case["trigger"], "refs_read": refs, "expected_refs": exp,
           "routing_hits": sum(hit), "routing_total": len(exp), "cost_usd": cost}
    print(f'{rid}: invoked={invoked} expected={case["trigger"]} refs={refs} hits={sum(hit)}/{len(exp)} cost={cost}', flush=True)
    return row


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--groups", default="B,C")
    ap.add_argument("--reps", type=int, default=1)
    ap.add_argument("--budget", type=float, default=1.0)
    ap.add_argument("--max-turns", type=int, default=6)
    ap.add_argument("--seed", type=int, default=11)
    ap.add_argument("--resume", help="JSON com linhas já válidas: não as refaz e as mescla no resultado")
    a = ap.parse_args(argv)
    cases = [json.loads(l) for l in CASES.read_text(encoding="utf-8").splitlines() if l.strip()]
    plan = [(c, g, r) for r in range(1, a.reps + 1) for c in cases for g in a.groups.split(",")]
    random.Random(a.seed).shuffle(plan)
    prev = json.loads(Path(a.resume).read_text()) if a.resume else []
    done = {(r["id"], r["group"], r["rep"]) for r in prev}
    rows = list(prev)
    for c, g, r in plan:
        if (c["id"], g, r) not in done:
            rows.append(run(c, g, r, a))
            (BENCH / "results" / "activation_partial.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False))
    out = BENCH / "results"
    out.mkdir(exist_ok=True)
    (out / "activation.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False))
    with open(out / "activation.csv", "w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader()
        for r in rows:
            w.writerow({**r, "refs_read": ";".join(r["refs_read"]), "expected_refs": ";".join(r["expected_refs"])})
    for g in a.groups.split(","):
        rs = [r for r in rows if r["group"] == g]
        pos = [r for r in rs if r["should_trigger"]]
        neg = [r for r in rs if not r["should_trigger"]]
        print(f'{g}: recall {sum(r["invoked"] for r in pos)}/{len(pos)} · falsos positivos {sum(r["invoked"] for r in neg)}/{len(neg)} · '
              f'roteamento {sum(r["routing_hits"] for r in pos)}/{sum(r["routing_total"] for r in pos)} · custo US$ {sum(r["cost_usd"] or 0 for r in rs):.2f}')
    return 0


if __name__ == "__main__":
    sys.exit(main())
