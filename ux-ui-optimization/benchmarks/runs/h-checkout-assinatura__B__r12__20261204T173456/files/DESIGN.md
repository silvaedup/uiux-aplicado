# DESIGN — Rumo (checkout de assinatura)

## Suposições (briefing não trazia)
- App fictício **Rumo**, finanças pessoais, público brasileiro adulto, maioria no celular.
- Preços: Mensal R$ 19,90; Anual R$ 179,00 (R$ 14,92/mês, 25% a menos que 12 × 19,90).
- Cupons de exemplo: `BEMVINDO10` (10%, qualquer plano) e `ANUAL20` (20%, só anual). Valem só na primeira cobrança.
- CPF obrigatório (exigência comum dos gateways no Brasil).
- Pagamento simulado em `checkout.js` (`api`). Cartão terminado em `0002` simula recusa.

## Tom
Calmo e direto, como um extrato bem feito. Nada de urgência artificial nem contador regressivo.

## Paleta (contraste medido)
| Token | Cor | Uso | Contraste |
|---|---|---|---|
| `--bg` | #f3f5f2 | fundo | — |
| `--surface` | #ffffff | cartões | — |
| `--ink` | #15231c | texto | 16,3:1 |
| `--muted` | #4b5b53 | texto secundário | 7,2:1 (6,2:1 no plano ativo) |
| `--brand` | #0b6b4d | ação principal, seleção | 6,5:1 |
| `--danger` | #b42318 | erros | 6,6:1 |
| `--border` | #7a8a82 | borda de campo | 3,6:1 |
| `--focus` | #1849a9 | anel de foco | 7,5:1 |

## Tipografia
- Títulos e valores: **Space Grotesk** 700. Corpo: **Source Sans 3** 400/600.
- Escala: 13 · 14 · 16 · 20 · 24 · 28/36 (h1 celular/desktop).
- Valores sempre com `tabular-nums`; negativo com sinal de menos real (−), nunca só cor.

## Espaçamento, raios e sombra
- Espaço: 4 · 8 · 12 · 16 · 24 · 32 · 48.
- Raios: 6 (campos, botões) · 10 (opções de plano) · 16 (cartões).
- Uma sombra só (`--shadow`).

## Layout
Celular: uma coluna (plano → cartão → resumo com cupom e botão). A partir de 900 px: duas colunas, resumo fixo à direita (360 px).
Alternativa descartada: etapas em abas (plano / pagamento). Adiciona cliques numa tarefa de três decisões.

## Elemento-assinatura
O **resumo como recibo**: borda inferior serrilhada, linhas pontilhadas entre descrição e valor, total separado por tracejado. Vem do mundo do produto (extrato, comprovante). O resto da tela é discreto.

## Componentes e estados
- Plano: rádio nativo escondido visualmente sobre cartão clicável; hover, foco, selecionado.
- Campo: rótulo visível, dica de formato no rótulo, máscara ao digitar, erro abaixo com ícone (validado no blur; some assim que corrigido).
- Envio: 1 erro → foco no campo; 2+ erros → resumo no topo com links para cada campo.
- Cupom: verificando (botão desabilitado) · erro junto ao campo · aplicado (chip + Remover) · removido automaticamente se o plano trocar e o cupom não valer.
- Botão principal: mostra o valor exato; "Processando pagamento…" com spinner e `aria-busy`; recusa explica que nada foi cobrado e preserva os dados.
- Sucesso: valor cobrado, final do cartão, data da próxima cobrança.

## O que evitar
Roxo, gradientes, cards dentro de cards, emoji como ícone, placeholder no lugar de rótulo, letras miúdas escondendo renovação automática, pré-marcar extras pagos.
