#!/usr/bin/env python3
"""Busca na base local knowledge/*.jsonl e devolve só as entradas relevantes.

Uso:
  search_knowledge.py "tabela com filtros para back-office" [--category components] [--limit 5]
  search_knowledge.py "paleta seguros" --category colors --full      # entrada completa
  search_knowledge.py --list                                          # categorias e contagens
  search_knowledge.py "..." --json

Algoritmo: BM25 (k1=1.2, b=0.75) com campos ponderados (título ×3, tags ×2, resto ×1),
normalização (minúsculas, sem acentos), radical leve para plurais em pt/en e sinônimos
pt<->en curtos. Sem dependências, sem rede, sem índice persistido (base pequena: < 1 ms
para indexar). Modos alternativos (--mode substring|bm25-plain) existem só para a
comparação documentada em evals/benchmarks/retrieval/.

Saída padrão compacta: id, título, categoria, pontuação e as orientações truncadas.
Código de saída: 0 com resultados, 1 sem resultados, 2 erro de uso/dados.
"""
from __future__ import annotations

import argparse
import json
import math
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

KB_DIR = Path(__file__).resolve().parent.parent / "knowledge"
FIELD_WEIGHTS = {"title": 3, "tags": 2}
SKIP_FIELDS = {"id", "category", "pairs"}
STOP = set("a o e de da do das dos em no na nos nas um uma para por com sem que se ao as os the of and for to in on with or is it".split())
SYNONYMS = {
    "tabela": ["table", "grid"], "table": ["tabela"], "painel": ["dashboard"], "dashboard": ["painel"],
    "filtro": ["filter"], "filter": ["filtro"], "busca": ["search", "pesquisa"], "search": ["busca"], "pesquisa": ["busca"],
    "formulario": ["form"], "form": ["formulario"], "erro": ["error", "validacao"], "error": ["erro"],
    "exclusao": ["excluir", "delete", "apagar"], "excluir": ["exclusao"], "delete": ["exclusao"], "apagar": ["exclusao"],
    "desfazer": ["undo"], "undo": ["desfazer"], "cor": ["cores", "paleta"], "cores": ["paleta"], "paleta": ["cores"],
    "fonte": ["tipografia"], "fontes": ["tipografia"], "tipografia": ["fonte"],
    "modal": ["dialogo"], "dialogo": ["modal"], "carregando": ["loading", "skeleton"], "loading": ["carregando"],
    "vazio": ["empty"], "empty": ["vazio"], "multitenant": ["multi-tenant", "tenant"],
    "legado": ["legacy", "migracao"], "microservicos": ["microsservicos"], "escuro": ["dark"], "dark": ["escuro"],
    "seguradora": ["seguros"], "corretora": ["seguros"], "sinistro": ["sinistros"], "landing": ["persuadir"],
    "date": ["data"],
    # vocabulário bilíngue genérico de interface e arquitetura (en -> pt)
    "microservice": ["microsservico"], "monolith": ["monolito"], "team": ["equipe"], "small": ["pequena"],
    "font": ["fonte", "tipografia"], "typeface": ["fonte", "tipografia"], "pairing": ["tipografia"],
    "documentation": ["documentacao"], "news": ["noticia", "jornalismo"], "sorting": ["ordenacao"], "sort": ["ordenacao"],
    "selection": ["selecao"], "row": ["linha"], "bulk": ["lote", "massa"], "irreversible": ["irreversivel"],
    "confirm": ["confirmacao"], "color": ["cores", "paleta"], "colors": ["cores", "paleta"], "palette": ["paleta"],
    "startup": ["tecnologia"], "tech": ["tecnologia"], "clinic": ["clinica"], "client": ["cliente"], "customer": ["cliente"],
    "legacy": ["legado"], "migration": ["migracao"], "event": ["evento"], "queue": ["fila"], "cache": ["cache"],
    "report": ["relatorio"], "shortcut": ["atalho"], "keyboard": ["teclado"], "step": ["etapa"], "wizard": ["etapa"],
    "pricing": ["preco"], "notification": ["notificacao"], "settings": ["configuracao"], "upload": ["arquivo"],
    "tenant": ["multi-tenant", "isolamento"], "isolation": ["isolamento"], "split": ["separar", "extrair"],
    # pt coloquial -> termo técnico da base
    "vazar": ["vazamento", "isolamento"], "atrasado": ["atrasados", "prazo", "sla"],
    "passo": ["etapa"], "lote": ["massa"], "varios": ["lote"], "terceiro": ["terceiros", "integracao"],
}


def norm(text: str) -> str:
    text = unicodedata.normalize("NFKD", str(text).lower())
    return "".join(c for c in text if not unicodedata.combining(c))


def stem(tok: str) -> str:
    for suf in ("oes", "aes", "ais", "eis"):
        if tok.endswith(suf) and len(tok) > 5:
            return tok[: -len(suf)] + {"oes": "ao", "aes": "ao", "ais": "al", "eis": "el"}[suf]
    if tok.endswith("es") and len(tok) > 5 and tok[-3] in "rsz":
        return tok[:-2]
    if tok.endswith("s") and len(tok) > 3 and not tok.endswith("ss"):
        return tok[:-1]
    return tok


def tokens(text: str, use_stem=True) -> list[str]:
    out = []
    for t in re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)*", norm(text)):
        if t in STOP or len(t) < 2:
            continue
        parts = [t] + (t.split("-") if "-" in t else [])
        out.extend(stem(p) if use_stem else p for p in parts)
    return out


def flatten(value) -> str:
    if isinstance(value, dict):
        return " ".join(f"{k} {flatten(v)}" for k, v in value.items())
    if isinstance(value, list):
        return " ".join(flatten(v) for v in value)
    return str(value)


def load(kb_dir: Path = KB_DIR) -> list[dict]:
    docs = []
    files = sorted(kb_dir.glob("*.jsonl"))
    if not files:
        raise FileNotFoundError(f"nenhum .jsonl em {kb_dir}")
    for f in files:
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                d = json.loads(line)
            except json.JSONDecodeError as e:
                raise ValueError(f"{f.name}:{n}: JSON inválido ({e})") from e
            for req in ("id", "category", "title"):
                if req not in d:
                    raise ValueError(f"{f.name}:{n}: campo obrigatório ausente: {req}")
            docs.append(d)
    ids = [d["id"] for d in docs]
    dup = [i for i, c in Counter(ids).items() if c > 1]
    if dup:
        raise ValueError(f"ids duplicados: {dup}")
    return docs


def doc_terms(d: dict, use_stem=True) -> Counter:
    c = Counter()
    for k, v in d.items():
        if k in SKIP_FIELDS:
            continue
        w = FIELD_WEIGHTS.get(k, 1)
        for t in tokens(flatten(v), use_stem):
            c[t] += w
    return c


def expand(q_tokens: list[str], use_syn=True) -> list[tuple[str, float]]:
    out = dict.fromkeys(q_tokens, 1.0)
    if use_syn:
        normalized = {}
        for key, values in SYNONYMS.items():
            for token in tokens(key):
                normalized.setdefault(token, set()).update(t for value in values for t in tokens(value))
        for t in q_tokens:
            for st in sorted(normalized.get(t, ())):
                out.setdefault(st, 0.5)
    return list(out.items())


def search(query, docs, category=None, limit=5, mode="bm25"):
    pool = [d for d in docs if not category or d["category"] == category]
    if not pool:
        return []
    if mode == "substring":  # linha de base: conta palavras da consulta presentes no texto
        qs = [t for t in re.findall(r"\w+", norm(query)) if t not in STOP]
        scored = [(sum(norm(flatten(d)).count(t) > 0 for t in qs), d) for d in pool]
    else:
        use = mode == "bm25"
        terms = [doc_terms(d, use_stem=use) for d in pool]
        n = len(pool)
        avgdl = sum(sum(t.values()) for t in terms) / n
        df = Counter(t for tc in terms for t in tc)
        k1, b = 1.2, 0.75
        q = expand(tokens(query, use_stem=use), use_syn=use)
        scored = []
        for d, tc in zip(pool, terms):
            dl = sum(tc.values())
            s = 0.0
            for t, wq in q:
                if t in tc:
                    idf = math.log(1 + (n - df[t] + 0.5) / (df[t] + 0.5))
                    f = tc[t]
                    s += wq * idf * f * (k1 + 1) / (f + k1 * (1 - b + b * dl / avgdl))
            scored.append((s, d))
    scored = [x for x in scored if x[0] > 0]
    scored.sort(key=lambda x: (-x[0], x[1]["id"]))
    return [(round(s, 3), d) for s, d in scored[:limit]]


def compact(d: dict, width=260) -> str:
    g = d.get("guidance", "")
    g = g if len(g) <= width else g[: width - 1].rsplit(" ", 1)[0] + "…"
    extra = ""
    if d["category"] == "colors":
        t = d.get("tokens", {})
        extra = " | " + ", ".join(f"{k} {v}" for k, v in t.items() if k in ("bg", "text", "action", "danger", "focus"))
    if d["category"] == "typography":
        extra = f' | {d.get("fonts", "")} ({d.get("license", "")})'
    return f'{g}{extra}'


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("query", nargs="?")
    ap.add_argument("--category")
    ap.add_argument("--limit", type=int, default=5)
    ap.add_argument("--min-score", type=float, default=0, help="corte opcional de relevância, não probabilidade calibrada")
    ap.add_argument("--full", action="store_true")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--mode", choices=["bm25", "bm25-plain", "substring"], default="bm25")
    ap.add_argument("--kb", default=str(KB_DIR))
    a = ap.parse_args(argv)
    try:
        docs = load(Path(a.kb))
    except (OSError, ValueError) as e:
        print(f"ERRO: {e}", file=sys.stderr)
        return 2
    cats = Counter(d["category"] for d in docs)
    if a.list:
        for c, n in sorted(cats.items()):
            print(f"{c}\t{n}")
        return 0
    if not a.query:
        ap.print_usage(sys.stderr)
        return 2
    if a.category and a.category not in cats:
        print(f"ERRO: categoria desconhecida {a.category!r}. Use: {', '.join(sorted(cats))}", file=sys.stderr)
        return 2
    res = search(a.query, docs, a.category, max(1, min(a.limit, 20)), a.mode)
    if a.min_score < 0 or not math.isfinite(a.min_score):
        print("ERRO: min-score inválido", file=sys.stderr)
        return 2
    res = [(s, d) for s, d in res if s >= a.min_score]
    if a.json:
        print(json.dumps([{"score": s, **(d if a.full else {"id": d["id"], "category": d["category"], "title": d["title"]})} for s, d in res],
                         ensure_ascii=False, indent=1))
    elif not res:
        print("Nenhum resultado. Tente termos do domínio ou outra categoria (--list).")
    else:
        for s, d in res:
            if a.full:
                print(json.dumps(d, ensure_ascii=False, indent=1))
            else:
                print(f'[{d["category"]}] {d["id"]} — {d["title"]} (score {s})\n  {compact(d)}')
    return 0 if res else 1


if __name__ == "__main__":
    sys.exit(main())
