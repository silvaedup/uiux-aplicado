# Ações destrutivas: excluir, desfazer, lixeira

Objetivo: a pessoa consegue se arrepender, e o sistema nunca exclui o registro errado, nunca perde dado por fechar a aba e nunca mostra uma coisa enquanto faz outra.

## 1. Escolha o mecanismo pelo risco

| Situação | Mecanismo | Por quê |
|---|---|---|
| Item único, recuperável, ação frequente (gasto, tarefa, mensagem) | **Desfazer** em aviso (toast) + exclusão lógica | `confirm()` em tudo treina a pessoa a clicar OK sem ler |
| Item com valor alto ou que outras pessoas usam (apólice, cliente com histórico) | **Lixeira** com restauração por N dias + Desfazer imediato | Arrependimento tardio e auditoria |
| Exclusão em massa, em cascata ou irreversível de fato (expurgo LGPD, encerrar conta, apagar ambiente) | **Confirmação explícita** que nomeia o efeito ("Excluir 128 apólices e 3 sinistros vinculados"); para o mais grave, digitar o nome | Desfazer não é possível ou o custo do erro é alto |
| Ação financeira ou jurídica (pagamento, transferência, envio de proposta) | Revisão antes de enviar + confirmação + comprovante; WCAG 3.3.4 | Não há desfazer depois de liquidado |

Nunca combine "Tem certeza?" + Desfazer na mesma ação simples: é atrito duplo.

## 2. Modelo de dados

- **Identidade estável.** Toda operação usa `id`. Índice de array muda quando outro item sai; foi isso que fez a versão 1 desta skill excluir o item errado ao apagar dois itens seguidos.
- **Exclusão lógica primeiro.** `deleted_at` (e `deleted_by`) no servidor; tombstone `{ ...item, deletedAt }` no armazenamento local. Listagens filtram `deleted_at IS NULL`. A remoção definitiva é outro passo autorizado (job transacional após a retenção). Não vincule expurgo ao relógio da interface.
- **Persistir na hora.** Após confirmação, o estado salvo diz "excluído, recuperável". Se a rede cair antes da resposta, consulte o servidor pela operação idempotente; não presuma falha nem sucesso.
- **Retenção explícita.** Defina prazo da lixeira e quem pode restaurar. Dados pessoais: a retenção precisa estar na política de privacidade; expurgo LGPD é exclusão definitiva com registro.
- **Cascata.** Excluir pai: defina o que acontece com filhos (bloquear, excluir logicamente junto, desvincular). Restaurar o pai restaura os filhos excluídos na mesma operação (guarde o `operation_id`).
- **Unicidade.** Índice único parcial (`WHERE deleted_at IS NULL`) evita que um item na lixeira bloqueie recriar um com a mesma chave.

## 3. Fluxo na interface (Desfazer)

1. Clique em Excluir → o item some na hora; a exclusão lógica é enviada/gravada já.
2. Aviso "Gasto excluído. [Desfazer]" em contêiner `role="status"` que existe no DOM desde o início. Se o botão clicado sumiu, mova o foco para "Desfazer"; ao fechar o aviso com foco dentro, devolva o foco a um ponto lógico (título, item vizinho).
3. **Um único relógio**: o prazo pertence ao controlador, não ao aviso. Passar o mouse ou focar o aviso pausa **o prazo real**; ofereça alternativa de restauração/ajuste de tempo conforme WCAG 2.2.1 (pausa por si só não prova conformidade); pausar duas vezes não desconta tempo duas vezes.
4. Exclusões seguidas com o aviso aberto entram no mesmo **lote**: "2 itens excluídos. [Desfazer]" restaura os dois.
5. Prazo terminou → fecha o aviso; a exclusão continua lógica. Expurgo é política independente.
6. Desfazer → restauração. Se falhar, o item continua na lixeira e a pessoa é avisada com o próximo passo.

Implementação de referência, sem dependências, testada (consecutivas, simultâneas, duplicadas, fora de ordem, falhas de rede, pausa, fechamento da página): `assets/patterns/deferred-delete.mjs` e `tests/deferred-delete.test.mjs`.

## 4. Com servidor

- `DELETE /recursos/{id}` faz exclusão lógica e devolve `200` com o recurso (ou `204`). `POST /recursos/{id}/restaurar` desfaz. Ambos **idempotentes**: repetir não muda o resultado nem gera erro.
- **Ordem**: serialize no cliente as operações sobre o mesmo id (restaurar só depois que excluir terminar). No servidor, rejeite operação baseada em versão antiga: `If-Match: <etag>` ou coluna `version` → `409`/`412` com mensagem humana.
- **Duplicidade**: `Idempotency-Key` em POST que cria ou move dinheiro; o servidor guarda a resposta por chave.
- **Permissão**: excluir e restaurar checam autorização no servidor (e o tenant). Restaurar pode exigir permissão diferente de excluir.
- **Auditoria**: quem, quando, de onde, o quê (antes/depois). Expurgo também é auditado.
- **Falha parcial em lote**: responda por item (`207` ou corpo com sucesso/falha por id) e mostre o que não foi excluído.
- **Não use** `pagehide`/`beforeunload`/`fetch(..., {keepalive:true})`/`sendBeacon` para concluir exclusão: não são garantidos (aba morta, celular suspenso, limite de 64 KB do keepalive) e a ordem não é garantida. Com exclusão lógica persistida, eles não são necessários.

## 5. Estados intermediários e concorrência

- Item excluído enquanto outra pessoa o edita: a edição recebe `409`/`410`; mostre "Este item foi excluído por Fulana às 14h. [Restaurar] [Descartar minhas alterações]" se a permissão permitir.
- Lista paginada: após excluir, não pule itens (recarregue a página atual ou use cursor).
- Duplo clique: o segundo clique sobre um item já pendente não faz nada.
- Várias abas: não expurgue na carga. Use IndexedDB transacional ou Web Locks com todos os escritores cooperando, incluindo edição/criação/migração. `localStorage` puro não é transacional. Sem lock, falhe fechado ou garanta escritor único. Em produção, prefira transação e controle de versão no servidor.

## 6. Testes obrigatórios (Completo/Profundo)

Exclusões consecutivas (o item certo some); simultâneas; desfazer lote; desfazer depois do prazo (não faz nada); duplo clique; resposta fora de ordem; falha ao excluir (volta a aparecer + aviso); falha ao restaurar (continua recuperável + aviso); fechar/recarregar durante o prazo (nada perdido, nada ressuscitado); pausa do aviso não encurta nem estoura o prazo; exclusão do último item da lista (estado vazio correto).

## Contrato do controlador 2.0.3
O adaptador recebe IDs e `{operationId}`. Retorno `undefined` só é válido para operação atômica integral; contagem parcial não identifica itens e exige reconciliação. Use `{confirmedIds: [...]}` para operações parciais. Restaure apenas IDs confirmados e vinculados à mesma operação/versão. Nunca informe sucesso para restauração parcial; consulte o estado atual por ID e apresente itens recuperáveis. Erro após commit no servidor é estado desconhecido, não falha garantida. Não execute expurgo nesses casos.

`allowImmediatePurge` é falso por padrão. A opção existe exclusivamente para adaptadores explicitamente autorizados, com garantia transacional e verificação da operação/versão; não utilize em sistemas de produção com dados relevantes. A política de retenção deve garantir que não haja promessa de desfazer além do prazo efetivo. A demonstração local usa Web Locks; não protege contra escritores que ignorem o lock.
