#!/usr/bin/env python3
"""Grafo de dependências entre módulos: ciclos, acoplamento, regras de camada, Mermaid.

Uso:
  analyze_dependencies.py <pasta> [--depth 1] [--rules regras.json] [--format md|json|mermaid]
                          [--max-files 20000] [--strict]

Linguagens: JS/TS (.js .jsx .mjs .cjs .ts .tsx .mts .cts), <script> de .vue/.svelte, Python (.py).
- JS/TS: lexer próprio que descarta comentários, strings comuns, templates e regex literais,
  e só reconhece imports em posição de código: `import ... from "x"`, `import "x"`,
  `export ... from "x"`, `require("x")`, `import("x")` com literal. Aliases de
  tsconfig/jsconfig (`compilerOptions.paths` + `baseUrl`) são resolvidos.
- Python: `ast` (imports relativos e absolutos que apontam para arquivos dentro da pasta).
Módulo = caminho relativo da pasta do arquivo, cortado em --depth componentes
(depth 1: src/clientes/x.ts -> "clientes"). Arquivos na raiz -> "(raiz)".

Saída: ciclos entre módulos (SCC de Tarjan) com a aresta mais fraca sugerida para quebrar,
ciclos entre arquivos, acoplamento aferente/eferente e instabilidade I=Ce/(Ca+Ce),
violações de camada (com --rules), dependências externas por módulo e diagrama Mermaid.
Código de saída: 0 sucesso; 1 com --strict quando há ciclo ou violação; 2 erro de uso.
Não detecta: imports com especificador calculado, injeção de dependência, acoplamento por
banco/fila/HTTP, aliases de bundler fora do tsconfig. Somente leitura; nada é executado.
"""
from __future__ import annotations

import argparse
import ast
import json
import os
import re
import sys
from collections import defaultdict
from pathlib import Path

JS_EXT = (".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs")
SFC_EXT = (".vue", ".svelte")
PY_EXT = (".py",)
RESOLVE_EXT = JS_EXT + SFC_EXT + (".json", ".d.ts")
IGNORE_DIRS = {"node_modules", ".git", "dist", "build", ".next", ".nuxt", ".svelte-kit", "coverage",
               "__pycache__", ".venv", "venv", ".turbo", ".cache", "out", "vendor"}
REGEX_PREV = set("(,=:[!&|?{};+-*%<>~^") | {"return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", ""}


# ---------------------------------------------------------------- JS lexer
def js_tokens(src: str):
    """Gera (tipo, valor, linha). tipo: id | str | punct. Comentários, templates e regex são descartados."""
    i, n, line = 0, len(src), 1
    prev = ""
    while i < n:
        c = src[i]
        if c == "\n":
            line += 1; i += 1; continue
        if c.isspace():
            i += 1; continue
        if src.startswith("//", i):
            j = src.find("\n", i); i = n if j < 0 else j; continue
        if src.startswith("/*", i):
            j = src.find("*/", i + 2); j = n if j < 0 else j + 2
            line += src.count("\n", i, j); i = j; continue
        if c in "\"'":
            j = i + 1; buf = []
            while j < n and src[j] != c:
                if src[j] == "\\" and j + 1 < n:
                    buf.append(src[j + 1]); j += 2; continue
                if src[j] == "\n":
                    break
                buf.append(src[j]); j += 1
            yield ("str", "".join(buf), line); prev = "str"; i = j + 1; continue
        if c == "`":
            j = i + 1; depth = 0
            while j < n:
                if src[j] == "\\":
                    j += 2; continue
                if src[j] == "`" and depth == 0:
                    break
                if src.startswith("${", j):
                    depth += 1; j += 2; continue
                if src[j] == "}" and depth:
                    depth -= 1
                if src[j] == "\n":
                    line += 1
                j += 1
            yield ("str", None, line); prev = "str"; i = j + 1; continue  # template: não é import literal
        if c == "/" and (prev in REGEX_PREV):
            j = i + 1; in_class = False
            while j < n and src[j] != "\n":
                if src[j] == "\\":
                    j += 2; continue
                if src[j] == "[":
                    in_class = True
                elif src[j] == "]":
                    in_class = False
                elif src[j] == "/" and not in_class:
                    break
                j += 1
            j += 1
            while j < n and (src[j].isalnum()):
                j += 1
            prev = "regex"; i = j; continue
        if c.isalpha() or c in "_$":
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in "_$"):
                j += 1
            word = src[i:j]
            # propriedade (obj.import) não é palavra-chave
            yield ("id", word, line); prev = word if word in REGEX_PREV else "id"; i = j; continue
        if c.isdigit():
            j = i + 1
            while j < n and (src[j].isalnum() or src[j] in "._"):
                j += 1
            prev = "num"; i = j; continue
        yield ("punct", c, line); prev = c; i += 1


def js_imports(src: str):
    toks = list(js_tokens(src))
    out = []
    for k, (t, v, ln) in enumerate(toks):
        if t != "id":
            continue
        before = toks[k - 1] if k else ("punct", ";", 0)
        if before == ("punct", ".", before[2]) or (before[0] == "punct" and before[1] == "."):
            continue  # obj.require(...)
        if v in ("require", "import") and k + 2 < len(toks) and toks[k + 1][1] == "(" and toks[k + 2][0] == "str":
            if toks[k + 2][1] is not None:
                out.append((toks[k + 2][1], ln))
            continue
        if v == "import":
            if k + 1 < len(toks) and toks[k + 1][0] == "str" and toks[k + 1][1] is not None:
                out.append((toks[k + 1][1], ln)); continue
            # import ... from "x"  (até ';' ou próxima palavra-chave de topo)
            for m in range(k + 1, min(k + 400, len(toks) - 1)):
                tt, vv, _ = toks[m]
                if tt == "id" and vv == "from" and toks[m + 1][0] == "str":
                    if toks[m + 1][1] is not None:
                        out.append((toks[m + 1][1], ln))
                    break
                if tt == "punct" and vv == ";":
                    break
        elif v == "export":
            for m in range(k + 1, min(k + 400, len(toks) - 1)):
                tt, vv, _ = toks[m]
                if tt == "id" and vv == "from" and toks[m + 1][0] == "str":
                    if toks[m + 1][1] is not None:
                        out.append((toks[m + 1][1], ln))
                    break
                if (tt == "punct" and vv in ";=(") or (tt == "id" and vv in ("function", "class", "const", "let", "var", "default", "async", "interface", "type", "enum")):
                    break
    return out


def sfc_script(src: str) -> str:
    """Conteúdo dos blocos <script> de .vue/.svelte, preservando números de linha."""
    out = [" " * 0]
    res = []
    for m in re.finditer(r"<script\b[^>]*>(.*?)</script>", src, re.S | re.I):
        start_line = src.count("\n", 0, m.start(1))
        res.append(("\n" * start_line) + m.group(1))
    del out
    # junta mantendo a primeira ocorrência alinhada; linhas de blocos seguintes ficam aproximadas
    return "\n".join(res)


def strip_json_comments(text: str) -> str:
    res, i, n = [], 0, len(text)
    while i < n:
        c = text[i]
        if c == '"':
            j = i + 1
            while j < n and text[j] != '"':
                j += 2 if text[j] == "\\" else 1
            res.append(text[i:j + 1]); i = j + 1; continue
        if text.startswith("//", i):
            j = text.find("\n", i); i = n if j < 0 else j; continue
        if text.startswith("/*", i):
            j = text.find("*/", i + 2); i = n if j < 0 else j + 2; continue
        res.append(c); i += 1
    return re.sub(r",\s*([}\]])", r"\1", "".join(res))


# ---------------------------------------------------------------- análise
class Analyzer:
    def __init__(self, root: Path, depth: int, max_files: int):
        self.root = root.resolve()
        self.depth = depth
        self.max_files = max_files
        self.files: list[Path] = []
        self.edges: list[tuple[str, str, int, str]] = []   # (arquivo, arquivo_destino, linha, especificador)
        self.external: dict[str, set] = defaultdict(set)
        self.unresolved: list[tuple[str, int, str]] = []
        self.parse_errors: list[str] = []
        self.aliases: list[tuple[str, list[Path]]] = []
        self.loc: dict[str, int] = {}
        self._load_aliases()

    def rel(self, p: Path) -> str:
        return p.resolve().relative_to(self.root).as_posix()

    def module_of(self, rel: str) -> str:
        parts = rel.split("/")[:-1]
        return "/".join(parts[: self.depth]) if parts else "(raiz)"

    def _load_aliases(self):
        for cand in [self.root, *self.root.parents][:4]:
            for name in ("tsconfig.json", "jsconfig.json"):
                f = cand / name
                if f.is_file():
                    try:
                        cfg = json.loads(strip_json_comments(f.read_text(encoding="utf-8")))
                    except (ValueError, OSError) as e:
                        self.parse_errors.append(f"{f}: {e}")
                        continue
                    co = cfg.get("compilerOptions", {})
                    base = (cand / co.get("baseUrl", ".")).resolve()
                    for pat, targets in (co.get("paths") or {}).items():
                        self.aliases.append((pat, [base / t for t in targets]))
                    return

    def collect(self):
        for dirpath, dirnames, filenames in os.walk(self.root):
            dirnames[:] = sorted(d for d in dirnames if d not in IGNORE_DIRS and not d.startswith("."))
            for fn in sorted(filenames):
                if fn.endswith(JS_EXT + SFC_EXT + PY_EXT) and not fn.endswith(".d.ts"):
                    self.files.append(Path(dirpath) / fn)
                    if len(self.files) > self.max_files:
                        raise SystemExit(f"ERRO: mais de {self.max_files} arquivos; use uma pasta mais específica ou --max-files")

    def resolve_js(self, src_file: Path, spec: str):
        cands = []
        if spec.startswith("."):
            cands.append((src_file.parent / spec))
        else:
            for pat, targets in self.aliases:
                if pat.endswith("*") and spec.startswith(pat[:-1]):
                    rest = spec[len(pat) - 1:]
                    cands += [Path(str(t).replace("*", rest)) for t in targets]
                elif spec == pat:
                    cands += targets
            if not cands:
                return None
        for c in cands:
            for p in [c] + [Path(str(c) + e) for e in RESOLVE_EXT] + [c / ("index" + e) for e in RESOLVE_EXT]:
                if p.is_file():
                    try:
                        p.resolve().relative_to(self.root)
                    except ValueError:
                        return "outside"
                    return p
        return "missing"

    def resolve_py(self, src_file: Path, module: str | None, level: int, names: list[str]):
        if level:
            base = src_file.parent
            for _ in range(level - 1):
                base = base.parent
        else:
            base = self.root
        parts = module.split(".") if module else []
        target = base.joinpath(*parts) if parts else base
        found = []
        for cand in (target.with_suffix(".py"), target / "__init__.py"):
            if cand.is_file():
                found.append(cand); break
        if not module or (target.is_dir()):
            for nm in names:  # from . import x  -> x.py
                c = target / f"{nm}.py"
                if c.is_file():
                    found.append(c)
        return found

    def run(self):
        self.collect()
        for f in self.files:
            rel = self.rel(f)
            try:
                text = f.read_text(encoding="utf-8", errors="replace")
            except OSError as e:
                self.parse_errors.append(f"{rel}: {e}"); continue
            self.loc[rel] = text.count("\n") + 1
            if f.suffix == ".py":
                try:
                    tree = ast.parse(text, filename=rel)
                except SyntaxError as e:
                    self.parse_errors.append(f"{rel}:{e.lineno}: {e.msg}"); continue
                for node in ast.walk(tree):
                    if isinstance(node, ast.Import):
                        for a in node.names:
                            hits = self.resolve_py(f, a.name, 0, [])
                            if hits:
                                for h in hits:
                                    self.edges.append((rel, self.rel(h), node.lineno, a.name))
                            else:
                                self.external[self.module_of(rel)].add(a.name.split(".")[0])
                    elif isinstance(node, ast.ImportFrom):
                        hits = self.resolve_py(f, node.module, node.level, [a.name for a in node.names])
                        spec = "." * node.level + (node.module or "")
                        if hits:
                            for h in hits:
                                if h.resolve() != f.resolve():
                                    self.edges.append((rel, self.rel(h), node.lineno, spec))
                        elif node.level == 0 and node.module:
                            self.external[self.module_of(rel)].add(node.module.split(".")[0])
                        else:
                            self.unresolved.append((rel, node.lineno, spec))
                continue
            code = sfc_script(text) if f.suffix in SFC_EXT else text
            for spec, ln in js_imports(code):
                r = self.resolve_js(f, spec)
                if r is None:
                    pkg = spec.split("/")[0] if not spec.startswith("@") else "/".join(spec.split("/")[:2])
                    self.external[self.module_of(rel)].add(pkg)
                elif r in ("missing", "outside"):
                    self.unresolved.append((rel, ln, spec + (" (fora da pasta)" if r == "outside" else "")))
                else:
                    self.edges.append((rel, self.rel(r), ln, spec))
        return self.report()

    # ------------------------------------------------------------ grafo
    @staticmethod
    def tarjan(nodes, adj):
        index, low, on, stack, out = {}, {}, set(), [], []
        counter = [0]
        sys.setrecursionlimit(max(10000, len(nodes) * 4))

        def strong(v):
            index[v] = low[v] = counter[0]; counter[0] += 1
            stack.append(v); on.add(v)
            for w in sorted(adj.get(v, ())):
                if w not in index:
                    strong(w); low[v] = min(low[v], low[w])
                elif w in on:
                    low[v] = min(low[v], index[w])
            if low[v] == index[v]:
                comp = []
                while True:
                    w = stack.pop(); on.discard(w); comp.append(w)
                    if w == v:
                        break
                if len(comp) > 1:
                    out.append(sorted(comp))
        for v in sorted(nodes):
            if v not in index:
                strong(v)
        return out

    def report(self):
        mod_edges = defaultdict(list)  # (ma, mb) -> [(file, line, target)]
        for a, b, ln, spec in self.edges:
            ma, mb = self.module_of(a), self.module_of(b)
            if ma != mb:
                mod_edges[(ma, mb)].append({"from": f"{a}:{ln}", "to": b, "spec": spec})
        modules = sorted({self.module_of(self.rel(f)) for f in self.files})
        adj = defaultdict(set)
        for (ma, mb) in mod_edges:
            adj[ma].add(mb)
        cycles = []
        for comp in self.tarjan(modules, adj):
            inner = [(k, v) for k, v in mod_edges.items() if k[0] in comp and k[1] in comp]
            weakest = min(inner, key=lambda kv: (len(kv[1]), kv[0]))
            cycles.append({"modules": comp, "edges": [{"from": k[0], "to": k[1], "imports": len(v)} for k, v in sorted(inner)],
                           "suggest_break": {"from": weakest[0][0], "to": weakest[0][1], "imports": len(weakest[1]), "examples": weakest[1][:3]}})
        fadj = defaultdict(set)
        for a, b, _, _ in self.edges:
            if a != b:
                fadj[a].add(b)
        file_cycles = self.tarjan({self.rel(f) for f in self.files}, fadj)
        ca, ce = defaultdict(set), defaultdict(set)
        for (ma, mb) in mod_edges:
            ce[ma].add(mb); ca[mb].add(ma)
        metrics = []
        for m in modules:
            nfiles = sum(1 for f in self.files if self.module_of(self.rel(f)) == m)
            loc = sum(v for k, v in self.loc.items() if self.module_of(k) == m)
            c_a, c_e = len(ca[m]), len(ce[m])
            metrics.append({"module": m, "files": nfiles, "loc": loc, "Ca": c_a, "Ce": c_e,
                            "I": round(c_e / (c_a + c_e), 2) if (c_a + c_e) else None, "external": sorted(self.external.get(m, ()))})
        fan_out = defaultdict(set)
        for a, b, _, _ in self.edges:
            fan_out[a].add(b)
        top_files = sorted(((len(v), k) for k, v in fan_out.items()), reverse=True)[:10]
        return {
            "root": str(self.root), "depth": self.depth, "files": len(self.files), "modules": modules,
            "internal_imports": len(self.edges), "module_edges": [{"from": k[0], "to": k[1], "imports": len(v)} for k, v in sorted(mod_edges.items())],
            "_module_edge_examples": {f"{k[0]} -> {k[1]}": v[:3] for k, v in mod_edges.items()},
            "module_cycles": cycles, "file_cycles": file_cycles[:20], "file_cycles_total": len(file_cycles),
            "metrics": metrics, "top_fan_out_files": [{"file": k, "internal_deps": n} for n, k in top_files],
            "unresolved": [{"file": f, "line": ln, "spec": s} for f, ln, s in self.unresolved[:50]], "unresolved_total": len(self.unresolved),
            "parse_errors": self.parse_errors, "violations": [],
            "limitations": "Não vê imports calculados, injeção de dependência, acoplamento por banco/fila/HTTP nem aliases fora do tsconfig.",
        }


def apply_rules(rep: dict, rules: dict):
    ml = rules.get("module_layer", {})
    allowed = {k: set(v) for k, v in rules.get("allowed", {}).items()}
    out = []
    for key, examples in rep["_module_edge_examples"].items():
        ma, mb = key.split(" -> ")
        la, lb = ml.get(ma), ml.get(mb)
        if la and lb and la != lb and lb not in allowed.get(la, set()):
            out.append({"from_module": ma, "from_layer": la, "to_module": mb, "to_layer": lb, "examples": examples})
    rep["violations"] = out
    unknown = [m for m in rep["modules"] if m not in ml]
    if ml and unknown:
        rep["modules_without_layer"] = unknown


def to_mermaid(rep: dict) -> str:
    def nid(m):
        return "m_" + re.sub(r"\W", "_", m)
    cyc = {m for c in rep["module_cycles"] for m in c["modules"]}
    lines = ["flowchart LR"]
    for m in rep["modules"]:
        lines.append(f'  {nid(m)}["{m}"]')
    bad = {(v["from_module"], v["to_module"]) for v in rep.get("violations", [])}
    for i, e in enumerate(rep["module_edges"]):
        lines.append(f'  {nid(e["from"])} -->|{e["imports"]}| {nid(e["to"])}')
    for i, e in enumerate(rep["module_edges"]):
        if (e["from"], e["to"]) in bad or (e["from"] in cyc and e["to"] in cyc):
            lines.append(f"  linkStyle {i} stroke:#b42318,stroke-width:2px")
    if cyc:
        lines.append("  classDef ciclo stroke:#b42318,stroke-width:2px")
        lines.append("  class " + ",".join(nid(m) for m in sorted(cyc)) + " ciclo")
    return "\n".join(lines)


def to_markdown(rep: dict) -> str:
    L = [f"# Dependências: {rep['root']}", "",
         f"{rep['files']} arquivos · {len(rep['modules'])} módulos (profundidade {rep['depth']}) · {rep['internal_imports']} imports internos · "
         f"{len(rep['module_cycles'])} ciclo(s) entre módulos · {rep['file_cycles_total']} entre arquivos · {len(rep['violations'])} violação(ões) de camada", ""]
    if rep["module_cycles"]:
        L += ["## Ciclos entre módulos", ""]
        for c in rep["module_cycles"]:
            s = c["suggest_break"]
            L.append(f"- {' ↔ '.join(c['modules'])}: arestas " + ", ".join(f"{e['from']}→{e['to']} ({e['imports']})" for e in c["edges"]))
            L.append(f"  - Aresta mais fraca para quebrar: **{s['from']} → {s['to']}** ({s['imports']} import(s)), ex.: "
                     + "; ".join(f"`{x['from']}` → `{x['to']}`" for x in s["examples"]))
        L.append("")
    if rep["violations"]:
        L += ["## Violações de camada", ""]
        for v in rep["violations"]:
            L.append(f"- {v['from_module']} ({v['from_layer']}) → {v['to_module']} ({v['to_layer']}): " + "; ".join(f"`{x['from']}`" for x in v["examples"]))
        L.append("")
    L += ["## Módulos", "", "| Módulo | Arquivos | Linhas | Ca | Ce | I | Externos |", "|---|---:|---:|---:|---:|---:|---|"]
    for m in rep["metrics"]:
        L.append(f"| {m['module']} | {m['files']} | {m['loc']} | {m['Ca']} | {m['Ce']} | {'' if m['I'] is None else m['I']} | {', '.join(m['external'][:6])}{'…' if len(m['external']) > 6 else ''} |")
    L += ["", "## Diagrama", "", "```mermaid", to_mermaid(rep), "```", ""]
    if rep["unresolved_total"]:
        L += [f"## Imports não resolvidos ({rep['unresolved_total']})", ""] + [f"- `{u['file']}:{u['line']}` {u['spec']}" for u in rep["unresolved"][:15]] + [""]
    if rep["parse_errors"]:
        L += ["## Erros de leitura", ""] + [f"- {e}" for e in rep["parse_errors"][:15]] + [""]
    L += [f"_Limitações: {rep['limitations']}_"]
    return "\n".join(L)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("path")
    ap.add_argument("--depth", type=int, default=1)
    ap.add_argument("--rules")
    ap.add_argument("--format", choices=["md", "json", "mermaid"], default="md")
    ap.add_argument("--max-files", type=int, default=20000)
    ap.add_argument("--strict", action="store_true", help="sai com 1 se houver ciclo entre módulos ou violação")
    a = ap.parse_args(argv)
    root = Path(a.path)
    if not root.is_dir():
        print(f"ERRO: pasta não encontrada: {root}", file=sys.stderr)
        return 2
    if a.depth < 1:
        print("ERRO: --depth deve ser >= 1", file=sys.stderr)
        return 2
    rep = Analyzer(root, a.depth, a.max_files).run()
    if a.rules:
        try:
            apply_rules(rep, json.loads(Path(a.rules).read_text(encoding="utf-8")))
        except (OSError, ValueError) as e:
            print(f"ERRO: regras inválidas: {e}", file=sys.stderr)
            return 2
    if a.format == "json":
        r = dict(rep); r.pop("_module_edge_examples", None)
        print(json.dumps(r, ensure_ascii=False, indent=1))
    elif a.format == "mermaid":
        print(to_mermaid(rep))
    else:
        print(to_markdown(rep))
    return 1 if a.strict and (rep["module_cycles"] or rep["violations"]) else 0


if __name__ == "__main__":
    sys.exit(main())
