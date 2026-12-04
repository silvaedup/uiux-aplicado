#!/usr/bin/env python3
"""Contexto carregado por rota, original (B) x nova (C). Tokens estimados com razão calibrada.

Calibração (2026-12-04, claude -p, diferença de input entre prompt com e sem o arquivo):
  SKILL.md nova  10778 bytes -> 4481 tokens (2.405 B/token)
  SKILL.md orig   7105 bytes -> 2967 tokens (2.395 B/token)
Usamos 2.40 B/token para texto em português destes arquivos (erro esperado de poucos %).
Uso: measure_context.py [--json]
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

OPT = Path(__file__).resolve().parents[2]
B = OPT / "original/extracted/ux-ui-web-completo"
C = OPT / "development/ux-ui-web-completo"
BPT = 2.40


def tok(p: Path) -> int:
    return round(p.stat().st_size / BPT)


def desc_tokens(root: Path) -> int:
    t = (root / "SKILL.md").read_text(encoding="utf-8")
    d = re.search(r"^description:\s*(.*)$", t, re.M).group(1)
    return round(len(d.encode()) / BPT)


# Rotas: o que cada versão manda carregar para o cenário (pelas instruções do próprio SKILL.md).
ROUTES = {
    "A rápido: contraste de um botão": {"B": ["references/checklist.md"], "C": []},
    "A completo: formulário com erro (HTML)": {"B": ["references/checklist.md"], "C": ["references/usability/forms-states-copy.md", "references/frameworks/html-vanilla.md"]},
    "A completo: exclusão com desfazer": {"B": ["references/checklist.md"], "C": ["references/usability/destructive-actions.md", "references/frameworks/html-vanilla.md"]},
    "A completo: formulário React": {"B": ["references/checklist.md", "references/stacks.md"], "C": ["references/usability/forms-states-copy.md", "references/frameworks/react-next.md"]},
    "A profundo: auditoria WCAG ampla": {"B": ["references/checklist.md"], "C": ["references/accessibility/wcag22.md", "references/frontend/web-interface-checklist.md", "references/usability/heuristics.md"]},
    "B completo: tela nova": {"B": ["references/design.md", "references/checklist.md"], "C": ["references/visual-design/art-direction.md", "references/usability/forms-states-copy.md"]},
    "C completo: estrutura para 2 devs": {"B": ["references/arquitetura.md"], "C": ["references/architecture/workflow.md"]},
    "C profundo: SaaS multi-tenant": {"B": ["references/arquitetura.md"], "C": ["references/architecture/workflow.md", "references/architecture/saas-multitenancy.md", "references/security/appsec-architecture.md"]},
    "A+C: painel + estrutura": {"B": ["references/design.md", "references/arquitetura.md"], "C": ["references/frontend/data-heavy-ui.md", "references/architecture/workflow.md"]},
}


def main() -> int:
    rows = []
    base = {"B": tok(B / "SKILL.md"), "C": tok(C / "SKILL.md")}
    for name, r in ROUTES.items():
        row = {"cenario": name}
        for g, root in (("B", B), ("C", C)):
            missing = [f for f in r[g] if not (root / f).exists()]
            if missing:
                print(f"ERRO: {g} sem {missing}", file=sys.stderr)
                return 2
            row[g] = base[g] + sum(tok(root / f) for f in r[g])
        row["delta_%"] = round(100 * (row["C"] - row["B"]) / row["B"], 1)
        rows.append(row)
    out = {"bytes_per_token": BPT, "description_tokens": {"B": desc_tokens(B), "C": desc_tokens(C)},
           "skill_md_tokens": base,
           "references_total_tokens": {"B": sum(tok(p) for p in (B / "references").rglob("*.md")),
                                       "C": sum(tok(p) for p in (C / "references").rglob("*.md"))},
           "largest_refs_C": sorted(((tok(p), p.relative_to(C).as_posix()) for p in (C / "references").rglob("*.md")), reverse=True)[:6],
           "routes": rows}
    if "--json" in sys.argv:
        print(json.dumps(out, indent=1, ensure_ascii=False))
    else:
        print(f'descrição (sempre no prompt): B {out["description_tokens"]["B"]} · C {out["description_tokens"]["C"]} tokens')
        print(f'SKILL.md: B {base["B"]} · C {base["C"]} · referências totais: B {out["references_total_tokens"]["B"]} · C {out["references_total_tokens"]["C"]}')
        print(f'{"cenário":45} {"B":>6} {"C":>6} {"Δ%":>7}')
        for r in rows:
            print(f'{r["cenario"]:45} {r["B"]:>6} {r["C"]:>6} {r["delta_%"]:>7}')
    return 0


if __name__ == "__main__":
    sys.exit(main())
