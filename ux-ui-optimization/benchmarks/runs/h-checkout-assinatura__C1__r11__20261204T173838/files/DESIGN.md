# Checkout de assinatura — Centavo Plus

## Suposições (trocar pelos dados reais)
- Nome "Centavo", benefícios e preços são exemplos: Mensal R$ 19,90, Anual R$ 179,90 (em `checkout-core.js › PLANOS`).
- A pessoa já está logada (e-mail conhecido), por isso a página não pede e-mail.
- O cupom dá desconto só na primeira cobrança; a renovação é pelo preço cheio, e a página diz isso.
- Gateway brasileiro, que pede o CPF do titular.

## Plano visual
- **Cor por função**: fundo `#f2f5f4`, superfície branca, texto `#14211d`, texto secundário `#4b5c56` (7,08:1), ação `#0b6b55` (branco por cima: 6,46:1), perigo `#b3261e`, sucesso `#1d6b3a`, foco `#1f56c4`. Neutros puxados para o verde da marca. Contrastes conferidos com `contrast_check.py`.
- **Tipografia**: fonte do sistema (sem download, carrega mais rápido no checkout), escala 1,2, números com `tabular-nums`.
- **Layout**: no desktop, formulário à esquerda e resumo fixo à direita; no celular, uma coluna só, com o resumo e o botão no fim.
- **Elemento de destaque**: o resumo imita um extrato (linha pontilhada entre descrição e valor), um formato conhecido de quem usa app de finanças.

## Princípios
1. Nenhuma surpresa na fatura: o valor de hoje, o valor da renovação, a data dela e como cancelar aparecem perto do botão, e o botão mostra o valor.
2. Não cobrar duas vezes: o botão ignora cliques durante o envio, e a `Idempotency-Key` é reaproveitada quando o erro foi de rede.
3. Erro diz o que fazer e mantém o que foi digitado.

## Estados
| Componente | Estados |
|---|---|
| Plano | mensal (padrão, sem pré-selecionar o mais caro), anual; total anunciado ao trocar |
| Campos | vazio, válido (formatado ao sair do campo), inválido (mensagem + `aria-invalid`) |
| Envio | 1 erro → foco no campo; 2 ou mais → resumo no topo com links, focado |
| Cupom | fechado, aberto, verificando, inválido/expirado, sem rede, aplicado, aplicado mas não vale para o plano, removido; digitado e não aplicado bloqueia o envio |
| Pagamento | processando, recusado (nova chave), sem rede (mesma chave), sucesso (confirmação com o código da assinatura, foco no título) |

## Para produção (não incluído)
- Trocar a `api` simulada de `app.js` pelos campos hospedados ou pelo SDK de tokenização do gateway (PCI SAQ A): número, validade e CVV não passam pelo nosso servidor.
- Servidor recalcula preço e cupom, compara com `totalEsperadoCents` e guarda a `Idempotency-Key`.
- 3-D Secure, quando o gateway pedir.
- Cabeçalhos CSP e HSTS.

## Dados de teste
- Aprovado: `4111 1111 1111 1111` · recusado: `4000 0000 0000 0002` · CPF válido: `529.982.247-25`
- Cupons: `BEMVINDO10` (10%), `ANUAL30` (30%, só anual), `EXPIRADO`
- `?simular=rede` na URL faz as chamadas falharem por rede.
