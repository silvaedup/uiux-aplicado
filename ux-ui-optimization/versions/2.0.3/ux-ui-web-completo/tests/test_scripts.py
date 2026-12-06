"""Testes dos scripts Python da skill. Rode: python3 -m pytest -q tests/ (na pasta da skill)."""
from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"


def load(name):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / f"{name}.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def run(script, *args, cwd=None):
    p = subprocess.run([sys.executable, str(SCRIPTS / script), *map(str, args)], capture_output=True, text=True, timeout=60, cwd=cwd)
    return p.returncode, p.stdout, p.stderr


# ---------------------------------------------------------------- contrast_check
cc = load("contrast_check")


@pytest.mark.parametrize("fg,bg,expected", [
    ("#000", "#fff", 21.0), ("#fff", "#fff", 1.0), ("#767676", "#ffffff", 4.54), ("#777777", "#ffffff", 4.48),
    ("rgb(0 0 0 / 50%)", "#fff", 3.98),  # 127.5 -> lin 0.2141 -> 1.05/0.2641
    ("hsl(0 0% 46.3%)", "#fff", 4.54),
])
def test_contrast_known_values(fg, bg, expected):
    assert round(cc.contrast(fg, bg), 2) == pytest.approx(expected, abs=0.02)


def test_contrast_threshold_is_not_rounded():
    r = cc.evaluate([{"fg": "#777777", "bg": "#fff"}])[0]
    assert r["pass"] is False  # 4.48 < 4.5
    assert cc.evaluate([{"fg": "#777777", "bg": "#fff", "kind": "large"}])[0]["pass"] is True


@pytest.mark.parametrize("bad", ["#12", "rgb(300 0 0)", "blue-ish", "rgb(1 2)"])
def test_contrast_invalid_input(bad):
    with pytest.raises(cc.ColorError):
        cc.parse_color(bad)


def test_contrast_translucent_background_rejected():
    with pytest.raises(cc.ColorError):
        cc.contrast("#000", "rgb(255 255 255 / 50%)")


def test_contrast_cli_exit_codes():
    assert run("contrast_check.py", "#000", "#fff")[0] == 0
    assert run("contrast_check.py", "#999", "#fff")[0] == 1
    assert run("contrast_check.py", "nope", "#fff")[0] == 2


def test_all_palettes_in_knowledge_pass():
    pairs = []
    for line in (ROOT / "knowledge" / "colors.jsonl").read_text(encoding="utf-8").splitlines():
        d = json.loads(line)
        for p in d["pairs"]:
            pairs.append(p)
    res = cc.evaluate(pairs)
    assert len(res) >= 90
    assert [r["name"] for r in res if not r["pass"]] == []


# ---------------------------------------------------------------- search_knowledge
sk = load("search_knowledge")


def test_search_finds_relevant_entry():
    docs = sk.load()
    top = sk.search("tabela com filtros e ações em lote", docs, limit=3)
    assert top and top[0][1]["category"] in ("components", "design-patterns", "dashboards")


def test_search_accent_and_plural_insensitive():
    docs = sk.load()
    a = [d["id"] for _, d in sk.search("exclusão de registros", docs, limit=3)]
    b = [d["id"] for _, d in sk.search("exclusao de registro", docs, limit=3)]
    assert a == b


def test_search_category_filter_and_errors():
    assert run("search_knowledge.py", "paleta", "--category", "colors")[0] == 0
    assert run("search_knowledge.py", "x", "--category", "inexistente")[0] == 2
    assert run("search_knowledge.py", "zzqqxxyy")[0] == 1


def test_search_rejects_bad_kb(tmp_path):
    (tmp_path / "a.jsonl").write_text('{"id":"1","category":"c","title":"t"}\n{"id":"1","category":"c","title":"u"}\n')
    assert run("search_knowledge.py", "t", "--kb", tmp_path)[0] == 2
    (tmp_path / "a.jsonl").write_text("{quebrado\n")
    assert run("search_knowledge.py", "t", "--kb", tmp_path)[0] == 2


# ---------------------------------------------------------------- analyze_dependencies
ad = load("analyze_dependencies")


def write(root: Path, files: dict):
    for rel, content in files.items():
        p = root / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content, encoding="utf-8")


def analyze(root, depth=1):
    a = ad.Analyzer(root, depth, 20000)
    a.run()
    return a.report()


def test_deps_detects_cycle_and_ignores_fake_imports(tmp_path):
    write(tmp_path, {
        "clientes/s.ts": 'import { a } from "../apolices/m";\n// import x from "../sinistros/s";\nconst s = "import y from \'../sinistros/s\'";\n',
        "apolices/m.ts": 'import { b } from "../sinistros/s";\nexport const a = 1;\n',
        "sinistros/s.ts": 'import { c } from "../clientes/s";\nconst r = /import z from "x"/;\nexport const b = `${"import"}`;\n',
        "shared/u.ts": "export const u = 1;\n",
    })
    rep = analyze(tmp_path)
    assert rep["internal_imports"] == 3
    assert len(rep["module_cycles"]) == 1
    assert set(rep["module_cycles"][0]["modules"]) == {"clientes", "apolices", "sinistros"}


def test_deps_no_false_cycle(tmp_path):
    write(tmp_path, {"a/x.js": 'import "../b/y.js";\n', "b/y.js": 'const z = require("../c/z");\n', "c/z.js": "module.exports = 1;\n"})
    rep = analyze(tmp_path)
    assert rep["module_cycles"] == [] and rep["internal_imports"] == 2


def test_deps_tsconfig_alias_and_vue(tmp_path):
    write(tmp_path, {
        "tsconfig.json": '{ // comentário\n "compilerOptions": {"baseUrl": ".", "paths": {"@/*": ["src/*"]}}}',
        "src/ui/Comp.vue": '<template><div/></template>\n<script setup lang="ts">\nimport { api } from "@/api/client";\n</script>\n',
        "src/api/client.ts": "export const api = 1;\n",
    })
    rep = analyze(tmp_path, depth=2)
    edges = {(e["from"], e["to"]) for e in rep["module_edges"]}
    assert ("src/ui", "src/api") in edges


def test_deps_python_cycle(tmp_path):
    write(tmp_path, {"pkg/__init__.py": "", "pkg/a/__init__.py": "", "pkg/b/__init__.py": "",
                     "pkg/a/m.py": "from ..b import n\n", "pkg/b/n.py": "from pkg.a import m\n"})
    rep = analyze(tmp_path, depth=2)
    assert any(set(c["modules"]) == {"pkg/a", "pkg/b"} for c in rep["module_cycles"])


def test_deps_layer_rules_and_strict_exit(tmp_path):
    write(tmp_path, {"domain/x.ts": 'import "../infra/db";\n', "infra/db.ts": "export {};\n"})
    rules = tmp_path / "rules.json"
    rules.write_text(json.dumps({"module_layer": {"domain": "domain", "infra": "infra"}, "allowed": {"infra": ["domain"]}}))
    rep = analyze(tmp_path)
    ad.apply_rules(rep, json.loads(rules.read_text()))
    assert len(rep["violations"]) == 1 and rep["violations"][0]["from_module"] == "domain"
    assert run("analyze_dependencies.py", tmp_path, "--rules", rules, "--strict")[0] == 1
    assert run("analyze_dependencies.py", tmp_path, "--rules", rules)[0] == 0
    assert run("analyze_dependencies.py", tmp_path / "nao-existe")[0] == 2


def test_deps_mermaid_output(tmp_path):
    write(tmp_path, {"a/x.js": 'import "../b/y.js";\n', "b/y.js": ""})
    code, out, _ = run("analyze_dependencies.py", tmp_path, "--format", "mermaid")
    assert code == 0 and out.lstrip().startswith(("flowchart", "graph"))


# ---------------------------------------------------------------- a11y_static_audit
au = load("a11y_static_audit")

GOOD = """<!doctype html><html lang="pt-BR"><head><title>Ok</title></head><body><h1>T</h1>
<label for="v">Valor</label><input id="v" inputmode="decimal"><button>Salvar</button></body></html>"""


def levels(html):
    return sorted((f["level"], f["wcag"]) for f in au.audit(html))


def test_a11y_clean_page():
    assert [f for f in au.audit(GOOD) if f["level"] != "advisory"] == []


@pytest.mark.parametrize("html,wcag", [
    ('<html><head><title>x</title></head><body><h1>a</h1></body></html>', "3.1.1"),
    ('<html lang="pt"><head></head><body><h1>a</h1></body></html>', "2.4.2"),
    ('<html lang="pt"><head><title>x</title><meta name="viewport" content="width=device-width, user-scalable=no"></head><body><h1>a</h1></body></html>', "1.4.4"),
    ('<html lang="pt"><head><title>x</title></head><body><h1>a</h1><img src="a.png"></body></html>', "1.1.1"),
    ('<html lang="pt"><head><title>x</title></head><body><h1>a</h1><input placeholder="Nome"></body></html>', "3.3.2"),
    ('<html lang="pt"><head><title>x</title></head><body><h1>a</h1><button><svg></svg></button></body></html>', "4.1.2"),
    ('<html lang="pt"><head><title>x</title></head><body><h1>a</h1><input aria-label="a" aria-describedby="nada"></body></html>', "4.1.2"),
])
def test_a11y_detects_errors(html, wcag):
    assert ("error", wcag) in levels(html)


def test_a11y_label_wrapping_and_aria_label_ok():
    html = '<html lang="pt"><head><title>x</title></head><body><h1>a</h1><label>Nome <input></label><input aria-label="Busca"></body></html>'
    assert [f for f in au.audit(html) if f["level"] == "error"] == []


def test_a11y_cli_exit_codes(tmp_path):
    ok, bad = tmp_path / "ok.html", tmp_path / "bad.html"
    ok.write_text(GOOD)
    bad.write_text("<html><body><img src=x></body></html>")
    assert run("a11y_static_audit.py", ok)[0] == 0
    assert run("a11y_static_audit.py", bad)[0] == 1
    assert run("a11y_static_audit.py", tmp_path / "nada.html")[0] == 2


def test_a11y_original_app_has_placeholder_only_fields():
    orig = ROOT.parent.parent / "original/extracted/ux-ui-web-completo/evals/melhora-ux-geral/files/gastos.html"
    if not orig.exists():
        pytest.skip("original fora da árvore de desenvolvimento")
    errs = [f for f in au.audit(orig.read_text(encoding="utf-8")) if f["level"] == "error"]
    assert len(errs) == 2 and all(f["wcag"] == "3.3.2" for f in errs)


# ---------------------------------------------------------------- validate_skill
vs = load("validate_skill")


def test_validate_this_skill_is_clean():
    findings, info = vs.validate(ROOT)
    assert [f for f in findings if f["level"] == "error"] == []
    assert info["description_chars"] <= 1024 and info["skill_md_lines"] <= 500


def test_validate_detects_problems(tmp_path):
    sk_dir = tmp_path / "Minha_Skill"
    (sk_dir / "references").mkdir(parents=True)
    (sk_dir / "references" / "orfa.md").write_text("nada")
    (sk_dir / "SKILL.md").write_text("---\nname: Minha_Skill\ndescription: " + "x" * 1100 + "\n---\nVeja `references/falta.md`.\n")
    msgs = [f["message"] for f in vs.validate(sk_dir)[0]]
    assert any("name inválido" in m for m in msgs)
    assert any("> 1024" in m for m in msgs)
    assert any("references/falta.md" in m for m in msgs)
    assert any("órfã" in m for m in msgs)
    assert run("validate_skill.py", sk_dir)[0] == 1


def test_validate_missing_frontmatter(tmp_path):
    (tmp_path / "SKILL.md").write_text("# sem frontmatter\n")
    assert any("frontmatter" in f["message"] for f in vs.validate(tmp_path)[0])


def test_validate_alternation_expansion():
    assert vs.expand("references/frameworks/<a|b>.md") == ["references/frameworks/a.md", "references/frameworks/b.md"]
    assert vs.expand("templates/<nome>.md") == []


def test_a11y_review_additions():
    base = '<html lang="pt"><head><title>x</title></head><body><h1>a</h1>%s</body></html>'
    assert ("error", "1.1.1") in levels(base % '<input type="image" src="ok.png">')
    assert ("warning", "2.1.1") in levels(base % '<div role="button">Salvar</div>')
    assert ("warning", "2.1.1") not in levels(base % '<div role="button" tabindex="0">Salvar</div>')


def test_synonyms_unique_and_not_tenant_for_generic_client():
    import ast
    tree=ast.parse((SCRIPTS/'search_knowledge.py').read_text())
    assignment=next(n for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='SYNONYMS' for t in n.targets))
    keys=[ast.literal_eval(k) for k in assignment.value.keys]
    assert len(keys)==len(set(keys))
    assert 'tenant' not in dict(sk.expand(sk.tokens('cliente')))
    assert len(sk.expand(sk.tokens('fonte fontes fonte')))==len(dict(sk.expand(sk.tokens('fonte fontes fonte'))))


def test_search_relevance_cutoff():
    assert run('search_knowledge.py','dashboard','--min-score','10000')[0]==1
    assert run('search_knowledge.py','dashboard','--min-score','nan')[0]==2


def test_fixture_uses_exact_shared_patterns():
    fixture=(ROOT/'evals/functional/melhora-ux-geral/referencia/gastos.html').read_text(encoding='utf-8')
    for name in ['money.mjs','deferred-delete.mjs']:
        module=(ROOT/'assets/patterns'/name).read_text(encoding='utf-8').replace('export function','function')
        assert module.strip() in fixture
