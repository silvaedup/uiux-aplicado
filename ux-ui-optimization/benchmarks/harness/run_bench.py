#!/usr/bin/env python3
"""Executa casos de benchmark com `claude -p` em diretórios isolados FORA do repositório.

Uso:
  run_bench.py --cases cases.json --groups A,B,C --reps 1 [--only id1,id2] [--budget 4] [--dry-run]

Grupos:
  A  sem skill do projeto
  B  skill original 1.x em <workdir>/.claude/skills/ux-ui-web-completo
  C  skill nova 2.0 no mesmo caminho e com o mesmo nome (o modelo não sabe qual versão é)
  Grupos extras podem ser declarados em cases.json["groups"] como {"X": "caminho/da/skill"}.

Por execução grava benchmarks/runs/<run_id>/: meta.json, events.jsonl (stream-json), files/ (saída
final do diretório de trabalho, sem .claude/), metrics.json. Nunca escreve em ~/.claude.
Variáveis controladas: mesmo modelo (padrão da conta), mesmo prompt, mesmos arquivos de entrada,
mesmas ferramentas permitidas, MCP desligado (--strict-mcp-config), mesmo limite de turnos e de gasto.
Código de saída: 0 se todas as execuções terminaram (independente da qualidade); 1 se alguma falhou; 2 uso.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import random
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
BENCH = HERE.parent
OPT = BENCH.parent
RUNS = BENCH / "runs"
WORK_BASE = Path(os.environ.get("BENCH_WORK", "/tmp/claude-0/s/008254479843/scratchpad/bench"))
SKILLS = {
    "B": OPT / "original/extracted/ux-ui-web-completo",
    "C": OPT / "development/ux-ui-web-completo",
}
SKILL_NAME = "ux-ui-web-completo"
SKIP_COPY = {"evals", "__pycache__", "node_modules"}  # evals contém soluções de referência: nunca instalar no benchmark


def install_skill(src: Path, dest: Path):
    def ignore(d, names):
        return [n for n in names if n in SKIP_COPY]
    shutil.copytree(src, dest, ignore=ignore)


def skill_name(group: str, skills: dict) -> str:
    """B e C usam o mesmo nome (cegos para a versão); concorrentes (E*) usam o nome da própria pasta."""
    return SKILL_NAME if group in ("B", "C") or group not in skills else Path(skills[group]).name


def parse_stream(path: Path, skill_dir_marker: str, name: str = SKILL_NAME):
    m = {"tool_calls": 0, "tools": {}, "skill_invoked": False, "skill_reads": [], "result": None}
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            ev = json.loads(line)
        except json.JSONDecodeError:
            continue
        if ev.get("type") == "assistant":
            for c in ev.get("message", {}).get("content", []):
                if c.get("type") == "tool_use":
                    m["tool_calls"] += 1
                    m["tools"][c["name"]] = m["tools"].get(c["name"], 0) + 1
                    inp = c.get("input", {})
                    if c["name"] == "Skill" and name in json.dumps(inp):
                        m["skill_invoked"] = True
                    s = json.dumps(inp, ensure_ascii=False)
                    if skill_dir_marker in s:
                        p = inp.get("file_path") or inp.get("path") or inp.get("command") or s
                        m["skill_reads"].append(str(p)[-140:])
        elif ev.get("type") == "result":
            m["result"] = {k: ev.get(k) for k in ("subtype", "is_error", "duration_ms", "duration_api_ms", "num_turns", "total_cost_usd", "usage", "modelUsage", "api_error_status")}
            m["final_text"] = ev.get("result", "")
    return m


def run_one(case: dict, group: str, rep: int, budget: float, skills: dict, timeout: int):
    run_id = f'{case["id"]}__{group}__r{rep}__{dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%S")}'
    out = RUNS / run_id
    work = WORK_BASE / run_id / "proj"
    work.mkdir(parents=True)
    for f in case.get("files", []):
        shutil.copy2(OPT / f, work / Path(f).name)
    name = skill_name(group, skills)
    if group in skills:
        install_skill(skills[group], work / ".claude" / "skills" / name)
    subprocess.run(["git", "init", "-q"], cwd=work)  # projeto isolado: o CLI não sobe até o repositório da skill
    out.mkdir(parents=True)
    cmd = ["claude", "-p", case["prompt"], "--output-format", "stream-json", "--verbose",
           "--max-turns", str(case.get("max_turns", 40)), "--max-budget-usd", str(budget),
           "--strict-mcp-config", "--permission-mode", "acceptEdits",
           "--allowedTools", *case.get("allowed_tools", ["Read", "Glob", "Grep", "Skill", "Write", "Edit", "Bash"]),
           "--no-session-persistence"]
    meta = {"run_id": run_id, "case": case["id"], "group": group, "rep": rep, "workdir": str(work),
            "cmd": cmd[:2] + ["<prompt>"] + cmd[3:], "skill_src": str(skills.get(group, "")), "started": time.time()}
    t0 = time.time()
    env = {k: v for k, v in os.environ.items() if not k.startswith("CLAUDE_CODE_SESSION")}
    try:
        with open(out / "events.jsonl", "w") as fh:
            p = subprocess.run(cmd, cwd=work, stdout=fh, stderr=subprocess.PIPE, text=True, timeout=timeout, env=env)
        meta["exit_code"] = p.returncode
        meta["stderr_tail"] = p.stderr[-2000:]
    except subprocess.TimeoutExpired:
        meta["exit_code"] = "timeout"
    meta["wall_s"] = round(time.time() - t0, 1)
    shutil.copytree(work, out / "files", ignore=shutil.ignore_patterns(".claude", ".git", "node_modules"))
    metrics = parse_stream(out / "events.jsonl", f".claude/skills/{name}", name)
    shutil.rmtree(WORK_BASE / run_id, ignore_errors=True)  # nenhuma execução enxerga a saída de outra
    (out / "meta.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False))
    (out / "metrics.json").write_text(json.dumps(metrics, indent=1, ensure_ascii=False))
    r = metrics.get("result") or {}
    print(f'{run_id}: exit={meta["exit_code"]} turns={r.get("num_turns")} cost={r.get("total_cost_usd")} '
          f'tools={metrics["tool_calls"]} skill={metrics["skill_invoked"]} reads={len(metrics["skill_reads"])} wall={meta["wall_s"]}s', flush=True)
    if "hit your" in (metrics.get("final_text") or "") or r.get("api_error_status") == 429:
        print("LIMITE DE USO atingido: execução inválida, parando para não gravar falhas em série.", flush=True)
        shutil.move(str(out), str(BENCH / "runs_invalid" / run_id))
        sys.exit(3)
    return meta["exit_code"] == 0, (r.get("total_cost_usd") or 0)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--cases", default=str(HERE / "cases.json"))
    ap.add_argument("--groups", default="A,B,C")
    ap.add_argument("--reps", type=int, default=1)
    ap.add_argument("--rep-start", type=int, default=1)
    ap.add_argument("--only")
    ap.add_argument("--budget", type=float, default=4.0, help="teto em US$ por execução")
    ap.add_argument("--total-cap", type=float, default=60.0, help="para quando o gasto acumulado passa disto")
    ap.add_argument("--timeout", type=int, default=900)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args(argv)
    spec = json.loads(Path(a.cases).read_text(encoding="utf-8"))
    skills = dict(SKILLS)
    skills.update({k: OPT / v for k, v in spec.get("groups", {}).items()})
    cases = [c for c in spec["cases"] if not a.only or c["id"] in a.only.split(",")]
    groups = a.groups.split(",")
    plan = [(c, g, r) for r in range(a.rep_start, a.rep_start + a.reps) for c in cases for g in groups]
    random.Random(a.seed).shuffle(plan)  # ordem aleatória: deriva do serviço não favorece um grupo
    if not plan:
        print("nada a executar", file=sys.stderr)
        return 2
    print(f"{len(plan)} execuções planejadas; teto por execução US$ {a.budget}; teto total US$ {a.total_cap}")
    if a.dry_run:
        for c, g, r in plan:
            print(c["id"], g, r)
        return 0
    spent, ok_all = 0.0, True
    for c, g, r in plan:
        if spent >= a.total_cap:
            print(f"PARADO: gasto acumulado US$ {spent:.2f} >= teto {a.total_cap}")
            return 1
        ok, cost = run_one(c, g, r, a.budget, skills, a.timeout)
        spent += cost
        ok_all &= ok
    print(f"gasto total desta chamada: US$ {spent:.2f}")
    return 0 if ok_all else 1


if __name__ == "__main__":
    sys.exit(main())
