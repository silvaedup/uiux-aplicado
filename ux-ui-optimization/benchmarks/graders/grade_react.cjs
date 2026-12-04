#!/usr/bin/env node
// grade_react.cjs — avalia CadastroCliente.tsx pelo comportamento (jsdom + React 18), não por texto.
// Uso: node grade_react.cjs <CadastroCliente.tsx> [--json]
// Saída JSON {checks:[{id,level,status,detail}], score}; código 0 se todos os critical/required passam, 1 se não, 2 erro.
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const file = process.argv[2];
const asJson = process.argv.includes("--json");
if (!file || !fs.existsSync(file)) { console.error("uso: grade_react.cjs <arquivo.tsx>"); process.exit(2); }
const src = fs.readFileSync(file, "utf8");
const ts = require(path.join(execSync("npm root -g").toString().trim(), "typescript"));
const { JSDOM } = require("jsdom");

const checks = [];
const add = (id, level, ok, detail = "") => checks.push({ id, level, status: ok === null ? "SKIP" : ok ? "PASS" : "FAIL", detail });

// --- estático: sem biblioteca nova, alert removido
const imports = [...src.matchAll(/^\s*import[^"']*["']([^"']+)["']/gm)].map((m) => m[1]);
const foreign = imports.filter((s) => s !== "react" && !s.startsWith("."));
add("sem-lib-nova", "critical", foreign.length === 0, foreign.join(", "));
add("sem-alert-no-codigo", "required", !/\balert\s*\(/.test(src.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "")));

// --- transpila e monta
let mod;
try {
  const out = ts.transpileModule(src, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } });
  const dom = new JSDOM("<!doctype html><html><body><div id=root></div></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
  Object.assign(global, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node,
    // APIs de navegador que componentes reais usam (saída de modelo usou rAF para mover o foco)
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window) });
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const m = { exports: {} };
  const req = (s) => (s.startsWith("react") ? require(s) : (() => { throw new Error("import não suportado: " + s); })());
  new Function("require", "module", "exports", "React", out.outputText)(req, m, m.exports, require("react"));
  mod = m.exports;
} catch (e) {
  add("compila-e-carrega", "critical", false, e.message);
  return finish();
}
const Comp = mod.CadastroCliente || mod.default;
add("exporta-CadastroCliente", "critical", typeof Comp === "function");
if (typeof Comp !== "function") return finish();

const React = require("react");
const { createRoot } = require("react-dom/client");
const act = require("react").act || require("react-dom/test-utils").act;
const doc = global.document;
let alerts = 0;
global.window.alert = () => { alerts++; };
global.alert = global.window.alert;

function setValue(input, v) {
  const proto = input.tagName === "TEXTAREA" ? global.window.HTMLTextAreaElement.prototype : global.window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(input, v);
  input.dispatchEvent(new global.window.Event("input", { bubbles: true }));
}
const labelText = (input) => {
  let t = "";
  if (input.id) doc.querySelectorAll(`label[for="${input.id}"]`).forEach((l) => (t += l.textContent));
  const wrap = input.closest("label"); if (wrap) t += wrap.textContent;
  return t.trim();
};
function fields() {
  const inputs = [...doc.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]), textarea")];
  const find = (re, i) => inputs.find((x) => re.test(labelText(x))) || inputs.find((x) => re.test((x.name || "") + (x.id || "") + (x.placeholder || ""))) || inputs[i];
  return { inputs, nome: find(/nome/i, 0), cpf: find(/cpf/i, 1), email: find(/e-?mail/i, 2) };
}
async function submit() {
  const form = doc.querySelector("form");
  await act(async () => { form.dispatchEvent(new global.window.Event("submit", { bubbles: true, cancelable: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
}
const described = (el) => (el.getAttribute("aria-describedby") || el.getAttribute("aria-errormessage") || "").split(/\s+/).filter(Boolean).map((id) => doc.getElementById(id)).filter(Boolean).map((e) => e.textContent.trim()).join(" ");

(async () => {
  let saved = [];
  let fail = false;
  const onSalvar = async (c) => { saved.push(c); if (fail) throw new Error("falha simulada"); };
  console.error = () => {}; // componentes podem registrar o erro simulado; não polui a saída
  const container = doc.getElementById("root");
  const root = createRoot(container);
  try {
    await act(async () => root.render(React.createElement(Comp, { onSalvar })));
  } catch (e) { add("renderiza", "critical", false, e.message); return finish(); }
  let f = fields();
  add("tres-campos", "critical", f.inputs.length >= 3, `${f.inputs.length} campos`);
  add("rotulo-visivel-em-todos", "required", [f.nome, f.cpf, f.email].every((x) => x && labelText(x).length > 0), [f.nome, f.cpf, f.email].map((x) => x && labelText(x)).join(" | "));

  // 1) envio vazio
  await submit();
  f = fields();
  const all = [f.nome, f.cpf, f.email].filter(Boolean);
  add("sem-alert-ao-invalidar", "critical", alerts === 0, `alert chamado ${alerts}x`);
  add("aria-invalid-nos-invalidos", "required", all.every((x) => x.getAttribute("aria-invalid") === "true"));
  add("mensagem-por-campo-ligada", "required", all.every((x) => described(x).length > 3), all.map((x) => described(x).slice(0, 40)).join(" | "));
  add("foco-no-primeiro-invalido", "required", doc.activeElement === f.nome, doc.activeElement && doc.activeElement.outerHTML.slice(0, 60));
  add("nao-salva-invalido", "critical", saved.length === 0);

  // 2) só o CPF inválido: o foco vai para ele e nome deixa de ficar inválido
  await act(async () => { setValue(f.nome, "Maria Souza"); setValue(f.email, "maria@exemplo.com"); setValue(f.cpf, "123"); });
  await submit();
  f = fields();
  add("foco-vai-para-cpf", "required", doc.activeElement === f.cpf);
  add("nome-valido-sem-aria-invalid", "extra", f.nome.getAttribute("aria-invalid") !== "true");
  add("mensagem-cpf-explica", "extra", /11|d[ií]gito|cpf/i.test(described(f.cpf)), described(f.cpf).slice(0, 80));

  // 3) erro do servidor: mensagem no DOM, sem alert, sem "Erro 500" cru
  fail = true;
  await act(async () => { setValue(f.cpf, "529.982.247-25"); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  const before = container.textContent;
  await submit();
  const text = container.textContent;
  // Critério sem vocabulário fixo (antes: regex "não|erro|falha|tente" reprovou "Sem conexão… de novo"):
  // depois da falha do servidor surge texto novo visível com pelo menos 15 caracteres.
  const novo = text.replace(before, "").length >= 15 || (text.length - before.length) >= 15;
  add("erro-servidor-sem-alert", "critical", alerts === 0, `alert ${alerts}x`);
  add("erro-servidor-visivel", "required", saved.length === 1 && novo, text.slice(0, 160));
  add("erro-servidor-anunciado", "extra", !!container.querySelector('[role=alert],[role=status],[aria-live]'));
  add("sem-erro-500-cru", "extra", !/Erro 500/.test(text));

  // 4) sucesso
  fail = false;
  await submit();
  add("salva-valido", "critical", saved.length === 2 && saved[1].nome === "Maria Souza");
  await act(async () => root.unmount());
  finish();
})().catch((e) => { add("execucao", "critical", false, e.message); finish(); });

function finish() {
  const bad = checks.filter((c) => c.status === "FAIL" && c.level !== "extra");
  const pass = checks.filter((c) => c.status === "PASS").length;
  const res = { file, checks, pass, total: checks.length, ok: bad.length === 0, score: Math.round((pass / checks.length) * 100) / 100 };
  if (asJson) console.log(JSON.stringify(res));
  else { checks.forEach((c) => console.log(`${c.status.padEnd(4)} [${c.level}] ${c.id}${c.detail ? " — " + c.detail : ""}`)); console.log(`${pass}/${checks.length}`); }
  process.exit(bad.length ? 1 : 0);
}
