#!/usr/bin/env python3
"""Valida a estrutura de uma skill do Claude Code (esta ou outra).

Uso:
  validate_skill.py [pasta-da-skill] [--json] [--strict]

Verifica:
  error   : SKILL.md ausente; frontmatter YAML ausente/inválido; name ausente, fora de
            [a-z0-9-], > 64 caracteres ou diferente da pasta; description ausente ou > 1024
            caracteres; caminho citado (references/, scripts/, assets/, templates/, knowledge/,
            evals/) que não existe; JSONL inválido em knowledge/.
  warning : SKILL.md com > 500 linhas; description sem "quando usar" reconhecível; arquivo em
            references/ que nenhum outro arquivo cita (órfão); parágrafo idêntico (>= 200 caracteres)
            repetido entre arquivos; script sem docstring/cabeçalho de uso.
  info    : tamanho do SKILL.md (linhas, palavras, tokens estimados = bytes/2.4, razão calibrada
            para português em benchmarks/context/measure_context.py) e da skill.

Caminhos com alternativas no formato `references/frameworks/<a|b|c>.md` são expandidos.
Código de saída: 0 sem erros (com --strict: sem erros nem avisos); 1 com achados; 2 erro de uso.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

DIRS = ("references", "scripts", "assets", "templates", "knowledge", "evals", "tests")
PATH_RE = re.compile(r"(?<![\w/.-])((?:%s)/[A-Za-z0-9_.<>|\\/-]*[A-Za-z0-9_>/-])" % "|".join(DIRS))
TEXT_EXT = {".md", ".py", ".cjs", ".mjs", ".js", ".json", ".jsonl", ".html", ".txt", ".yaml", ".yml"}


def parse_frontmatter(text: str):
    if not text.startswith("---"):
        return None, "SKILL.md não começa com frontmatter ---"
    end = text.find("\n---", 3)
    if end < 0:
        return None, "frontmatter sem fechamento ---"
    raw = text[3:end]
    try:
        import yaml  # PyYAML, se disponível
        data = yaml.safe_load(raw)
    except ImportError:  # leitor mínimo para chave: valor de uma linha
        data = {}
        for line in raw.splitlines():
            if ":" in line and not line.startswith(" "):
                k, v = line.split(":", 1)
                data[k.strip()] = v.strip().strip('"').strip("'")
    except Exception as e:  # yaml.YAMLError
        return None, f"YAML inválido: {e}"
    if not isinstance(data, dict):
        return None, "frontmatter não é um mapa"
    return data, None


def expand(ref: str) -> list[str]:
    ref = ref.replace("\\|", "|")
    m = re.search(r"<([^<>]+)>", ref)
    if not m:
        return [ref]
    if "|" not in m.group(1):  # marcador genérico como <nome>: não é caminho concreto
        return []
    return [x for alt in m.group(1).split("|") for x in expand(ref[: m.start()] + alt + ref[m.end():])]


def validate(root: Path):
    f = []

    def add(level, msg, file=""):
        f.append({"level": level, "file": file, "message": msg})

    skill = root / "SKILL.md"
    if not skill.is_file():
        add("error", "SKILL.md ausente", str(root))
        return f, {}
    text = skill.read_text(encoding="utf-8")
    fm, err = parse_frontmatter(text)
    if err:
        add("error", err, "SKILL.md")
        fm = {}
    name, desc = str(fm.get("name", "")), str(fm.get("description", "") or "")
    if not name:
        add("error", "name ausente", "SKILL.md")
    else:
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name) or len(name) > 64:
            add("error", f"name inválido: {name!r} (use a-z, 0-9 e hífen, até 64)", "SKILL.md")
        if name != root.resolve().name:
            add("warning", f"name {name!r} difere da pasta {root.resolve().name!r}", "SKILL.md")
    if not desc:
        add("error", "description ausente", "SKILL.md")
    elif len(desc) > 1024:
        add("error", f"description com {len(desc)} caracteres (> 1024)", "SKILL.md")
    elif not re.search(r"\b(use|usar|quando|when)\b", desc, re.I):
        add("warning", "description não diz quando usar a skill", "SKILL.md")
    lines = text.count("\n") + 1
    if lines > 500:
        add("warning", f"SKILL.md com {lines} linhas (> 500): mova detalhes para references/", "SKILL.md")

    files = [p for p in root.rglob("*") if p.is_file() and "__pycache__" not in p.parts and "node_modules" not in p.parts]
    texts = {p: p.read_text(encoding="utf-8", errors="replace") for p in files if p.suffix in TEXT_EXT}
    cited: set[str] = set()
    for p, t in texts.items():
        if p.suffix not in (".md",):
            continue
        for raw in PATH_RE.findall(t):
            for ref in expand(raw.rstrip(".,;:)")):
                if not ref:
                    continue
                cited.add(ref.rstrip("/"))
                target = root / ref
                if not target.exists():
                    add("error", f"caminho citado não existe: {ref}", str(p.relative_to(root)))
    for p in files:
        rel = p.relative_to(root).as_posix()
        if rel.startswith("references/") and rel not in cited:
            add("warning", "referência órfã (nenhum .md a cita)", rel)
    for p in root.glob("knowledge/*.jsonl"):
        for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
            if line.strip():
                try:
                    json.loads(line)
                except json.JSONDecodeError as e:
                    add("error", f"linha {n}: JSON inválido ({e.msg})", p.relative_to(root).as_posix())
    seen: dict[str, str] = {}
    for p, t in texts.items():
        if p.suffix != ".md":
            continue
        for para in re.split(r"\n\s*\n", t):
            para = " ".join(para.split())
            if len(para) >= 200:
                h = hashlib.sha1(para.encode()).hexdigest()
                rel = p.relative_to(root).as_posix()
                if h in seen and seen[h] != rel:
                    add("warning", f"parágrafo idêntico em {seen[h]}", rel)
                seen.setdefault(h, rel)
    for p in root.glob("scripts/*"):
        if p.suffix in (".py", ".cjs", ".mjs", ".js"):
            head = p.read_text(encoding="utf-8", errors="replace")[:1500]
            if not re.search(r"Uso:|Usage:", head):
                add("warning", "script sem cabeçalho de uso", p.relative_to(root).as_posix())
    total = sum(len(t) for p, t in texts.items())
    info = {"skill_md_lines": lines, "skill_md_words": len(text.split()), "skill_md_tokens_est": round(len(text.encode()) / 2.4),
            "description_chars": len(desc), "files": len(files), "text_chars": total}
    return f, info


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("root", nargs="?", default=str(Path(__file__).resolve().parent.parent))
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--strict", action="store_true")
    a = ap.parse_args(argv)
    root = Path(a.root)
    if not root.is_dir():
        print(f"ERRO: pasta não encontrada: {root}", file=sys.stderr)
        return 2
    findings, info = validate(root)
    if a.json:
        print(json.dumps({"findings": findings, "info": info}, ensure_ascii=False, indent=1))
    else:
        for x in findings:
            print(f'[{x["level"]}] {x["file"]}: {x["message"]}')
        print("info: " + ", ".join(f"{k}={v}" for k, v in info.items()))
        print(f'{sum(x["level"] == "error" for x in findings)} erro(s), {sum(x["level"] == "warning" for x in findings)} aviso(s)')
    bad = [x for x in findings if x["level"] == "error" or (a.strict and x["level"] == "warning")]
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
