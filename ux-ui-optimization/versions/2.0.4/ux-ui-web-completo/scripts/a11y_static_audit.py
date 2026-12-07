#!/usr/bin/env python3
"""Auditoria estática de acessibilidade em HTML (sem navegador, sem dependências).

Uso:
  a11y_static_audit.py arquivo.html [outro.html ...] [--json] [--min error|warning|advisory]

Detecta no HTML como escrito (não no DOM renderizado por JavaScript):
  error    : sem lang (3.1.1); sem <title> (2.4.2); zoom bloqueado (1.4.4); <img> sem alt (1.1.1);
             campo sem rótulo (1.3.1/3.3.2/4.1.2); botão/link sem nome (4.1.2/2.4.4);
             aria-labelledby/describedby para id inexistente (4.1.2); iframe sem title (4.1.2);
             ids duplicados referenciados por label/aria (1.3.1/4.1.2)
  warning  : tabindex > 0 (2.4.3); elemento não interativo com onclick sem role/tabindex (2.1.1);
             <a> sem href usado como botão (2.1.1/4.1.2); outline:none sem :focus-visible (2.4.7);
             placeholder como único rótulo (3.3.2)
  advisory : títulos pulando nível; sem <h1>; e-mail/telefone sem autocomplete (1.3.5);
             type=number em campo monetário; alert()/confirm() no script; innerHTML com template
Resultado não prova conformidade: conteúdo gerado por JS, contraste e foco exigem navegador
(scripts/browser_audit.cjs) e verificação manual.
Código de saída: 0 sem achados >= --min (padrão error); 1 com achados; 2 erro de uso.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

LEVELS = {"advisory": 0, "warning": 1, "error": 2}
FORM_INPUT_SKIP = {"hidden", "submit", "button", "reset", "image"}
INTERACTIVE = {"a", "button", "input", "select", "textarea", "summary", "details", "label", "option"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class Node:
    __slots__ = ("tag", "attrs", "line", "children", "parent", "text")

    def __init__(self, tag, attrs, line, parent):
        self.tag, self.attrs, self.line, self.parent = tag, attrs, line, parent
        self.children, self.text = [], []

    def all_text(self) -> str:
        parts = list(self.text)
        for c in self.children:
            if c.tag == "img":
                parts.append(c.attrs.get("alt", "") or "")
            elif c.attrs.get("aria-hidden") != "true":
                parts.append(c.all_text())
        return " ".join(p for p in parts if p).strip()

    def walk(self):
        yield self
        for c in self.children:
            yield from c.walk()


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", {}, 0, None)
        self.cur = self.root
        self.scripts, self.styles = [], []
        self._raw = None

    def handle_starttag(self, tag, attrs):
        n = Node(tag, {k: (v if v is not None else "") for k, v in attrs}, self.getpos()[0], self.cur)
        self.cur.children.append(n)
        if tag in ("script", "style"):
            self._raw = (tag, self.getpos()[0], [])
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        n = Node(tag, {k: (v if v is not None else "") for k, v in attrs}, self.getpos()[0], self.cur)
        self.cur.children.append(n)

    def handle_endtag(self, tag):
        if self._raw and tag == self._raw[0]:
            (self.scripts if tag == "script" else self.styles).append((self._raw[1], "".join(self._raw[2])))
            self._raw = None
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is not self.root:
            self.cur = n.parent

    def handle_data(self, data):
        if self._raw:
            self._raw[2].append(data)
        elif data.strip():
            self.cur.text.append(data.strip())


def audit(html: str, name: str = "<html>"):
    t = Tree()
    t.feed(html)
    t.close()
    nodes = list(t.root.walk())[1:]
    ids = Counter(n.attrs["id"] for n in nodes if n.attrs.get("id"))
    by_id = {n.attrs["id"]: n for n in nodes if n.attrs.get("id")}
    label_for = {n.attrs.get("for") for n in nodes if n.tag == "label" and n.attrs.get("for")}
    findings = []

    def add(level, wcag, line, msg, snippet=""):
        findings.append({"file": name, "line": line, "level": level, "wcag": wcag, "message": msg, "snippet": snippet[:120]})

    def snippet(n):
        a = " ".join(f'{k}="{v}"' for k, v in list(n.attrs.items())[:4])
        return f"<{n.tag} {a}>".replace(" >", ">")

    def has_name(n) -> bool:
        if n.attrs.get("aria-label", "").strip() or n.attrs.get("title", "").strip():
            return True
        lb = n.attrs.get("aria-labelledby", "").split()
        if lb and any(i in by_id and by_id[i].all_text() for i in lb):
            return True
        return bool(n.all_text())

    html_el = next((n for n in nodes if n.tag == "html"), None)
    if not html_el or not html_el.attrs.get("lang", "").strip():
        add("error", "3.1.1", html_el.line if html_el else 1, "Página sem atributo lang no <html>.")
    title = next((n for n in nodes if n.tag == "title"), None)
    if not title or not title.all_text():
        add("error", "2.4.2", title.line if title else 1, "Página sem <title> descritivo.")
    for n in nodes:
        a, tag = n.attrs, n.tag
        if tag == "meta" and a.get("name", "").lower() == "viewport":
            c = a.get("content", "").replace(" ", "").lower()
            m = re.search(r"maximum-scale=([\d.]+)", c)
            if "user-scalable=no" in c or "user-scalable=0" in c or (m and float(m.group(1)) < 2):
                add("error", "1.4.4", n.line, "Zoom bloqueado no meta viewport.", a.get("content", ""))
        if tag == "img" and "alt" not in a and a.get("role") != "presentation" and a.get("aria-hidden") != "true":
            add("error", "1.1.1", n.line, "<img> sem alt (use alt=\"\" se for decorativa).", snippet(n))
        if tag == "input" and a.get("type", "").lower() == "image" and not (a.get("alt", "").strip() or a.get("aria-label", "").strip()):
            add("error", "1.1.1", n.line, "<input type=image> sem alt.", snippet(n))
        if a.get("role") in ("button", "link", "checkbox", "tab", "menuitem", "switch") and tag not in INTERACTIVE and "tabindex" not in a:
            add("warning", "2.1.1", n.line, f'role="{a["role"]}" em <{tag}> sem tabindex (não recebe foco pelo teclado).', snippet(n))
        if tag in ("input", "select", "textarea") and a.get("type", "text").lower() not in FORM_INPUT_SKIP:
            labelled = (a.get("id") and a["id"] in label_for) or a.get("aria-label", "").strip() or a.get("aria-labelledby") or a.get("title", "").strip()
            p = n.parent
            while p is not None and not labelled:
                if p.tag == "label":
                    labelled = True
                p = p.parent
            if not labelled:
                if a.get("placeholder"):
                    add("error", "3.3.2", n.line, f'Campo só com placeholder ("{a["placeholder"]}"), sem rótulo.', snippet(n))
                else:
                    add("error", "1.3.1", n.line, "Campo de formulário sem rótulo.", snippet(n))
            if a.get("type", "").lower() in ("email", "tel") and not a.get("autocomplete"):
                add("advisory", "1.3.5", n.line, "Campo de e-mail/telefone sem autocomplete (se for dado da própria pessoa).", snippet(n))
            if a.get("type", "").lower() == "number" and re.search(r"valor|preco|preço|price|amount|total", (a.get("name", "") + a.get("id", "")), re.I):
                add("advisory", "—", n.line, "type=number em campo monetário: prefira type=text inputmode=decimal.", snippet(n))
        if tag == "button" or (tag == "input" and a.get("type", "").lower() in ("button", "submit", "reset")):
            if tag == "button" and not has_name(n):
                add("error", "4.1.2", n.line, "Botão sem nome acessível.", snippet(n))
            if tag == "input" and not (a.get("value") or a.get("aria-label")) and a.get("type", "").lower() == "button":
                add("error", "4.1.2", n.line, "input type=button sem value/nome.", snippet(n))
        if tag == "a":
            if "href" in a and not has_name(n):
                add("error", "2.4.4", n.line, "Link sem texto ou nome acessível.", snippet(n))
            if "href" not in a and ("onclick" in a) and a.get("role") != "button":
                add("warning", "2.1.1", n.line, "<a> sem href usado como botão (use <button>).", snippet(n))
        if tag == "iframe" and not a.get("title", "").strip():
            add("error", "4.1.2", n.line, "<iframe> sem title.", snippet(n))
        for attr in ("aria-labelledby", "aria-describedby", "aria-controls", "aria-errormessage"):
            for ref in a.get(attr, "").split():
                if ref not in by_id:
                    add("error", "4.1.2", n.line, f'{attr} aponta para id inexistente "{ref}".', snippet(n))
        ti = a.get("tabindex", "")
        if ti.lstrip("-").isdigit() and int(ti) > 0:
            add("warning", "2.4.3", n.line, f"tabindex={ti} positivo altera a ordem do foco.", snippet(n))
        if "onclick" in a and tag not in INTERACTIVE and not a.get("role") and "tabindex" not in a:
            add("warning", "2.1.1", n.line, f"<{tag}> com onclick sem role e tabindex (inacessível por teclado).", snippet(n))
    for i, c in ids.items():
        if c > 1 and (i in label_for or any(i in n.attrs.get(x, "").split() for n in nodes for x in ("aria-labelledby", "aria-describedby"))):
            add("error", "1.3.1", by_id[i].line, f'id "{i}" duplicado e referenciado por rótulo/ARIA.')
    heads = [(int(n.tag[1]), n.line) for n in nodes if re.fullmatch(r"h[1-6]", n.tag)]
    if not any(h == 1 for h, _ in heads):
        add("advisory", "1.3.1", 1, "Sem <h1> no HTML estático.")
    for (h1, _), (h2, ln) in zip(heads, heads[1:]):
        if h2 > h1 + 1:
            add("advisory", "1.3.1", ln, f"Título pula de h{h1} para h{h2}.")
    for line, css in t.styles:
        if re.search(r"outline\s*:\s*(none|0)\b", css) and ":focus-visible" not in css:
            add("warning", "2.4.7", line, "outline: none sem estilo :focus-visible substituto.")
    for line, js in t.scripts:
        for m in re.finditer(r"\b(alert|confirm)\s*\(", js):
            add("advisory", "3.3.1", line + js.count("\n", 0, m.start()), f"{m.group(1)}() no script: prefira mensagem no contexto/desfazer.")
        for m in re.finditer(r"innerHTML\s*[+]?=\s*`[^`]*\$\{", js):
            add("advisory", "segurança", line + js.count("\n", 0, m.start()), "innerHTML com template e interpolação: risco de XSS se o dado vier do usuário.")
    findings.sort(key=lambda f: (-LEVELS[f["level"]], f["line"]))
    return findings


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("files", nargs="+")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--min", choices=list(LEVELS), default="error", help="nível mínimo que faz sair com 1")
    a = ap.parse_args(argv)
    allf = []
    for f in a.files:
        p = Path(f)
        if not p.is_file():
            print(f"ERRO: arquivo não encontrado: {f}", file=sys.stderr)
            return 2
        allf += audit(p.read_text(encoding="utf-8", errors="replace"), str(p))
    if a.json:
        print(json.dumps(allf, ensure_ascii=False, indent=1))
    else:
        for x in allf:
            print(f'{x["file"]}:{x["line"]} [{x["level"]}] {x["wcag"]} {x["message"]}' + (f'  {x["snippet"]}' if x["snippet"] else ""))
        c = Counter(x["level"] for x in allf)
        print(f'\n{c.get("error", 0)} erro(s), {c.get("warning", 0)} aviso(s), {c.get("advisory", 0)} recomendação(ões). '
              "Estático: não cobre conteúdo gerado por JS, contraste nem foco.")
    return 1 if any(LEVELS[x["level"]] >= LEVELS[a.min] for x in allf) else 0


if __name__ == "__main__":
    sys.exit(main())
