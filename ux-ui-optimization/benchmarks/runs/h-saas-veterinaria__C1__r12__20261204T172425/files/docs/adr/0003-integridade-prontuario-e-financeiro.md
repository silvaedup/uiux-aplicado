# 0003 — Integridade do prontuário e do financeiro garantida no banco

Status: proposto · Data: 2026-12-04

## Contexto
O prontuário tem guarda obrigatória (CFMV) e valor legal; o financeiro não pode duplicar nem perder pagamento. Erros de concorrência (duas recepcionistas, clique duplo, rede instável) são comuns em clínica.

## Decisão
- Registro clínico assinado é imutável (trigger bloqueia UPDATE/DELETE); correção vira adendo.
- Animais e tutores nunca são apagados fisicamente durante o prazo de guarda; inativação/anonimização.
- Valores em centavos (`bigint`). Pagamento nunca é apagado; estorno é lançamento novo.
- `Idempotency-Key` obrigatório em criação de pagamento e de agendamento.
- Conflito de agenda impedido por exclusion constraint (`btree_gist`) por profissional.
- Toda leitura e escrita de prontuário e financeiro vai para o `audit_log`.

## Consequências
+ Bugs de aplicação não corrompem o histórico; a auditoria fica simples.
− Telas precisam tratar 409 com mensagem útil; o modelo de "correção" é menos intuitivo que editar.

## Gatilho para revisitar
Exigência regulatória de assinatura digital com certificado ICP-Brasil no prontuário veterinário → adicionar a assinatura qualificada sobre o registro já imutável.
