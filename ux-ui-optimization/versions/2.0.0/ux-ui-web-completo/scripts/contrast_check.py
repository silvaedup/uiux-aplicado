#!/usr/bin/env python3
"""Contraste WCAG 2.x entre pares de cor.

Uso:
  contrast_check.py "#1a1a1a" "#ffffff"                 # um par: texto e fundo
  contrast_check.py "rgb(0 0 0 / 50%)" "#fff" --large   # texto grande (limiar 3:1)
  contrast_check.py --pairs pares.json [--json]         # lote

pares.json: [{"name": "texto/fundo", "fg": "#222", "bg": "#fff", "kind": "text|large|ui"}]
  kind=text  -> exige 4.5 (1.4.3 AA) | large -> 3.0 (1.4.3 AA texto grande) | ui -> 3.0 (1.4.11)

Aceita: #rgb, #rgba, #rrggbb, #rrggbbaa, rgb()/rgba() (vírgula ou espaço, % ou 0-255),
hsl()/hsla(), nomes básicos (black, white, transparent). Cor de primeiro plano com alfa é
composta sobre o fundo antes do cálculo (fundo precisa ser opaco).

Saída: texto ou JSON. Código de saída: 0 todos passam, 1 algum falha, 2 entrada inválida.
Fórmula: luminância relativa WCAG 2.x (sRGB, limiar 0.04045) e razão (L1+0.05)/(L2+0.05).
"""
from __future__ import annotations

import argparse
import colorsys
import json
import re
import sys

NAMED = {"black": (0, 0, 0, 1.0), "white": (255, 255, 255, 1.0), "transparent": (0, 0, 0, 0.0)}
THRESHOLDS = {"text": 4.5, "large": 3.0, "ui": 3.0}


class ColorError(ValueError):
    pass


def _num(token: str, scale: float) -> float:
    token = token.strip()
    if token.endswith("%"):
        return float(token[:-1]) / 100 * scale
    return float(token)


def parse_color(value: str) -> tuple[float, float, float, float]:
    """Devolve (r, g, b, a) com r,g,b em 0-255 e a em 0-1."""
    s = value.strip().lower()
    if s in NAMED:
        return NAMED[s]
    m = re.fullmatch(r"#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})", s)
    if m:
        h = m.group(1)
        if len(h) in (3, 4):
            h = "".join(c * 2 for c in h)
        r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return (r, g, b, a)
    m = re.fullmatch(r"(rgba?|hsla?)\((.*)\)", s)
    if not m:
        raise ColorError(f"cor não reconhecida: {value!r}")
    fn, body = m.groups()
    body = body.replace("/", " / ")
    alpha = 1.0
    if "/" in body:
        body, a_tok = body.split("/", 1)
        alpha = _num(a_tok, 1.0)
    parts = [p for p in re.split(r"[\s,]+", body.strip()) if p]
    if len(parts) == 4:  # rgba(r, g, b, a) legado
        alpha = _num(parts[3], 1.0)
        parts = parts[:3]
    if len(parts) != 3:
        raise ColorError(f"cor não reconhecida: {value!r}")
    if fn.startswith("rgb"):
        r, g, b = (_num(p, 255) for p in parts)
    else:
        h = float(parts[0].replace("deg", "")) % 360 / 360
        sat = _num(parts[1] if parts[1].endswith("%") else parts[1] + "%", 1.0)
        light = _num(parts[2] if parts[2].endswith("%") else parts[2] + "%", 1.0)
        rr, gg, bb = colorsys.hls_to_rgb(h, light, sat)
        r, g, b = rr * 255, gg * 255, bb * 255
    for c in (r, g, b):
        if not 0 <= c <= 255:
            raise ColorError(f"canal fora da faixa em {value!r}")
    if not 0 <= alpha <= 1:
        raise ColorError(f"alfa fora da faixa em {value!r}")
    return (r, g, b, alpha)


def composite(fg, bg):
    if bg[3] < 1:
        raise ColorError("o fundo precisa ser opaco (informe a cor efetiva atrás do texto)")
    a = fg[3]
    return tuple(fg[i] * a + bg[i] * (1 - a) for i in range(3)) + (1.0,)


def luminance(rgb) -> float:
    def lin(c):
        c = c / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(c) for c in rgb[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(fg: str, bg: str) -> float:
    b = parse_color(bg)
    f = composite(parse_color(fg), b)
    l1, l2 = sorted((luminance(f), luminance(b)), reverse=True)
    return (l1 + 0.05) / (l2 + 0.05)


def evaluate(pairs):
    out = []
    for p in pairs:
        kind = p.get("kind", "text")
        if kind not in THRESHOLDS:
            raise ColorError(f"kind inválido: {kind}")
        ratio = contrast(p["fg"], p["bg"])
        need = THRESHOLDS[kind]
        # WCAG não arredonda: 4.499 falha. Comparamos o valor exato.
        out.append({"name": p.get("name", f'{p["fg"]} on {p["bg"]}'), "fg": p["fg"], "bg": p["bg"], "kind": kind,
                    "ratio": round(ratio, 2), "required": need, "pass": ratio >= need})
    return out


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("fg", nargs="?")
    ap.add_argument("bg", nargs="?")
    ap.add_argument("--large", action="store_true", help="texto grande (3:1)")
    ap.add_argument("--ui", action="store_true", help="componente/gráfico (3:1, WCAG 1.4.11)")
    ap.add_argument("--pairs", help="arquivo JSON com lista de pares")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args(argv)
    try:
        if a.pairs:
            with open(a.pairs, encoding="utf-8") as fh:
                pairs = json.load(fh)
        elif a.fg and a.bg:
            pairs = [{"fg": a.fg, "bg": a.bg, "kind": "large" if a.large else "ui" if a.ui else "text"}]
        else:
            ap.print_usage(sys.stderr)
            return 2
        res = evaluate(pairs)
    except (ColorError, KeyError, ValueError, OSError, json.JSONDecodeError) as e:
        print(f"ERRO: {e}", file=sys.stderr)
        return 2
    if a.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        for r in res:
            print(f'{"PASS" if r["pass"] else "FAIL"} {r["ratio"]:>5.2f}:1 (mín {r["required"]}) {r["name"]}')
    return 0 if all(r["pass"] for r in res) else 1


if __name__ == "__main__":
    sys.exit(main())
