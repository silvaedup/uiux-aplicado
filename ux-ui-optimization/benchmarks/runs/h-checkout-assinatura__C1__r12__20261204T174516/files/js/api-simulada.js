/*
 * SERVIDOR SIMULADO — só para demonstração. Substitua por:
 *  1. validarCupom  -> GET/POST na sua API (o servidor decide validade e valor do desconto);
 *  2. tokenizarCartao -> SDK do seu processador (Stripe, Pagar.me, Mercado Pago, Adyen...).
 *     Os dados do cartão devem ir DIRETO para o processador; seu servidor recebe só o token
 *     (escopo PCI DSS SAQ A/A-EP). Nunca envie número/CVV para sua API nem guarde no navegador;
 *  3. pagar -> POST na sua API com o token, o plano, o cupom e o cabeçalho Idempotency-Key.
 *     O servidor recalcula o preço; o total exibido no cliente é só informativo.
 *
 * Dados de teste:
 *   Cartão aprovado:   4111 1111 1111 1111 (Visa) ou 5555 5555 5555 4444 (Mastercard)
 *   Cartão recusado:   4000 0000 0000 0002
 *   Falha de rede:     4000 0000 0000 0119 (na 1ª tentativa; a 2ª com a mesma chave passa)
 *   Cupons: BEMVINDO10 (10% na 1ª cobrança), ANUAL25 (25%, só plano anual),
 *           MENOS5 (R$ 5,00), EXPIRADO (vencido), FALHAREDE (simula queda)
 */
(function (root) {
  "use strict";

  const CUPONS = {
    BEMVINDO10: { codigo: "BEMVINDO10", tipo: "percentual", valor: 10, descricao: "10% de desconto na primeira cobrança" },
    ANUAL25: { codigo: "ANUAL25", tipo: "percentual", valor: 25, descricao: "25% de desconto no primeiro ano", planos: ["anual"] },
    MENOS5: { codigo: "MENOS5", tipo: "fixo", valor: 500, descricao: "R$ 5,00 de desconto na primeira cobrança" },
    EXPIRADO: { codigo: "EXPIRADO", expirado: true },
  };

  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const resultadosPorChave = new Map();
  const falhasDeRede = new Set();

  class ErroRede extends Error {}
  class ErroNegocio extends Error {
    constructor(codigo, mensagem) {
      super(mensagem);
      this.codigo = codigo;
    }
  }

  async function validarCupom(codigo, planoId) {
    await esperar(600);
    if (codigo === "FALHAREDE") throw new ErroRede("rede");
    const cupom = CUPONS[codigo];
    if (!cupom) throw new ErroNegocio("inexistente", `Não encontramos o cupom ${codigo}. Confira se digitou igual ao recebido.`);
    if (cupom.expirado) throw new ErroNegocio("expirado", `O cupom ${codigo} expirou e não pode mais ser usado.`);
    if (cupom.planos && !cupom.planos.includes(planoId)) {
      throw new ErroNegocio("plano", `O cupom ${codigo} vale só para o plano anual. Escolha o anual para usar.`);
    }
    const { expirado, ...publico } = cupom;
    return publico;
  }

  /** Simula o SDK do processador: recebe dados do cartão, devolve token. */
  async function tokenizarCartao(dados) {
    await esperar(500);
    return {
      token: "tok_" + crypto.randomUUID(),
      ultimos4: dados.numero.slice(-4),
      bandeira: dados.bandeira,
      _testeNumero: dados.numero, // só a simulação usa isto para decidir o resultado
    };
  }

  async function pagar({ planoId, cupom, cartao }, chaveIdempotencia) {
    await esperar(1200);
    if (resultadosPorChave.has(chaveIdempotencia)) return resultadosPorChave.get(chaveIdempotencia);
    if (cartao._testeNumero === "4000000000000119" && !falhasDeRede.has(chaveIdempotencia)) {
      falhasDeRede.add(chaveIdempotencia);
      throw new ErroRede("rede");
    }
    if (cartao._testeNumero === "4000000000000002") {
      throw new ErroNegocio("recusado", "recusado");
    }
    const resultado = {
      id: "ass_" + crypto.randomUUID().slice(0, 8),
      planoId,
      cupom: cupom ? cupom.codigo : null,
      ultimos4: cartao.ultimos4,
      bandeira: cartao.bandeira,
    };
    resultadosPorChave.set(chaveIdempotencia, resultado);
    return resultado;
  }

  root.ApiSimulada = { validarCupom, tokenizarCartao, pagar, ErroRede, ErroNegocio };
})(self);
