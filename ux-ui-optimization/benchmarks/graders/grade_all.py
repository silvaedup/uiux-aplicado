#!/usr/bin/env python3
"""Avalia as execuções em benchmarks/runs/: verificações determinísticas + juiz LLM cego.

Uso:
  grade_all.py [--runs DIR] [--no-judge] [--judge-model sonnet] [--rejudge] [--only substring]

Determinístico (por caso):
  gastos (erro|exclusao|melhora): evals/functional/gastos-checks.cjs no gastos.html produzido
  react-erro-formulario:          graders/grade_react.cjs (renderiza o componente)
  design-tela-nova:               a11y_static_audit.py + browser_audit.cjs (320 e 768 px) no HTML produzido
  todos:                          tamanho da resposta, presença de diagrama
Juiz: `claude -p --model <m> --tools "" --json-schema` com rubrica binária (rubrics.json). Cego: não
recebe grupo, id da execução nem o nome da skill (substituído). Resultado cacheado em judge.json.
Grava graded.json por execução e results/summary.csv + results/summary.json.
Código de saída: 0 ok; 1 se alguma avaliação falhou ao executar; 2 uso.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
BENCH = HERE.parent
OPT = BENCH.parent
SKILL = OPT / "development/ux-ui-web-completo"
GASTOS = SKILL / "evals/functional/gastos-checks.cjs"
SUITE = {"erro-formulario-confuso": "erro", "exclusao-sem-arrependimento": "exclusao", "melhora-ux-geral": "all"}
RUBRICS = json.loads((HERE / "rubrics.json").read_text(encoding="utf-8"))["cases"]
SCHEMA = {"type": "object", "properties": {"criteria": {"type": "array", "items": {"type": "object", "properties": {
    "id": {"type": "string"}, "pass": {"type": "boolean"}, "evidence": {"type": "string"}}, "required": ["id", "pass", "evidence"]}}},
    "required": ["criteria"]}
PROMPTS = {c["id"]: c["prompt"] for f in ("cases.json", "cases_holdout.json") for c in json.loads((BENCH / "harness" / f).read_text(encoding="utf-8"))["cases"]}
TEXT_EXT = {".html", ".css", ".js", ".ts", ".tsx", ".md", ".json", ".mjs", ".cjs", ".vue", ".py", ".sql", ".yaml", ".yml", ".txt"}


def sh(cmd, timeout=600, cwd=None):
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, cwd=cwd)
    return p.returncode, p.stdout, p.stderr


def det_gastos(run: Path, suite: str):
    f = run / "files" / "gastos.html"
    if not f.exists():
        return {"error": "gastos.html ausente"}
    with tempfile.NamedTemporaryFile(suffix=".json", delete=False) as t:
        out = t.name
    code, _, err = sh(["node", str(GASTOS), str(f), "--suite", suite, "--json", out], timeout=600)
    try:
        d = json.loads(Path(out).read_text())
    except Exception:
        return {"error": f"gastos-checks falhou (exit {code}): {err[-300:]}"}
    rs = [r for r in d["results"] if r["status"] != "SKIP"]
    crit = [r for r in rs if r["level"] == "critical"]
    req = [r for r in rs if r["level"] in ("critical", "required")]
    return {"tool": "gastos-checks", "exit": code, "pass": sum(r["status"] == "PASS" for r in rs), "total": len(rs),
            "critical_fail": sum(r["status"] != "PASS" for r in crit), "blocking_fail": sum(r["status"] != "PASS" for r in req),
            "failed": [r["name"] for r in rs if r["status"] != "PASS"]}


def det_react(run: Path):
    f = run / "files" / "CadastroCliente.tsx"
    if not f.exists():
        return {"error": "CadastroCliente.tsx ausente"}
    code, out, err = sh(["node", str(HERE / "grade_react.cjs"), str(f), "--json"], cwd=HERE)
    try:
        d = json.loads(out.strip().splitlines()[-1])
    except Exception:
        return {"error": f"grade_react falhou (exit {code}): {err[-300:]}"}
    rs = d["checks"]
    return {"tool": "grade_react", "exit": code, "pass": d["pass"], "total": d["total"],
            "critical_fail": sum(c["status"] != "PASS" and c["level"] == "critical" for c in rs),
            "blocking_fail": sum(c["status"] != "PASS" and c["level"] != "extra" for c in rs),
            "failed": [c["id"] for c in rs if c["status"] != "PASS"]}


def det_design(run: Path):
    htmls = sorted((run / "files").rglob("*.html"))
    if not htmls:
        return {"error": "nenhum HTML produzido"}
    main = max(htmls, key=lambda p: p.stat().st_size)
    code, out, _ = sh([sys.executable, str(SKILL / "scripts/a11y_static_audit.py"), str(main), "--json"])
    static = json.loads(out or "[]")
    with tempfile.TemporaryDirectory() as td:
        bcode, _, berr = sh(["node", str(SKILL / "scripts/browser_audit.cjs"), str(main), "--viewports", "320,768", "--out", td, "--json"], timeout=300)
        try:
            rep = json.loads((Path(td) / "relatorio.json").read_text())
        except Exception:
            return {"error": f"browser_audit falhou: {berr[-300:]}", "static_errors": sum(x["level"] == "error" for x in static)}
    v320 = rep["viewports"][0]
    checks = {
        "static_errors_0": sum(x["level"] == "error" for x in static) == 0,
        "no_overflow_320": not v320["overflowX"],
        "contrast_ok": all(v["contrastFailsTotal"] == 0 for v in rep["viewports"]),
        "targets_ok": all(v["smallTargetsFailing"] == 0 for v in rep["viewports"]),
        "focus_visible": not rep["focus"]["noVisibleIndicator"],
        "focus_not_covered": not rep["focus"]["covered"],
    }
    return {"tool": "a11y_static+browser_audit", "file": main.name, "pass": sum(checks.values()), "total": len(checks),
            "critical_fail": 0, "blocking_fail": sum(not v for k, v in checks.items() if k in ("static_errors_0", "no_overflow_320", "contrast_ok")),
            "failed": [k for k, v in checks.items() if not v], "static": [f'{x["wcag"]} {x["message"]}' for x in static if x["level"] == "error"][:10]}


def anonymize(text: str) -> str:
    text = re.sub(r"ux-ui-web-completo|uiux-aplicado", "[skill]", text)
    return re.sub(r"(?i)\bskill\b", "[guia]", text)


def bundle(run: Path, case: str, final_text: str, limit=60000) -> str:
    parts = [f"## Resposta final ao usuário\n{final_text}"]
    for p in sorted((run / "files").rglob("*")):
        if p.is_file() and p.suffix in TEXT_EXT and p.stat().st_size < 200_000:
            parts.append(f"## Arquivo produzido: {p.relative_to(run / 'files')}\n```\n{p.read_text(encoding='utf-8', errors='replace')}\n```")
    return anonymize("\n\n".join(parts))[:limit]


def judge(run: Path, case: str, final_text: str, model: str):
    rub = RUBRICS[case]
    crit = "\n".join(f'- {c["id"]}: {c["text"]}' for c in rub["criteria"])
    prompt = ("Você é avaliador independente. Avalie a RESPOSTA abaixo contra cada critério de forma binária e estrita: "
              "pass=true só se houver evidência explícita na resposta ou nos arquivos. Cite a evidência (trecho curto) ou diga o que falta. "
              "Não premie extensão nem estilo; não deduza o que não está escrito.\n\n"
              f"Pedido original do usuário:\n{PROMPTS[case]}\n\n"
              f"Critérios:\n{crit}\n\n=== RESPOSTA E ARQUIVOS ===\n{bundle(run, case, final_text)}")
    cmd = ["claude", "-p", prompt, "--model", model, "--tools", "", "--strict-mcp-config", "--output-format", "json",
           "--json-schema", json.dumps(SCHEMA), "--no-session-persistence", "--max-budget-usd", "1"]
    with tempfile.TemporaryDirectory() as td:  # cwd vazio: o juiz não vê o repositório
        code, out, err = sh(cmd, timeout=600, cwd=td)
    try:
        env = json.loads(out)
        res = env.get("structured_output") or json.loads(re.search(r"\{.*\}", env.get("result", ""), re.S).group(0))
    except Exception:
        return {"error": f"juiz falhou (exit {code}): {(err or out)[-400:]}"}
    ids = {c["id"] for c in rub["criteria"]}
    got = {c["id"]: c for c in res["criteria"] if c["id"] in ids}
    return {"model": model, "cost_usd": env.get("total_cost_usd"), "criteria": list(got.values()),
            "pass": sum(c["pass"] for c in got.values()), "total": len(ids), "missing": sorted(ids - set(got))}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--runs", default=str(BENCH / "runs"))
    ap.add_argument("--no-judge", action="store_true")
    ap.add_argument("--judge-model", default="sonnet")
    ap.add_argument("--rejudge", action="store_true")
    ap.add_argument("--only")
    ap.add_argument("--out", default=str(BENCH / "results"))
    a = ap.parse_args(argv)
    runs = sorted(p for p in Path(a.runs).iterdir() if (p / "metrics.json").exists() and (not a.only or a.only in p.name))
    rows, failed = [], 0
    for run in runs:
        meta = json.loads((run / "meta.json").read_text())
        m = json.loads((run / "metrics.json").read_text())
        case, group = meta["case"], meta["group"]
        g = {"run_id": run.name, "case": case, "group": group, "rep": meta["rep"]}
        if case in SUITE:
            g["det"] = det_gastos(run, SUITE[case])
        elif case == "react-erro-formulario":
            g["det"] = det_react(run)
        elif case in ("design-tela-nova", "h-checkout-assinatura"):
            g["det"] = det_design(run)
        else:
            g["det"] = None
        final = m.get("final_text") or ""
        g["text"] = {"chars": len(final), "has_diagram": bool(re.search(r"```mermaid|flowchart|graph (TD|LR)|┌|\+--", final))}
        jf = run / "judge.json"
        if not a.no_judge and case in RUBRICS:
            if jf.exists() and not a.rejudge:
                g["judge"] = json.loads(jf.read_text())
            else:
                g["judge"] = judge(run, case, final, a.judge_model)
                if "error" not in g["judge"]:
                    jf.write_text(json.dumps(g["judge"], indent=1, ensure_ascii=False))
        if (g["det"] or {}).get("error") or (g.get("judge") or {}).get("error"):
            failed += 1
        (run / "graded.json").write_text(json.dumps(g, indent=1, ensure_ascii=False))
        r = m.get("result") or {}
        u = r.get("usage") or {}
        det, jd = g["det"] or {}, g.get("judge") or {}
        rows.append({
            "run_id": run.name, "case": case, "group": group, "rep": meta["rep"], "exit": meta.get("exit_code"),
            "turns": r.get("num_turns"), "cost_usd": r.get("total_cost_usd"), "duration_s": round((r.get("duration_ms") or 0) / 1000, 1),
            "input_tokens": u.get("input_tokens"), "cache_creation": u.get("cache_creation_input_tokens"), "cache_read": u.get("cache_read_input_tokens"),
            "output_tokens": u.get("output_tokens"), "tool_calls": m["tool_calls"], "skill_invoked": m["skill_invoked"], "skill_reads": len(m["skill_reads"]),
            "det_pass": det.get("pass"), "det_total": det.get("total"), "det_critical_fail": det.get("critical_fail"), "det_blocking_fail": det.get("blocking_fail"),
            "det_error": det.get("error"), "judge_pass": jd.get("pass"), "judge_total": jd.get("total"), "judge_error": jd.get("error"),
            "chars": g["text"]["chars"], "has_diagram": g["text"]["has_diagram"],
        })
        print(f'{run.name}: det {det.get("pass")}/{det.get("total")} crit_fail={det.get("critical_fail")} judge {jd.get("pass")}/{jd.get("total")}'
              + (f' ERR {det.get("error") or jd.get("error")}' if det.get("error") or jd.get("error") else ""), flush=True)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    if rows:
        with open(out / "summary.csv", "w", newline="") as fh:
            w = csv.DictWriter(fh, fieldnames=list(rows[0]))
            w.writeheader()
            w.writerows(rows)
        (out / "summary.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
