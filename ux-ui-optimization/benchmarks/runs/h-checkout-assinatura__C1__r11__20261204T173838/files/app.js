/* Checkout de assinatura — interface. Regras puras em checkout-core.js. */
(function () {
  "use strict";
  const C = window.CheckoutCore;
  const $ = (id) => document.getElementById(id);

  /* ------------------------------------------------------------------
   * API SIMULADA — substituir pela integração real.
   * Em produção, número/validade/CVV NÃO passam pelo nosso servidor:
   * use os campos hospedados ou o SDK de tokenização do gateway
   * (Stripe, Pagar.me, Mercado Pago, Adyen…) e envie só o token.
   * Para testar estados: cartão terminado em 0002 é recusado;
   * ?simular=rede na URL faz todas as chamadas falharem por rede.
   * ------------------------------------------------------------------ */
  const simularRede = new URLSearchParams(location.search).get("simular") === "rede";
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  class ErroRede extends Error {}
  class ErroRecusa extends Error {}

  const CUPONS_DEMO = {
    BEMVINDO10: { tipo: "percentual", pontosBase: 1000, rotulo: "10% de desconto" },
    ANUAL30: { tipo: "percentual", pontosBase: 3000, planos: ["anual"], rotulo: "30% de desconto no plano anual" },
    EXPIRADO: { expirouEm: "30/11/2026" },
  };

  const api = {
    async validarCupom(codigo) {
      await esperar(600);
      if (simularRede) throw new ErroRede();
      const c = CUPONS_DEMO[codigo];
      if (!c) return { ok: false, code: "not_found" };
      if (c.expirouEm) return { ok: false, code: "expired", expirouEm: c.expirouEm };
      return { ok: true, cupom: { codigo, ...c } };
    },
    async tokenizarCartao(cartao) {
      await esperar(500);
      if (simularRede) throw new ErroRede();
      return { token: "tok_" + crypto.randomUUID().slice(0, 12), final: cartao.digitos.slice(-4), bandeira: cartao.bandeira, recusar: cartao.digitos.endsWith("0002") };
    },
    async criarAssinatura(pedido, chaveIdempotencia) {
      // Servidor: recalcula preço e desconto, ignora valores do cliente,
      // e devolve a mesma resposta para a mesma Idempotency-Key.
      await esperar(900);
      if (simularRede) throw new ErroRede();
      if (pedido.cartao.recusar) throw new ErroRecusa();
      return { id: "ass_" + chaveIdempotencia.replace(/-/g, "").slice(0, 16) };
    },
  };

  /* ------------------------------------------------------------------ */
  const form = $("form-checkout");
  const agora = new Date();
  const hoje = new Date(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()));

  const estado = {
    plano: "mensal",
    cupom: null,           // cupom validado pelo servidor
    verificandoCupom: 0,   // id da verificação em curso (descarta respostas antigas)
    enviando: false,
    chaveIdempotencia: null,
  };

  /* ---------- Preços fixos dos cartões de plano (vêm do core) ---------- */
  document.querySelector('[data-preco="mensal"]').textContent = C.formatarBRL(C.PLANOS.mensal.precoCents);
  document.querySelector('[data-preco="anual"]').textContent = C.formatarBRL(C.PLANOS.anual.precoCents);
  document.querySelector("[data-economia]").textContent = "Economize " + C.formatarBRL(C.economiaAnual());
  document.querySelector("[data-equivalente]").textContent =
    "Equivale a " + C.formatarBRL(Math.round(C.PLANOS.anual.precoCents / 12)) + " por mês, pago de uma vez.";

  /* ---------- Resumo ---------- */
  function renderResumo({ anunciar = false } = {}) {
    const plano = C.PLANOS[estado.plano];
    const conta = C.calcularTotal(estado.plano, estado.cupom);
    const proxima = C.somarMeses(hoje, plano.meses);

    $("r-plano").textContent = plano.nome;
    $("r-subtotal").textContent = C.formatarBRL(conta.subtotal);
    $("r-total").textContent = C.formatarBRL(conta.total);

    const linhaDesc = $("r-linha-desconto");
    linhaDesc.hidden = !(estado.cupom && conta.cupomAplicavel);
    if (!linhaDesc.hidden) {
      $("r-cupom").textContent = estado.cupom.codigo;
      $("r-desconto").textContent = C.formatarBRL(-conta.desconto);
    }

    const ren = $("r-renovacao");
    ren.replaceChildren();
    const forte = (t) => Object.assign(document.createElement("strong"), { textContent: t });
    ren.append(
      conta.desconto > 0 ? "O desconto vale para esta primeira cobrança. Depois, " : "Depois, ",
      forte(`${C.formatarBRL(conta.subtotal)} por ${plano.periodo}`),
      ", cobrado automaticamente a partir de ",
      forte(C.formatarData(proxima)),
      ". Cancele quando quiser em Ajustes › Assinatura; o acesso continua até o fim do período pago."
    );

    $("btn-assinar").querySelector(".btn-rotulo").textContent = "Assinar e pagar " + C.formatarBRL(conta.total);

    // Cupom aplicado mas não vale para este plano
    if (estado.cupom) {
      const box = $("cupom-aplicado");
      box.classList.toggle("inativo", !conta.cupomAplicavel);
      $("cupom-chip").textContent = estado.cupom.codigo;
      $("cupom-descricao").textContent = conta.cupomAplicavel
        ? `${estado.cupom.rotulo} na primeira cobrança (${C.formatarBRL(-conta.desconto)}).`
        : `Vale só para o plano ${estado.cupom.planos.map((p) => C.PLANOS[p].nome.toLowerCase()).join(" ou ")}. Troque de plano para usar.`;
    }

    if (anunciar) anunciarTotal(conta.total);
    return conta;
  }

  let anuncioTimer;
  function anunciar(texto) {
    const el = $("anuncio-total");
    clearTimeout(anuncioTimer);
    el.textContent = "";
    // pequeno atraso garante que leitores de tela percebam a troca
    anuncioTimer = setTimeout(() => { el.textContent = texto; }, 50);
  }
  const anunciarTotal = (cents) => anunciar("Total hoje: " + C.formatarBRL(cents) + ".");

  form.addEventListener("change", (e) => {
    if (e.target.name === "plano") {
      estado.plano = e.target.value;
      const conta = renderResumo();
      let msg = `Plano ${C.PLANOS[estado.plano].nome}. Total hoje: ${C.formatarBRL(conta.total)}.`;
      if (estado.cupom && !conta.cupomAplicavel) msg += ` O cupom ${estado.cupom.codigo} não vale para este plano.`;
      anunciar(msg);
    }
  });

  /* ---------- Erros por campo ---------- */
  function mostrarErroCampo(el, mensagem) {
    limparErroCampo(el);
    const p = document.createElement("p");
    p.className = "form-err";
    p.id = el.id + "-erro";
    p.textContent = mensagem;
    const ancora = el.closest(".com-adorno, .cupom-linha") || el;
    ancora.after(p);
    el.setAttribute("aria-invalid", "true");
    el.setAttribute("aria-errormessage", p.id);
    const desc = (el.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
    if (!desc.includes(p.id)) el.setAttribute("aria-describedby", [p.id, ...desc].join(" "));
  }
  function limparErroCampo(el) {
    const p = document.getElementById(el.id + "-erro");
    if (p) p.remove();
    el.removeAttribute("aria-invalid");
    el.removeAttribute("aria-errormessage");
    const desc = (el.getAttribute("aria-describedby") || "").split(" ").filter((d) => d && d !== el.id + "-erro");
    if (desc.length) el.setAttribute("aria-describedby", desc.join(" "));
    else el.removeAttribute("aria-describedby");
  }

  const validadores = {
    numero: (v) => C.validarNumeroCartao(v),
    nome: (v) => C.validarNome(v),
    validade: (v) => C.validarValidade(v, hoje),
    cvv: (v) => C.validarCVV(v, C.detectarBandeira(form.elements.numero.value)),
    cpf: (v) => C.validarCPF(v),
  };
  const formatadores = {
    numero: (v, r) => C.formatarNumeroCartao(r.digitos),
    validade: (v, r) => r.texto,
    cpf: (v) => C.formatarCPF(v),
    nome: (v, r) => r.nome.toUpperCase(),
  };

  function validarCampo(nome) {
    const el = form.elements[nome];
    const r = validadores[nome](el.value);
    if (r.ok) {
      limparErroCampo(el);
      if (formatadores[nome]) el.value = formatadores[nome](el.value, r);
    } else {
      mostrarErroCampo(el, r.message);
    }
    return r;
  }

  for (const nome of Object.keys(validadores)) {
    const el = form.elements[nome];
    // Formato: no blur, e só se a pessoa digitou algo (não acusa campo vazio antes do envio).
    el.addEventListener("blur", () => {
      if (estado.enviando) return;
      if (el.value.trim() || el.hasAttribute("aria-invalid")) validarCampo(nome);
    });
    // Ao digitar: só para limpar um erro já mostrado, quando o valor fica válido.
    el.addEventListener("input", () => {
      if (el.hasAttribute("aria-invalid") && validadores[nome](el.value).ok) limparErroCampo(el);
    });
  }

  /* Bandeira detectada enquanto digita (texto visível, sem interromper o leitor de tela). */
  form.elements.numero.addEventListener("input", (e) => {
    const b = C.detectarBandeira(e.target.value);
    const nome = b ? C.BANDEIRAS[b].nome : "";
    $("bandeira").textContent = nome;
    $("bandeira-texto").textContent = nome ? "Bandeira: " + nome + "." : "";
    $("cvv-dica").textContent = b === "amex" ? "4 dígitos na frente do cartão." : b ? "3 dígitos no verso do cartão." : "3 dígitos no verso (Amex: 4 na frente).";
  });

  /* ---------- Cupom ---------- */
  const inCupom = form.elements.cupom;
  const btnAplicar = $("aplicar-cupom");
  const statusCupom = $("cupom-status");

  function setStatusCupom(texto, tipo = "") {
    statusCupom.textContent = texto;
    statusCupom.className = "cupom-status" + (tipo ? " " + tipo : "");
  }

  $("abrir-cupom").addEventListener("click", (e) => {
    const aberto = e.currentTarget.getAttribute("aria-expanded") === "true";
    e.currentTarget.setAttribute("aria-expanded", String(!aberto));
    $("cupom-painel").hidden = aberto;
    if (!aberto) inCupom.focus();
  });

  inCupom.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); aplicarCupom(); }
  });
  inCupom.addEventListener("input", () => {
    if (inCupom.hasAttribute("aria-invalid")) { limparErroCampo(inCupom); inCupom.setAttribute("aria-describedby", "cupom-status"); }
    if (statusCupom.classList.contains("erro")) setStatusCupom("");
  });
  btnAplicar.addEventListener("click", aplicarCupom);

  async function aplicarCupom() {
    if (btnAplicar.getAttribute("aria-disabled") === "true" || estado.enviando) return;
    limparErroCampo(inCupom);
    inCupom.setAttribute("aria-describedby", "cupom-status");
    const codigo = C.normalizarCupom(inCupom.value);
    if (!codigo) {
      inCupom.setAttribute("aria-invalid", "true");
      setStatusCupom("Digite o código do cupom.", "erro");
      inCupom.focus();
      return;
    }
    inCupom.value = codigo;
    const id = ++estado.verificandoCupom;
    btnAplicar.setAttribute("aria-disabled", "true");
    btnAplicar.textContent = "Verificando…";
    setStatusCupom("Verificando cupom…", "aviso");
    try {
      const r = await api.validarCupom(codigo);
      if (id !== estado.verificandoCupom) return; // resposta antiga
      if (!r.ok) {
        inCupom.setAttribute("aria-invalid", "true");
        setStatusCupom(
          r.code === "expired"
            ? `O cupom ${codigo} expirou em ${r.expirouEm}.`
            : `Não encontramos o cupom ${codigo}. Confira as letras e os números.`,
          "erro"
        );
        inCupom.focus();
        return;
      }
      estado.cupom = r.cupom;
      setStatusCupom("");
      $("cupom-painel").hidden = true;
      $("abrir-cupom").hidden = true;
      $("cupom-aplicado").hidden = false;
      const conta = renderResumo();
      $("remover-cupom").focus();
      anunciar(conta.cupomAplicavel
        ? `Cupom ${codigo} aplicado. Total hoje: ${C.formatarBRL(conta.total)}.`
        : `Cupom ${codigo} reconhecido, mas vale só para o plano anual. Total hoje: ${C.formatarBRL(conta.total)}.`);
    } catch {
      if (id !== estado.verificandoCupom) return;
      setStatusCupom("Não conseguimos verificar o cupom agora. Confira a internet e tente de novo.", "erro");
    } finally {
      if (id === estado.verificandoCupom) {
        btnAplicar.removeAttribute("aria-disabled");
        btnAplicar.textContent = "Aplicar";
      }
    }
  }

  $("remover-cupom").addEventListener("click", () => {
    if (estado.enviando) return;
    const codigo = estado.cupom.codigo;
    estado.cupom = null;
    inCupom.value = "";
    $("cupom-aplicado").hidden = true;
    const abrir = $("abrir-cupom");
    abrir.hidden = false;
    abrir.setAttribute("aria-expanded", "false");
    $("cupom-painel").hidden = true;
    const conta = renderResumo();
    abrir.focus();
    anunciar(`Cupom ${codigo} removido. Total hoje: ${C.formatarBRL(conta.total)}.`);
  });

  /* ---------- Envio ---------- */
  const btnAssinar = $("btn-assinar");
  const resumoErros = $("resumo-erros");
  const erroPagamento = $("erro-pagamento");
  const rotulos = { numero: "Número do cartão", nome: "Nome impresso no cartão", validade: "Validade", cvv: "Código de segurança", cpf: "CPF do titular", cupom: "Cupom de desconto" };

  // Qualquer mudança nos dados invalida a chave de idempotência (é outro pedido).
  form.addEventListener("input", () => { if (!estado.enviando) estado.chaveIdempotencia = null; });
  form.addEventListener("change", () => { if (!estado.enviando) estado.chaveIdempotencia = null; });

  function setEnviando(sim) {
    estado.enviando = sim;
    form.querySelectorAll("fieldset").forEach((f) => { f.disabled = sim; });
    [inCupom, btnAplicar, $("abrir-cupom"), $("remover-cupom")].forEach((el) => {
      if (sim) el.setAttribute("aria-disabled", "true"); else el.removeAttribute("aria-disabled");
    });
    inCupom.readOnly = sim;
    btnAssinar.setAttribute("aria-disabled", String(sim));
    form.setAttribute("aria-busy", String(sim));
    const rot = btnAssinar.querySelector(".btn-rotulo");
    btnAssinar.querySelector(".spinner")?.remove();
    if (sim) {
      btnAssinar.prepend(Object.assign(document.createElement("span"), { className: "spinner" }));
      rot.textContent = "Processando pagamento…";
    } else {
      renderResumo();
    }
  }

  function mostrarErroPagamento(titulo, texto) {
    erroPagamento.replaceChildren(
      Object.assign(document.createElement("strong"), { textContent: titulo }),
      document.createTextNode(texto)
    );
    erroPagamento.hidden = false;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (estado.enviando) return; // duplo clique / Enter repetido

    erroPagamento.hidden = true;
    resumoErros.hidden = true;

    const erros = [];
    const resultados = {};
    for (const nome of Object.keys(validadores)) {
      const r = validarCampo(nome);
      resultados[nome] = r;
      if (!r.ok) erros.push({ campo: nome, mensagem: r.message });
    }
    // Código digitado e não aplicado: não seguir cobrando o preço cheio sem avisar.
    if (!estado.cupom && C.normalizarCupom(inCupom.value)) {
      const msg = "Toque em Aplicar para usar o cupom, ou apague o código.";
      inCupom.removeAttribute("aria-invalid");
      setStatusCupom("");
      mostrarErroCampo(inCupom, msg);
      erros.push({ campo: "cupom", mensagem: msg });
    }

    if (erros.length === 1) {
      form.elements[erros[0].campo].focus();
      return;
    }
    if (erros.length > 1) {
      const ul = resumoErros.querySelector("ul");
      ul.replaceChildren(...erros.map(({ campo, mensagem }) => {
        const li = document.createElement("li");
        const a = Object.assign(document.createElement("a"), { href: "#" + campo, textContent: `${rotulos[campo]}: ${mensagem}` });
        a.addEventListener("click", (ev) => { ev.preventDefault(); form.elements[campo].focus(); });
        li.append(a);
        return li;
      }));
      resumoErros.hidden = false;
      resumoErros.focus();
      resumoErros.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }

    estado.chaveIdempotencia ??= crypto.randomUUID();
    const chave = estado.chaveIdempotencia;
    const conta = C.calcularTotal(estado.plano, estado.cupom);
    setEnviando(true);
    try {
      const cartao = await api.tokenizarCartao({
        digitos: resultados.numero.digitos,
        bandeira: resultados.numero.bandeira,
        validade: resultados.validade,
        cvv: form.elements.cvv.value.trim(),
        nome: resultados.nome.nome,
      });
      const assinatura = await api.criarAssinatura({
        plano: estado.plano,
        cupom: estado.cupom && conta.cupomAplicavel ? estado.cupom.codigo : null,
        cpf: resultados.cpf.digitos,
        cartao,
        totalEsperadoCents: conta.total, // servidor compara e recusa se o preço mudou
      }, chave);
      mostrarConfirmacao(assinatura, cartao, conta);
    } catch (err) {
      setEnviando(false);
      if (err instanceof ErroRecusa) {
        estado.chaveIdempotencia = null;
        mostrarErroPagamento("Pagamento recusado pelo banco.", " Nada foi cobrado. Confira os dados do cartão ou use outro cartão.");
      } else {
        // Mantém a chave: tentar de novo não gera cobrança duplicada.
        mostrarErroPagamento("Não conseguimos concluir o pagamento.", " Sem conexão com o servidor. Confira a internet e toque em Assinar de novo; você não será cobrado duas vezes.");
      }
      btnAssinar.focus();
    }
  });

  function mostrarConfirmacao(assinatura, cartao, conta) {
    // Dados do cartão saem da memória da página
    for (const n of ["numero", "validade", "cvv", "nome", "cpf"]) form.elements[n].value = "";
    const plano = C.PLANOS[estado.plano];
    $("c-plano").textContent = `${plano.nome} · ${C.formatarBRL(conta.subtotal)} por ${plano.periodo}`;
    $("c-valor").textContent = C.formatarBRL(conta.total) + (conta.desconto ? ` (cupom ${estado.cupom.codigo})` : "");
    $("c-cartao").textContent = `${C.BANDEIRAS[cartao.bandeira].nome} final ${cartao.final}`;
    $("c-proxima").textContent = `${C.formatarData(C.somarMeses(hoje, plano.meses))} · ${C.formatarBRL(conta.subtotal)}`;
    $("c-id").textContent = assinatura.id;
    $("checkout").hidden = true;
    $("confirmacao").hidden = false;
    document.title = "Assinatura ativa · Centavo";
    window.scrollTo(0, 0);
    $("conf-titulo").focus();
  }

  renderResumo();
})();
