// Teste do scripts/browser_audit.cjs: página com defeitos plantados e página limpa.
// Requer Playwright resolvível; caso contrário o teste é pulado (não falha em silêncio: aparece como skip).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, "..", "scripts", "browser_audit.cjs");
let hasPw = true;
try { createRequire(import.meta.url).resolve("playwright"); } catch { hasPw = false; }

const skipBrowser = process.env.SKILL_SKIP_BROWSER_REASON || (!hasPw && "playwright ausente");

function audit(file) {
  const out = mkdtempSync(join(tmpdir(), "ba-"));
  const r = spawnSync("node", [script, file, "--viewports", "320", "--out", out, "--json"], { encoding: "utf8", timeout: 90000 });
  assert.notEqual(r.status, 2, `auditoria indisponível: ${r.stderr || r.error || r.stdout}`);
  return { code: r.status, rep: JSON.parse(readFileSync(join(out, "relatorio.json"), "utf8")) };
}

test("detecta cada defeito plantado", { skip: skipBrowser }, () => {
  const { code, rep } = audit(join(here, "fixtures", "defeitos.html"));
  const v = rep.viewports[0];
  assert.equal(code, 1);
  assert.equal(v.overflowX, true);
  assert.equal(v.contrastFailsTotal, 1);
  assert.equal(v.smallTargetsFailing, 2);
  assert.equal(v.imgNoAlt, 1);
  assert.equal(rep.focus.noVisibleIndicator.length, 2);
  assert.equal(rep.focus.covered.length, 1);
});

test("página de referência não gera falso positivo", { skip: skipBrowser }, () => {
  const { code, rep } = audit(join(here, "..", "evals", "functional", "melhora-ux-geral", "referencia", "gastos.html"));
  assert.equal(code, 0, JSON.stringify(rep, null, 1));
});

test("erro de uso sai com 2", () => {
  assert.equal(spawnSync("node", [script], { encoding: "utf8" }).status, 2);
});
