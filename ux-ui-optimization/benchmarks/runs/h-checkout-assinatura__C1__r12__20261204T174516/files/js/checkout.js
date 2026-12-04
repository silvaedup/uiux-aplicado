/* Interface do checkout. Regras em regras.js; servidor (simulado) em api-simulada.js. */
(function () {
  "use strict";

  const R = window.Regras;
  const api = window.ApiSimulada;

  const form = document.getElementById("checkout");
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

  const estado = {
    planoId: form.elements.plano.value,
    cupom: null, // cupom validado pelo servidor
    revalidando: null, // Promise enquanto o cupom é conferido após troca de plano
    pedidoCupom: 0, // descarta respostas fora de ordem
    processando: false,
    tentativa: null, // { assinatura, chave } — reaproveita a chave só se nada mudou
    primeiroRender: true,
  };

  function novaChave() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  // ---------- Preços e resumo ----------

  function preencherPrecosDosPlanos() {
    for (const plano of Object.values(R.PLANOS)) {
      $$(`[data-preco="${plano.id}"]`).forEach((el) => (el.textContent = R.formatarBRL(plano.precoCentavos)));
    }
    $('[data-equivalente="anual"]').textContent = R.formatarBRL(R.equivalenteMensal(R.PLANOS.anual));
    const eco = R.economiaAnual();
    $("[data-economia]").textContent = R.formatarBRL(eco.centavos);
    $("[data-economia-pct]").textContent = `economize ${eco.percentual}%`;
  }

  function calcular() {
    const plano = R.PLANOS[estado.planoId];
    const { descontoCentavos, totalCentavos } = R.aplicarDesconto(plano.precoCentavos, estado.cupom);
    const proxima = R.adicionarMeses(new Date(), plano.meses);
    return { plano, descontoCentavos, totalCentavos, proxima };
  }

  function renderizarResumo() {
    const { plano, descontoCentavos, totalCentavos, proxima } = calcular();
    const total = R.formatarBRL(totalCentavos);
    const preco = R.formatarBRL(plano.precoCentavos);
    const set = (chave, texto) => ($(`[data-resumo="${chave}"]`).textContent = texto);

    set("plano", plano.nome.toLowerCase());
    set("preco", preco);
    const linhaDesconto = $('[data-resumo="linha-desconto"]');
    linhaDesconto.hidden = !estado.cupom || descontoCentavos === 0;
    if (estado.cupom) {
      set("cupom", estado.cupom.codigo);
      set("desconto", R.formatarBRL(-descontoCentavos));
    }
    set("total", total);
    set("depois", `Próxima cobrança: ${preco} em ${R.formatarData(proxima)}. Depois, a cada ${plano.periodo}.`);
    set("botao", `Assinar e pagar ${total}`);
    set(
      "autorizacao",
      `Ao assinar, você autoriza a cobrança de ${total} hoje e a renovação automática por ${preco} a cada ${plano.periodo} até cancelar.`
    );

    if (!estado.primeiroRender) $("#anuncio-total").textContent = `Total hoje: ${total}`;
    estado.primeiroRender = false;
  }

  // ---------- Erros por campo ----------

  function mostrarErro(campo, mensagem) {
    const input = form.elements[campo];
    const p = document.getElementById(`${campo}-erro`);
    p.textContent = mensagem;
    p.hidden = false;
    input.setAttribute("aria-invalid", "true");
  }

  function limparErro(campo) {
    const p = document.getElementById(`${campo}-erro`);
    p.textContent = "";
    p.hidden = true;
    form.elements[campo].removeAttribute("aria-invalid");
  }

  const temErro = (campo) => form.elements[campo].getAttribute("aria-invalid") === "true";

  function bandeiraAtual() {
    return R.detectarBandeira(R.somenteDigitos(form.elements.numero.value));
  }

  const VALIDADORES = {
    numero: (v) => R.validarNumeroCartao(v),
    nome: (v) => R.validarNomeTitular(v),
    validade: (v) => R.validarValidade(v),
    cvv: (v) => R.validarCVV(v, bandeiraAtual()),
    cpf: (v) => R.validarCPF(v),
  };

  const FORMATADORES = {
    numero: (r) => R.formatarNumeroCartao(r.digitos),
    validade: (r) => r.formatado,
    cpf: (r) => r.formatado,
  };

  function validarCampo(campo, { formatar = false } = {}) {
    const input = form.elements[campo];
    const r = VALIDADORES[campo](input.value);
    if (r.ok) {
      limparErro(campo);
      if (formatar && FORMATADORES[campo]) input.value = FORMATADORES[campo](r);
    } else {
      mostrarErro(campo, r.mensagem);
    }
    return r;
  }

  function atualizarBandeira() {
    const bandeira = bandeiraAtual();
    $("#numero-bandeira").textContent = bandeira ? R.BANDEIRAS[bandeira].nome : "";
    const amex = bandeira === "amex";
    $("#cvv-dica").textContent = amex ? "4 dígitos na frente do cartão" : "3 dígitos no verso";
    form.elements.cvv.maxLength = amex ? 4 : bandeira ? 3 : 4;
  }

  for (const campo of Object.keys(VALIDADORES)) {
    const input = form.elements[campo];
    // Formato é conferido ao sair do campo; campo vazio não acusa erro antes do envio.
    input.addEventListener("blur", () => {
      if (input.value.trim() || temErro(campo)) validarCampo(campo, { formatar: true });
    });
    // Ao digitar, só some com um erro já mostrado (não acusa erro novo no meio da digitação).
    input.addEventListener("input", () => {
      if (temErro(campo) && VALIDADORES[campo](input.value).ok) limparErro(campo);
    });
  }

  form.elements.numero.addEventListener("input", () => {
    atualizarBandeira();
    if (temErro("cvv") && form.elements.cvv.value) validarCampo("cvv");
  });

  // ---------- Plano ----------

  form.addEventListener("change", (e) => {
    if (e.target.name !== "plano") return;
    estado.planoId = e.target.value;
    renderizarResumo();
    if (estado.cupom) estado.revalidando = revalidarCupom();
  });

  // ---------- Cupom ----------

  const cupomInput = form.elements.cupom;
  const cupomBotao = $("#cupom-aplicar");
  const cupomMsg = $("#cupom-msg");

  function mensagemCupom(texto, tipo = "") {
    cupomMsg.textContent = texto;
    cupomMsg.dataset.tipo = tipo;
  }

  function mostrarCupomAplicado(cupom) {
    $("#cupom-aplicado-codigo").textContent = cupom ? cupom.codigo : "";
    $("#cupom-aplicado-descricao").textContent = cupom ? cupom.descricao : "";
    $("#cupom-entrada").hidden = !!cupom;
    $("#cupom-aplicado").hidden = !cupom;
  }

  function descreverErroCupom(erro) {
    if (erro instanceof api.ErroNegocio) return erro.message;
    return "Não conseguimos conferir o cupom agora. Confira a internet e tente de novo.";
  }

  async function aplicarCupom() {
    if (cupomBotao.getAttribute("aria-disabled") === "true") return;
    const codigo = R.normalizarCupom(cupomInput.value);
    if (!codigo) {
      cupomInput.setAttribute("aria-invalid", "true");
      mensagemCupom("Digite o código do cupom.", "erro");
      cupomInput.focus();
      return;
    }
    cupomInput.value = codigo;
    cupomInput.removeAttribute("aria-invalid");
    cupomBotao.setAttribute("aria-disabled", "true");
    cupomBotao.textContent = "Aplicando…";
    mensagemCupom("Conferindo o cupom…");
    const pedido = ++estado.pedidoCupom;
    try {
      const cupom = await api.validarCupom(codigo, estado.planoId);
      if (pedido !== estado.pedidoCupom) return;
      estado.cupom = cupom;
      mostrarCupomAplicado(cupom);
      renderizarResumo();
      const { descontoCentavos, totalCentavos } = calcular();
      mensagemCupom(`Desconto de ${R.formatarBRL(descontoCentavos)} aplicado. Total hoje: ${R.formatarBRL(totalCentavos)}.`, "sucesso");
      $("#cupom-remover").focus();
    } catch (erro) {
      if (pedido !== estado.pedidoCupom) return;
      cupomInput.setAttribute("aria-invalid", "true");
      mensagemCupom(descreverErroCupom(erro), "erro");
      cupomInput.focus();
    } finally {
      cupomBotao.removeAttribute("aria-disabled");
      cupomBotao.textContent = "Aplicar";
    }
  }

  async function revalidarCupom() {
    const cupom = estado.cupom;
    const pedido = ++estado.pedidoCupom;
    try {
      const atualizado = await api.validarCupom(cupom.codigo, estado.planoId);
      if (pedido !== estado.pedidoCupom) return;
      estado.cupom = atualizado;
    } catch (erro) {
      if (pedido !== estado.pedidoCupom) return;
      estado.cupom = null;
      mostrarCupomAplicado(null);
      cupomInput.value = cupom.codigo; // fica pronto para reaplicar se a pessoa voltar ao plano
      $("#cupom-detalhes").open = true;
      const motivo = erro instanceof api.ErroNegocio ? erro.message : "Não conseguimos conferir o cupom para este plano. Toque em Aplicar para tentar de novo.";
      mensagemCupom(`Cupom removido. ${motivo}`, "erro");
    } finally {
      if (pedido === estado.pedidoCupom) estado.revalidando = null;
      renderizarResumo();
    }
  }

  cupomBotao.addEventListener("click", aplicarCupom);
  cupomInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault(); // Enter no cupom aplica o cupom, não envia o pagamento
      aplicarCupom();
    }
  });
  cupomInput.addEventListener("input", () => {
    if (cupomInput.hasAttribute("aria-invalid")) {
      cupomInput.removeAttribute("aria-invalid");
      mensagemCupom("");
    }
  });
  $("#cupom-remover").addEventListener("click", () => {
    estado.pedidoCupom++;
    estado.cupom = null;
    estado.revalidando = null;
    cupomInput.value = "";
    mostrarCupomAplicado(null);
    renderizarResumo();
    mensagemCupom("Cupom removido.");
    cupomInput.focus();
  });

  // ---------- Envio ----------

  const botaoPagar = $("#pagar");
  const rotuloPagar = $('[data-resumo="botao"]');
  const alerta = $("#pagamento-erro");

  function mostrarAlerta(texto) {
    alerta.textContent = texto;
    alerta.hidden = false;
    alerta.focus();
  }

  function definirProcessando(sim) {
    estado.processando = sim;
    form.setAttribute("aria-busy", String(sim));
    if (sim) {
      botaoPagar.setAttribute("aria-disabled", "true");
      rotuloPagar.textContent = "Processando pagamento…";
    } else {
      botaoPagar.removeAttribute("aria-disabled");
      renderizarResumo();
    }
  }

  function chaveDaTentativa(assinatura) {
    if (!estado.tentativa || estado.tentativa.assinatura !== assinatura) {
      estado.tentativa = { assinatura, chave: novaChave() };
    }
    return estado.tentativa.chave;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (estado.processando) return;
    alerta.hidden = true;

    const resultados = {};
    const invalidos = [];
    for (const campo of Object.keys(VALIDADORES)) {
      resultados[campo] = validarCampo(campo, { formatar: true });
      if (!resultados[campo].ok) invalidos.push(campo);
    }
    if (invalidos.length) {
      $("#anuncio-total").textContent = invalidos.length === 1 ? "1 campo precisa de correção." : `${invalidos.length} campos precisam de correção.`;
      form.elements[invalidos[0]].focus();
      return;
    }

    // Código digitado e não aplicado: a pessoa espera o desconto; não cobre sem ele.
    if (!estado.cupom && R.normalizarCupom(cupomInput.value) && !$("#cupom-entrada").hidden) {
      $("#cupom-detalhes").open = true;
      cupomInput.setAttribute("aria-invalid", "true");
      mensagemCupom("Toque em Aplicar para usar este cupom ou apague o código para seguir sem desconto.", "erro");
      cupomInput.focus();
      return;
    }

    if (!navigator.onLine) {
      mostrarAlerta("Você está sem internet. Nada foi cobrado. Conecte-se e toque em “Assinar e pagar” de novo.");
      return;
    }

    definirProcessando(true);
    try {
      if (estado.revalidando) {
        const cupomAntes = estado.cupom;
        await estado.revalidando;
        if (cupomAntes && !estado.cupom) {
          definirProcessando(false);
          mostrarAlerta("O cupom não vale para este plano e foi removido. Nada foi cobrado. Confira o novo total e toque em “Assinar e pagar” de novo.");
          return;
        }
      }
      // Fotografa o pedido: mudanças feitas durante o processamento não alteram esta cobrança.
      const cupom = estado.cupom;
      const { plano, totalCentavos, proxima } = calcular();
      const cartao = resultados.numero;
      const assinatura = [plano.id, cupom?.codigo, cartao.digitos, resultados.validade.formatado].join("|");
      const chave = chaveDaTentativa(assinatura);

      const token = await api.tokenizarCartao({
        numero: cartao.digitos,
        bandeira: cartao.bandeira,
        nome: resultados.nome.nome,
        mes: resultados.validade.mes,
        ano: resultados.validade.ano,
        cvv: form.elements.cvv.value.trim(),
        cpf: resultados.cpf.digitos,
      });
      const assinaturaCriada = await api.pagar({ planoId: plano.id, cupom, cartao: token }, chave);

      estado.tentativa = null;
      mostrarSucesso(assinaturaCriada, plano, totalCentavos, proxima);
    } catch (erro) {
      definirProcessando(false);
      if (erro instanceof api.ErroNegocio && erro.codigo === "recusado") {
        estado.tentativa = null;
        mostrarAlerta("O banco recusou o pagamento e nada foi cobrado. Confira os dados, tente outro cartão ou fale com o seu banco.");
      } else {
        // Sem resposta: pode ter passado ou não. A mesma chave de idempotência evita cobrança dupla.
        mostrarAlerta("Não tivemos resposta do servidor de pagamento. Confira a internet e toque em “Assinar e pagar” de novo. Se o pagamento já tiver passado, você não será cobrado duas vezes.");
      }
    }
  });

  function mostrarSucesso(assinatura, plano, totalCentavos, proxima) {
    // Limpa dados sensíveis do formulário antes de escondê-lo.
    ["numero", "cvv", "validade", "nome", "cpf"].forEach((c) => (form.elements[c].value = ""));
    form.hidden = true;
    $(".cabecalho").hidden = true;
    const set = (chave, texto) => ($(`[data-sucesso="${chave}"]`).textContent = texto);
    set("plano", `${plano.nome} · ${R.formatarBRL(plano.precoCentavos)}/${plano.periodo}`);
    set("valor", R.formatarBRL(totalCentavos));
    set("cartao", `${R.BANDEIRAS[assinatura.bandeira]?.nome ?? "Cartão"} terminado em ${assinatura.ultimos4}`);
    set("proxima", `${R.formatarData(proxima)} · ${R.formatarBRL(plano.precoCentavos)}`);
    set("id", assinatura.id);
    const sucesso = $("#sucesso");
    sucesso.hidden = false;
    $("#sucesso-titulo").focus();
  }

  // ---------- Início ----------
  preencherPrecosDosPlanos();
  atualizarBandeira();
  renderizarResumo();
})();
