// money.mjs — parser e formatador monetário com contrato explícito.
// Sem dependências. Copie para o projeto e adapte mensagens e limites.
//
// CONTRATO
//   parseMoney(texto, opcoes?) -> { ok: true, cents: inteiro } | { ok: false, code, message }
//   - Nunca devolve NaN, Infinity, float ou valor "adivinhado" em silêncio.
//   - Resultado em CENTAVOS INTEIROS (Number seguro até MAX_SAFE_INTEGER).
//     Some e compare centavos; converta para reais só na exibição.
//   - Entrada aceita: dígitos, separadores do locale, sinal (- ou − U+2212) quando
//     permitido, símbolo local (R$ ou $), espaços apenas ao redor do prefixo/valor.
//   - Rejeita: notação científica (1e3), hexadecimal (0xFF), "NaN", "Infinity",
//     agrupamento inválido (12.34,56), mais de 2 casas decimais (1,500), vazio.
//   opcoes:
//     locale        "pt-BR" (padrão) | "en-US"  — define separador decimal e de milhar
//     allowNegative false (padrão)               — estorno/ajuste precisa ser explícito
//     allowZero     false (padrão)
//     maxCents      99_999_999_999 (padrão: R$ 999.999.999,99)
//     acceptOtherDecimal true (padrão)          — em pt-BR aceita "1234.56" (ponto
//                   seguido de 1 ou 2 dígitos não pode ser milhar); nunca aceita
//                   ponto seguido de 3 dígitos como decimal.
//
// O que fica AMBÍGUO e como tratamos (pt-BR):
//   "1.500"  -> 150000 centavos (R$ 1.500,00). Em pt-BR o ponto com 3 dígitos é milhar.
//             Mitigação de UX: formate o campo no blur ("1.500,00") para a pessoa ver.
//   "1,500"  -> erro "decimais": 3 casas não existem em BRL; pode ser 1,50 ou 1.500.
//   Validação no servidor é obrigatória: este parser é conveniência de interface.

const LOCALES = {
  "pt-BR": { decimal: ",", group: "." },
  "en-US": { decimal: ".", group: "," },
};

const MSG = {
  empty: "Informe um valor. Ex.: 45,90",
  chars: "Use só números, vírgula e ponto. Ex.: 1.234,56",
  format: "Formato não reconhecido. Ex.: 1.234,56 ou 45,90",
  decimals: "Use no máximo 2 casas decimais. Ex.: 1,50 ou 1.500,00",
  negative: "O valor não pode ser negativo.",
  zero: "Informe um valor maior que zero.",
  max: "Valor acima do limite permitido.",
};

function fail(code) {
  return { ok: false, code, message: MSG[code] };
}

export function parseMoney(texto, opcoes = {}) {
  const {
    locale = "pt-BR",
    allowNegative = false,
    allowZero = false,
    maxCents = 99_999_999_999,
    acceptOtherDecimal = true,
  } = opcoes;
  const L = LOCALES[locale];
  if (!L) throw new RangeError(`locale não suportado: ${locale}`);
  if (!Number.isSafeInteger(maxCents) || maxCents < 0) throw new RangeError("maxCents precisa ser inteiro seguro >= 0");
  if (texto === null || texto === undefined) return fail("empty");

  // 1. Normaliza espaços, símbolo e sinal. Formas aceitas: [-]R$valor, R$-valor, [-]valor.
  //    O símbolo aparece no máximo uma vez e só antes do número ("R$R$10" e "10R$" são rejeitados).
  let s = String(texto).trim();
  const symbol = locale === "pt-BR" ? "R\\$" : "\\$";
  const m = s.match(new RegExp(`^([-−]?)[ \u00a0\u202f]*(${symbol})?[ \u00a0\u202f]*([-−]?)[ \u00a0\u202f]*(.*)$`, "i"));
  if (!m) return fail("chars");
  if (m[1] && m[3]) return fail("chars"); // dois sinais
  const negativo = Boolean(m[1] || m[3]);
  s = m[4];
  if (s === "") return fail("empty");

  // 2. Lista branca de caracteres (bloqueia 1e3, 0xFF, NaN, Infinity, sinais extras)
  if (!/^[0-9.,]+$/.test(s)) return fail("chars");

  // 3. Separa parte inteira e decimal pelo separador decimal do locale
  const { decimal: D, group: G } = L;
  let inteira = s, frac = "";
  const nDec = s.split(D).length - 1;
  if (nDec > 1) return fail("format");
  if (nDec === 1) {
    [inteira, frac] = s.split(D);
    if (frac === "" || frac.includes(G)) return fail("format");
  } else if (acceptOtherDecimal && s.split(G).length - 1 === 1) {
    // Só um separador "de milhar": é decimal se seguido de 1 ou 2 dígitos
    const [a, b] = s.split(G);
    if (b.length === 1 || b.length === 2) { inteira = a; frac = b; }
  }

  // 4. Agrupamento de milhar: se existe, precisa ser 1-3 dígitos e grupos de 3
  if (inteira.includes(G)) {
    if (!new RegExp(`^\\d{1,3}(\\${G}\\d{3})+$`).test(inteira)) return fail("format");
    inteira = inteira.split(G).join("");
  }
  if (inteira === "" && frac === "") return fail("format");
  if (!/^\d*$/.test(inteira) || !/^\d*$/.test(frac)) return fail("format");
  if (frac.length > 2) return fail("decimals");

  // 5. Converte para centavos com aritmética inteira (sem float)
  const reais = inteira === "" ? 0 : Number(inteira);
  const centavos = Number((frac + "00").slice(0, 2));
  if (!Number.isSafeInteger(reais) || reais > Math.floor(maxCents / 100)) return fail("max");
  let cents = reais * 100 + centavos;
  if (!Number.isSafeInteger(cents) || cents > maxCents) return fail("max");
  if (negativo) {
    if (!allowNegative) return fail("negative");
    cents = -cents;
  }
  if (cents === 0) {
    if (!allowZero) return fail("zero");
    cents = 0; // evita -0
  }
  return { ok: true, cents };
}

// Formata centavos para exibição. Usa o sinal de menos tipográfico (U+2212),
// e parseMoney aceita esse sinal de volta.
export function formatMoney(cents, { locale = "pt-BR", currency = locale === "en-US" ? "USD" : "BRL" } = {}) {
  if (!Number.isSafeInteger(cents)) throw new TypeError("cents deve ser inteiro seguro");
  if (!LOCALES[locale]) throw new RangeError(`locale não suportado: ${locale}`);
  const fmt = new Intl.NumberFormat(locale, { style: "currency", currency });
  if (fmt.resolvedOptions().maximumFractionDigits !== 2 || fmt.resolvedOptions().minimumFractionDigits !== 2)
    throw new RangeError("formatMoney exige moeda com duas casas decimais");
  // Formata a parte inteira como BigInt e substitui os centavos sem divisão em float.
  const abs = BigInt(Math.abs(cents));
  const whole = abs / 100n;
  const parts = fmt.formatToParts(cents < 0 ? -(whole || 1n) : whole);
  return parts.map(p => p.type === "fraction" ? String(abs % 100n).padStart(2, "0") :
    p.type === "integer" && whole === 0n ? "0" : p.type === "minusSign" ? "−" : p.value).join("");
}

// Soma sem erro de ponto flutuante (0,1 + 0,2 = 0,30 exato).
export function sumCents(lista) {
  return lista.reduce((s, c) => {
    if (!Number.isSafeInteger(c)) throw new TypeError("cada valor deve ser inteiro seguro");
    const r = s + c;
    if (!Number.isSafeInteger(r)) throw new RangeError("soma excede o limite seguro");
    return r;
  }, 0);
}
