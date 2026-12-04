# DESIGN.md: Saldo Claro (checkout de assinatura)

## Suposições (briefing não trazia)
- Nome do app "Saldo Claro", plano "Plus": R$ 19,90/mês ou R$ 178,80/ano (R$ 14,90/mês, economia de R$ 60,00).
- Público: adulto brasileiro organizando finanças, a maioria no celular. Pagamento só com cartão de crédito + CPF do titular.
- Anual vem pré-selecionado, mas o "Total hoje" e a renovação ficam sempre visíveis, sem letra miúda escondida.

## Tom
Direto, sem urgência artificial. Botão diz o valor exato ("Assinar e pagar R$ 148,80"). Erro = o que aconteceu + o que fazer.

## Paleta (contraste medido no branco)
| Token | Cor | Função | Contraste |
|---|---|---|---|
| `--bg` | #eef2ef | fundo | — |
| `--ink` | #17231e | texto | 16,2:1 |
| `--muted` | #4c5a53 | texto secundário | 7,3:1 |
| `--line` | #7a8781 | borda de campo | 3,7:1 |
| `--brand` | #0d6a4d | verde-cédula, ação principal | 6,6:1 (branco sobre ele) |
| `--danger` | #b3261e | erro | 6,5:1 |
| `--focus` | #1f5fbf | anel de foco 3 px | 6,1:1 |

## Tipografia
- Títulos: Bricolage Grotesque 600/700. Corpo: Public Sans 400–600. Valores e campos: IBM Plex Mono (números tabulares).
- Escala: 13, 14, 16, 20, 22, 28–40 px.

## Espaçamento, raios, sombras
4 · 8 · 12 · 16 · 24 · 32 · 48 px. Raios 6 / 10 / 16. Uma sombra só.

## Elemento-assinatura
O resumo é um **comprovante**: linhas pontilhadas entre descrição e valor, total separado por traço e borda inferior serrilhada. Vem do mundo do assunto (extrato, recibo) e é o único elemento ousado da tela.

## Estados cobertos
Campo: padrão, hover, foco, erro (texto + ícone + borda, não só cor). Cupom: vazio, aplicando, inválido, expirado, aplicado, inválido para o plano atual, removido. Pagamento: processando, recusado (dados mantidos, foco no número), sem conexão, sucesso (foco no título).

## O que evitar
Roxo, gradiente em texto, cards dentro de cards, contagem regressiva ou "só hoje", opção pré-marcada escondida.
