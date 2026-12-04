# Uso: python3 verificar.py /caminho/absoluto/gastos.html  (requer: pip install playwright && playwright install chromium)
import sys
from playwright.sync_api import sync_playwright
url = "file://" + sys.argv[1]
res = []
def ok(nome, cond): res.append(("PASSOU" if cond else "FALHOU", nome)); 
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 375, "height": 700})
    dialogs = []
    pg.on("dialog", lambda d: (dialogs.append(d.message), d.dismiss()))
    pg.goto(url); pg.evaluate("localStorage.clear()"); pg.reload()
    ok("Estado vazio com próxima ação", "Cadastre o primeiro" in pg.inner_text("#lista"))
    ok("Rótulos visíveis ligados aos campos", pg.locator("label[for=desc]").count()==1 and pg.locator("label[for=valor]").count()==1)
    # erro de valor
    pg.fill("#desc", "Mercado"); pg.fill("#valor", "abc"); pg.click(".salvar")
    err = pg.locator(".form-err")
    ok("Erro aparece no formulário", err.count()==1 and "45,90" in err.inner_text())
    ok("Erro tem role=alert", err.get_attribute("role")=="alert")
    ok("Campo marcado aria-invalid", pg.get_attribute("#valor","aria-invalid")=="true")
    ok("Foco vai para o campo com erro", pg.evaluate("document.activeElement.id")=="valor")
    pg.wait_for_timeout(2500)
    ok("Erro não some sozinho (2,5 s)", pg.locator(".form-err").count()==1)
    pg.fill("#valor", "1.234,56"); 
    ok("Erro limpa ao digitar", pg.locator(".form-err").count()==0)
    pg.click(".salvar")
    ok("Aceita formato 1.234,56", "1.234,56" in pg.inner_text("#lista"))
    pg.fill("#desc", "Estorno"); pg.fill("#valor", "−20,00"); pg.click(".salvar")
    ok("Aceita sinal de menos tipográfico", "−R$" in pg.inner_text("#lista").replace(" ",""))
    # alvo de toque
    r = pg.evaluate("""() => { const b = document.querySelector('.del'); const r = b.getBoundingClientRect();
        return {w:r.width,h:r.height, borda: document.elementFromPoint(r.left-4, r.top+r.height/2)===b}; }""")
    ok(f"Botão excluir >= 24x24 ({r['w']}x{r['h']}) e área ampliada", r["w"]>=24 and r["h"]>=24 and r["borda"])
    ok("Botão excluir com nome acessível", "Excluir gasto" in (pg.get_attribute(".del","aria-label") or ""))
    # exclusão com desfazer
    pg.click(".del >> nth=0")
    ok("Sem confirm() do navegador", len(dialogs)==0)
    ok("Item some da lista", "Mercado" not in pg.inner_text("#lista"))
    ok("Ainda está no localStorage durante o prazo", "Mercado" in pg.evaluate("localStorage.getItem('gastos')"))
    ok("Toast com role=status", pg.get_attribute("#toast","role")=="status")
    ok("Foco no Desfazer", pg.evaluate("document.activeElement.textContent")=="Desfazer")
    pg.click("#toast button")
    ok("Desfazer restaura o item", "Mercado" in pg.inner_text("#lista"))
    pg.click(".del >> nth=0"); pg.mouse.move(0,0); pg.locator("h1").focus()
    pg.wait_for_timeout(6500)
    ok("Sem desfazer, sai do localStorage", "Mercado" not in pg.evaluate("localStorage.getItem('gastos')"))
    ok("Total com números tabulares", pg.evaluate("getComputedStyle(document.querySelector('footer')).fontVariantNumeric").find("tabular")>=0)
    # contraste
    cont = pg.evaluate("""() => { const lum=h=>{const c=h.match(/\\d+/g).slice(0,3).map(x=>x/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
      const k=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)};
      return {dica:k(getComputedStyle(document.querySelector('.dica')).color,'rgb(255,255,255)'), borda:k(getComputedStyle(document.querySelector('input')).borderTopColor,'rgb(255,255,255)')}; }""")
    ok(f"Contraste da dica >= 4,5 ({cont['dica']:.2f})", cont["dica"]>=4.5)
    ok(f"Contraste da borda do campo >= 3 ({cont['borda']:.2f})", cont["borda"]>=3)
    # foco não encoberto
    pg.evaluate("for(let i=0;i<20;i++){}")
    sp = pg.evaluate("getComputedStyle(document.documentElement).scrollPaddingBottom")
    ok(f"scroll-padding-bottom para a barra fixa ({sp})", sp not in ("auto","0px"))
    b.close()
for s,n in res: print(s, "-", n)
print(f"\n{sum(s=='PASSOU' for s,_ in res)}/{len(res)} passaram")
