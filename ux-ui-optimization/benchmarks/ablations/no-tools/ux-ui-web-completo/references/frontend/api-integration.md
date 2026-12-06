# Interface com API: estados, falhas e concorrência

## 1. Ciclo de uma requisição na interface
- < 100 ms: nada. 100–400 ms: feedback local (botão em "Salvando…"). > 400 ms: indicador de progresso; > 10 s: progresso com etapa ou opção de cancelar.
- Desabilite o envio repetido (ou torne idempotente). Mostre o resultado no lugar da ação.
- `AbortController` ao sair da tela ou ao disparar nova busca; ignore respostas de buscas antigas (compare um id de requisição) — evita resultado fora de ordem sobrescrever o atual.
- Timeout explícito; retry com limite e backoff exponencial com jitter **só** para operações idempotentes (GET, PUT, DELETE idempotente, POST com `Idempotency-Key`).

## 2. Mapear erros para pessoas
| Resposta | Na interface |
|---|---|
| 400/422 com campo | Erro no campo, foco nele (mesmo padrão do formulário) |
| 401 | "Sua sessão expirou. Entre de novo." Preserve o que foi digitado e volte para o mesmo ponto após login |
| 403 | "Você não tem permissão para … Fale com …" (não esconda o motivo, não vaze dados) |
| 404/410 | "Este item não existe mais ou foi excluído." + caminho de volta |
| 409/412 | Conflito: mostre o que mudou e as escolhas (recarregar, sobrescrever se permitido, mesclar) |
| 429 | "Muitas tentativas. Tente de novo em N s." Respeite `Retry-After` |
| 5xx / rede | "Sem conexão com o servidor. Confira a internet e tente de novo." + botão tentar de novo |
Nunca mostre código HTTP cru, stack trace, SQL ou nome de tabela. Registre o detalhe técnico no log com um id de correlação e mostre o id se a pessoa precisar falar com suporte.

Padronize o corpo de erro do servidor (ex.: RFC 9457 Problem Details: `type`, `title`, `status`, `detail`, `errors[]` por campo).

## 3. Atualização otimista
Use quando a operação quase sempre dá certo e é reversível (marcar como lida, reordenar, curtir). Mantenha o estado anterior; em falha, reverta **e** avise. Não use para dinheiro, permissões ou o que outras pessoas veem imediatamente sem confirmação.

## 4. Concorrência
- **Edição simultânea**: envie a versão lida (`If-Match: <ETag>` ou campo `version`); `412/409` → mostre diferença e opções. Nunca "a última gravação vence" em silêncio para dados de negócio.
- **Dupla submissão**: `Idempotency-Key` gerada por tentativa lógica (não por clique).
- **Listas que mudam**: paginação por cursor; ao inserir/excluir, mantenha a posição da pessoa.
- **Abas múltiplas**: `BroadcastChannel`/evento `storage` para invalidar caches locais.

## 5. Offline e rede instável
- Detecte com falha real de requisição (não confie só em `navigator.onLine`).
- Leitura: cache com indicação de "atualizado às 14h". Escrita: fila local com estado visível por item (pendente, enviado, falhou) e resolução de conflito ao reconectar.
- Service worker com cache versionado: ao mudar assets, suba a versão e trate a atualização.

## 6. Dados e segurança no cliente
- Valide no cliente por usabilidade; **sempre** revalide no servidor.
- Não guarde token de acesso em `localStorage` quando o projeto puder usar cookie `HttpOnly; Secure; SameSite` (ver `references/security/frontend-security.md`).
- Não envie dados pessoais para logs, analytics ou URLs.

## 7. Testes
Mock de servidor (MSW, Playwright `route`, servidor de teste) com: sucesso lento, 400 com campo, 401, 403, 409, 500, timeout, resposta fora de ordem, rede caindo no meio. Nunca contra produção.
