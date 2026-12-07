# Dinheiro, números e datas

## 1. Representação

- **Centavos inteiros** (ou o menor unidade da moeda) no cliente; no banco, `NUMERIC(p,2)`/`DECIMAL` ou inteiro de centavos. Nunca `float`/`double` para valores monetários: `0.1 + 0.2 !== 0.3`.
- Valores acima de `Number.MAX_SAFE_INTEGER` centavos (≈ R$ 90 trilhões) ou cálculos com juros compostos, câmbio e rateio: use `BigInt` ou uma biblioteca decimal **que o projeto já tenha**; documente a regra de arredondamento (meio-par/bancário vs meio-para-cima) e onde ela é aplicada (por item ou no total). Rateio: distribua o resto centavo a centavo para a soma bater.
- O servidor é a fonte da verdade: revalida faixa, sinal, moeda, casas decimais e permissões. O parser do cliente é conveniência.

## 2. Contrato do parser

`assets/patterns/money.mjs` (testes em `tests/money.test.mjs`, incluindo teste de mutação):

```js
parseMoney(texto, { locale: "pt-BR", allowNegative: false, allowZero: false, maxCents })
// → { ok: true, cents: 123456 } | { ok: false, code: "format"|"decimals"|"chars"|..., message }
```

| Entrada (pt-BR) | Resultado | Motivo |
|---|---|---|
| `1.234,56`, `R$ 1.234,56`, `1234,56` | 123456 | formatos usuais |
| `1234.56` | 123456 | ponto + 1–2 dígitos não pode ser milhar |
| `1.500` | 150000 | em pt-BR ponto + 3 dígitos é milhar; formate no blur ("1.500,00") para a pessoa conferir |
| `1,500` | erro `decimals` | 1,50 ou 1.500? Não adivinhe |
| `12.34,56` | erro `format` | agrupamento inválido |
| `1e3`, `0xFF`, `NaN`, `Infinity` | erro `chars` | `Number()` aceitaria em silêncio |
| `0`, vazio, espaços | erro `zero`/`empty` | salvo se a regra permitir zero |
| `-10,50`, `−10,50` | erro `negative`, ou −1050 com `allowNegative` | estorno precisa ser explícito |

Mensagens dizem o que fazer, com exemplo: "Use no máximo 2 casas decimais. Ex.: 1,50 ou 1.500,00".

## 3. Campo de valor

- `inputmode="decimal"`, `type="text"`. `type="number"` rejeita vírgula em alguns navegadores, muda o valor com a roda do mouse e devolve `""` para entrada inválida, escondendo o erro.
- Rótulo com a moeda ("Valor (R$)"), dica com exemplo, `autocomplete="off"` só quando não houver propósito de preenchimento automático.
- Máscara que reescreve enquanto a pessoa digita atrapalha leitores de tela e colar; prefira formatar no `blur`.

## 4. Exibição

- `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })`; datas com `Intl.DateTimeFormat`; não monte formato à mão.
- Colunas numéricas: `font-variant-numeric: tabular-nums`, alinhadas à direita, mesma quantidade de casas.
- Negativo não depende só de cor (WCAG 1.4.1): sinal de menos tipográfico (U+2212 "−"), ícone ou texto ("estorno"). Se o app relê o que formata, o parser aceita "−".
- Totais: mostre de onde vêm (período, filtros); mudanças de valor anunciadas com `aria-live="polite"` quando relevantes.
- Percentuais: diga a base ("+12% vs. mês anterior"); diferença de pontos percentuais ≠ variação percentual.
- Fuso horário: datas de negócio (vencimento) como data sem hora; eventos como instante UTC exibido no fuso da pessoa.

## 5. Segurança e prevenção de erro em operações financeiras

- Revisão antes de confirmar (valor, destinatário, data, taxas) e possibilidade de corrigir (WCAG 3.3.4).
- `Idempotency-Key` em pagamento/transferência; botão desabilitado durante o envio; resultado com comprovante e id da operação.
- Limites e alçadas no servidor; registro de auditoria; nunca confie em valor calculado no cliente.

## Validação definitiva e digitação
Durante digitação permita estado incompleto, sem convertê-lo em valor persistível. No envio rejeite `1 2`, dígitos separados por tabulação/espaço não separável e separador decimal sem dígitos (`1,`). Espaço só nas bordas ou no prefixo de moeda/sinal. `parseMoney` aceita ponto alternativo com 1–2 casas quando configurado; desative `acceptOtherDecimal` em campos que exigem estritamente o locale. Formate no blur somente valor válido. `formatMoney` usa centavos inteiros também nos limites seguros; não aceita moedas sem duas casas. Round-trip documentado para pt-BR/BRL e en-US/USD.
