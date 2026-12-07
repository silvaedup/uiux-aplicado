#!/usr/bin/env node
// browser_audit.cjs — auditoria da página renderizada (Playwright já instalado; não instala nada).
//
// Uso: node browser_audit.cjs <url|arquivo.html> [--viewports 320,768,1280] [--out pasta] [--tab 40] [--json]
//
// Para cada largura: captura de tela (página inteira), rolagem horizontal (WCAG 1.4.10),
// alvos interativos < 24x24 CSS px sem espaçamento suficiente (2.5.8, aproximação),
// contraste do texto calculado com o fundo opaco efetivo (1.4.3; ignora fundos com imagem/gradiente
// e reporta como "não verificável"), imagens sem alt, CLS e LCP do carregamento.
// Na primeira largura: percorre até --tab elementos com Tab e verifica foco visível (2.4.7, compara
// outline/box-shadow/borda com o estado sem foco) e foco encoberto por elemento fixo (2.4.11).
// Se o projeto já tiver axe-core (require.resolve a partir da pasta atual), roda o axe e inclui o resultado.
//
// Saída: resumo legível ou JSON; arquivos em --out (padrão ./browser-audit). Código: 0 sem falhas,
// 1 com falhas, 2 erro (Playwright ausente, página não abre).
"use strict";
const fs = require("fs");
const path = require("path");
let chromium;
try { ({ chromium } = require("playwright")); } catch { console.error("ERRO: Playwright não encontrado. Rode no projeto que já o tem ou instale com autorização."); process.exit(2); }

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const target = args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && !["--json"].includes(args[i - 1])));
if (!target) { console.error("Uso: node browser_audit.cjs <url|arquivo.html> [--viewports 320,768,1280] [--out pasta] [--tab 40] [--json]"); process.exit(2); }
const url = /^https?:|^file:/.test(target) ? target : "file://" + path.resolve(target);
const viewports = opt("--viewports", "320,768,1280").split(",").map(Number).filter(Boolean);
const outDir = path.resolve(opt("--out", "browser-audit"));
const maxTab = Number(opt("--tab", "40"));
const asJson = args.includes("--json");

function axePath() { try { return require.resolve("axe-core/axe.min.js", { paths: [process.cwd()] }); } catch { return null; } }

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {});
  const report = { url, viewports: [], focus: null, axe: null, failures: 0 };
  try {
    for (const [idx, w] of viewports.entries()) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        window.__cls = 0; window.__lcp = 0;
        try {
          new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
          new PerformanceObserver((l) => { const e = l.getEntries().pop(); if (e) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
        } catch { /* navegador sem suporte */ }
      });
      const resp = await page.goto(url, { waitUntil: "load" }).catch((e) => { throw new Error("não abriu: " + e.message); });
      if (resp && resp.status() >= 400) throw new Error(`HTTP ${resp.status()}`);
      await page.waitForTimeout(500);
      const shot = path.join(outDir, `tela-${w}.png`);
      await page.screenshot({ path: shot, fullPage: true });
      const m = await page.evaluate(() => {
        const parse = (c) => { const v = c.match(/[\d.]+/g); return v ? v.map(Number) : null; };
        const lin = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
        const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
        const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        function bgOf(el) {
          let layers = [];
          for (let n = el; n; n = n.parentElement) {
            const s = getComputedStyle(n);
            if (s.backgroundImage && s.backgroundImage !== "none") return { unknown: true };
            const c = parse(s.backgroundColor);
            if (c && (c.length < 4 || c[3] > 0)) { layers.push(c); if (c.length < 4 || c[3] >= 1) break; }
          }
          let base = [255, 255, 255];
          for (const c of layers.reverse()) { const a = c.length < 4 ? 1 : c[3]; base = base.map((v, i) => c[i] * a + v * (1 - a)); }
          return { color: base };
        }
        const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        // contraste
        const contrast = []; let unknown = 0; const seen = new Set();
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const t = walker.currentNode; const el = t.parentElement;
          if (!el || !t.textContent.trim() || seen.has(el) || !visible(el)) continue;
          seen.add(el);
          const s = getComputedStyle(el); const fg = parse(s.color); if (!fg) continue;
          const bg = bgOf(el); if (bg.unknown) { unknown++; continue; }
          const a = fg.length > 3 ? fg[3] : 1; const eff = fg.slice(0, 3).map((v, i) => v * a + bg.color[i] * (1 - a));
          const size = parseFloat(s.fontSize); const bold = Number(s.fontWeight) >= 700;
          const large = size >= 24 || (bold && size >= 18.66);
          const r = ratio(eff, bg.color); const need = large ? 3 : 4.5;
          if (r < need) contrast.push({ text: t.textContent.trim().slice(0, 40), ratio: Math.round(r * 100) / 100, need, selector: el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "") });
        }
        // alvos
        const inter = [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=link],[tabindex]:not([tabindex="-1"])')].filter(visible);
        const rects = inter.map((e) => e.getBoundingClientRect());
        const small = [];
        inter.forEach((el, i) => {
          const r = rects[i];
          if (r.width >= 24 && r.height >= 24) return;
          const inline = getComputedStyle(el).display === "inline" && el.closest("p,li,td,dd");
          if (inline) return; // exceção "em linha" do 2.5.8
          // área ampliada por pseudo-elemento: testa pontos 12px a partir do centro
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const hits = [[cx - 12, cy], [cx + 11.5, cy], [cx, cy - 12], [cx, cy + 11.5]].every(([x, y]) => { const h = document.elementFromPoint(x, y); return h && (h === el || el.contains(h)); });
          if (hits) return;
          // espaçamento: círculo de 24px no centro não pode cruzar outro alvo
          const clash = rects.some((o, j) => j !== i && Math.hypot(Math.max(o.left - cx, 0, cx - o.right), Math.max(o.top - cy, 0, cy - o.bottom)) < 12);
          small.push({ el: el.tagName.toLowerCase() + (el.getAttribute("aria-label") ? `[${el.getAttribute("aria-label")}]` : ""), w: Math.round(r.width), h: Math.round(r.height), spacingClash: clash });
        });
        return {
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
          scrollWidth: document.documentElement.scrollWidth,
          contrastFails: contrast.slice(0, 30), contrastFailsTotal: contrast.length, contrastUnknown: unknown,
          smallTargets: small.slice(0, 30), smallTargetsFailing: small.filter((s) => s.spacingClash).length,
          imgNoAlt: [...document.images].filter((i) => !i.hasAttribute("alt") && visible(i)).length,
          cls: Math.round(window.__cls * 1000) / 1000, lcpMs: Math.round(window.__lcp),
        };
      });
      const vp = { width: w, screenshot: shot, ...m };
      vp.fail = (m.overflowX ? 1 : 0) + m.contrastFailsTotal + m.smallTargetsFailing + m.imgNoAlt;
      report.failures += vp.fail;
      report.viewports.push(vp);
      if (idx === 0) {
        const steps = [];
        for (let i = 0; i < maxTab; i++) {
          await page.keyboard.press("Tab");
          const s = await page.evaluate(() => {
            const el = document.activeElement; if (!el || el === document.body) return null;
            const st = getComputedStyle(el);
            const focusSig = [st.outlineStyle, st.outlineWidth, st.outlineColor, st.boxShadow, st.borderColor, st.backgroundColor].join("|");
            const r = el.getBoundingClientRect();
            const fixed = [...document.querySelectorAll("body *")].filter((n) => n !== el && !n.contains(el) && ["fixed", "sticky"].includes(getComputedStyle(n).position)).map((n) => n.getBoundingClientRect()).filter((f) => f.height > 0);
            const covered = fixed.some((f) => r.left >= f.left && r.right <= f.right && r.top >= f.top && r.bottom <= f.bottom);
            const name = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || el.id || el.tagName).trim().slice(0, 40);
            el.setAttribute("data-audit-focus", "1");
            return { name, tag: el.tagName.toLowerCase(), focusSig, covered };
          });
          if (!s) continue;
          const blurred = await page.evaluate(() => {
            const el = document.querySelector("[data-audit-focus]"); el.blur();
            const st = getComputedStyle(el); const sig = [st.outlineStyle, st.outlineWidth, st.outlineColor, st.boxShadow, st.borderColor, st.backgroundColor].join("|");
            el.focus({ focusVisible: true }); el.removeAttribute("data-audit-focus"); return sig;
          });
          s.visibleIndicator = s.focusSig !== blurred;
          delete s.focusSig;
          if (steps.length && steps[0].name === s.name && steps[0].tag === s.tag && i > 2) break; // deu a volta
          steps.push(s);
        }
        const bad = steps.filter((s) => !s.visibleIndicator || s.covered);
        report.focus = { tabbed: steps.length, noVisibleIndicator: steps.filter((s) => !s.visibleIndicator).map((s) => `${s.tag} "${s.name}"`), covered: steps.filter((s) => s.covered).map((s) => `${s.tag} "${s.name}"`) };
        report.failures += bad.length;
        const ap = axePath();
        if (ap) {
          await page.addScriptTag({ path: ap });
          const r = await page.evaluate(async () => { const x = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }); return x.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help })); });
          report.axe = r; report.failures += r.length;
        } else report.axe = "axe-core não encontrado no projeto (não instalado por esta ferramenta)";
      }
      await ctx.close();
    }
  } catch (e) {
    console.error("ERRO:", e.message); await browser.close(); process.exit(2);
  }
  await browser.close();
  fs.writeFileSync(path.join(outDir, "relatorio.json"), JSON.stringify(report, null, 2));
  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    for (const v of report.viewports) {
      console.log(`[${v.width}px] rolagem horizontal: ${v.overflowX ? "SIM (falha 1.4.10)" : "não"} · contraste abaixo do mínimo: ${v.contrastFailsTotal}` +
        ` (não verificável: ${v.contrastUnknown}) · alvos pequenos com conflito: ${v.smallTargetsFailing}/${v.smallTargets.length} · img sem alt: ${v.imgNoAlt} · CLS ${v.cls} · LCP ${v.lcpMs} ms`);
      v.contrastFails.slice(0, 5).forEach((c) => console.log(`   contraste ${c.ratio}:1 < ${c.need} — "${c.text}" (${c.selector})`));
      v.smallTargets.filter((s) => s.spacingClash).slice(0, 5).forEach((s) => console.log(`   alvo ${s.w}x${s.h} ${s.el}`));
    }
    if (report.focus) console.log(`[foco] ${report.focus.tabbed} paradas · sem indicador visível: ${report.focus.noVisibleIndicator.length} · encobertos: ${report.focus.covered.length}`);
    report.focus && report.focus.noVisibleIndicator.slice(0, 5).forEach((s) => console.log("   sem foco visível: " + s));
    console.log(`[axe] ${typeof report.axe === "string" ? report.axe : report.axe.length + " regra(s) violada(s)"}`);
    console.log(`\nFalhas: ${report.failures}. Capturas e relatório em ${outDir}. Verificação manual continua necessária (leitor de tela, sentido do conteúdo).`);
  }
  process.exit(report.failures ? 1 : 0);
})();
