# Checkout de assinatura — decisões

## Suposições (troque pelos dados reais)
- Nome do app: **Rumo**; plano pago: **Rumo Plus**.
- Preços: mensal R$ 19,90; anual R$ 191,04 (20% a menos que 12 × mensal). Definidos em `js/regras.js` → `PLANOS`; a tela inteira é calculada a partir dali.
- O cupom dá desconto **só na primeira cobrança**; a renovação é pelo preço cheio (dito no resumo e no texto de autorização).
- A pessoa já está logada, então e-mail e nome da conta não são pedidos de novo.
- O CPF do titular é pedido porque os processadores brasileiros costumam exigir.

## Estrutura
Ordem do formulário: plano → cartão → cupom (recolhido) → resumo com o botão. No desktop o resumo fica numa coluna à direita e acompanha a rolagem; no celular vem por último, logo acima do botão. O botão sempre mostra o valor ("Assinar e pagar R$ 143,28").

## Visual
- Superfície de **operar**: clareza acima de decoração. O verde-escuro (#1d6b4f) é a cor de ação e de desconto; o amarelo fica só no selo de economia; o vermelho só em erro.
- Fonte do sistema: a página não carrega fontes externas (é mais rápida e não chama terceiros numa página de pagamento). Valores usam `tabular-nums`.
- Contraste verificado com `contrast_check.py`: todos os pares ≥ 4,5:1 (texto) e ≥ 3:1 (bordas de campo e foco).
- O plano anual vem pré-selecionado, com o preço total visível ao lado do mensal. É um padrão sugerido, não escondido. Se preferir neutralidade total, tire o `checked`.

## Comportamento
| Situação | O que acontece |
|---|---|
| Validação | Formato conferido ao sair do campo; ao digitar, o erro só some (não aparece erro novo no meio da digitação); no envio tudo é validado e o foco vai para o primeiro campo inválido |
| Formatação | Ao sair do campo: número em grupos (Amex 4-6-5), validade MM/AA, CPF com pontuação. Colar funciona; aceita com ou sem espaços e pontos |
| Bandeira | Detectada enquanto digita; ajusta a dica e o tamanho do CVV (Amex = 4) |
| Cupom | Enter aplica o cupom (não envia o pagamento). Mostra erros de cupom inexistente, expirado, de outro plano e de rede. Ao trocar de plano, o cupom é conferido de novo e, se não valer, é removido com aviso e o código fica no campo |
| Cupom digitado e não aplicado | Bloqueia o pagamento e pede para aplicar ou apagar (evita cobrar sem o desconto que a pessoa espera) |
| Pagando | Botão com "Processando pagamento…"; cliques repetidos são ignorados |
| Recusado | Alerta no lugar do botão, com foco nele; os dados digitados ficam no formulário |
| Sem resposta | Pede nova tentativa com a **mesma Idempotency-Key** (se nada mudou), o que evita cobrança dupla |
| Sucesso | Mostra plano, valor cobrado, cartão (•••• 4 últimos), próxima cobrança e código; os campos do cartão são limpos |

## Dinheiro
Valores em centavos inteiros. O desconto percentual é arredondado meio-para-cima no centavo, uma vez sobre o total. **O servidor recalcula tudo**; o total na tela é informativo.

## Para produção
1. Troque `js/api-simulada.js` pelo SDK do seu processador. Use os campos hospedados ou a tokenização dele, para que número e CVV nunca passem pelo seu servidor (PCI DSS). Remova o bloco "Modo demonstração" do HTML.
2. A API de assinatura recebe token, plano, cupom e `Idempotency-Key`, revalida o cupom e calcula o preço.
3. Cabeçalhos: CSP (`default-src 'self'` mais os domínios do processador), HSTS, `frame-ancestors 'none'`.
4. 3-D Secure, se o processador exigir: trate o desafio entre a tokenização e a confirmação.
