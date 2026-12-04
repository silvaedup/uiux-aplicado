# Painel interno de sinistros abertos — proposta de tela e estrutura

Status: **proposta, ainda não implementada**. O repositório está vazio, então nada aqui foi testado.

## 0. Suposições (confirmar)

| # | Suposição | Se estiver errada, muda… |
|---|---|---|
| S1 | Quem usa são analistas e regulação de sinistros (5–30 pessoas), no desktop, várias horas por dia | Densidade e prioridade de layout |
| S2 | Volume: alguns milhares de sinistros abertos e menos de 10 mil novos por mês (≈ 0,004/s). Escala não é o problema; consistência, auditoria e regras de status são | Paginação, índices, cache |
| S3 | Os sinistros ficam num banco próprio (PostgreSQL) que a API controla | A arquitetura (ver opção B na §4) |
| S4 | Stack: React + TypeScript no front, Node + TypeScript na API. Ainda não há código para confirmar | Nomes de bibliotecas, não a organização |
| S5 | Login por SSO corporativo (OIDC). Perfis: analista, coordenador, leitura | Autorização |

**Três perguntas que mudam a resposta:**
1. Onde os sinistros ficam hoje: banco próprio, sistema da seguradora/core legado ou planilha?
2. Todo mundo vê todos os sinistros, ou só os da própria carteira, região ou seguradora?
3. O SLA conta dias corridos ou úteis, e começa a contar a partir de quê (aviso, entrega dos documentos, vistoria)?

---

## 1. A tela

### 1.1 Decisão que a tela apoia
> "Qual sinistro eu preciso tocar agora, e o que está travando cada um?"

É um painel **operacional**, uma fila de trabalho. Por isso a tela começa por uma lista acionável ordenada por prazo. Gráficos ficam de fora, porque indicadores de carteira são outra tela com outro público.

### 1.2 Layout (desktop ≥ 1280 px)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Sinistros abertos                                   Atualizado há 2 min  ⟳  │
│                                                                              │
│ [Meus (12)] [Vencendo em 48h (7)] [Atrasados (3)] [Aguardando docs (21)] [Todos (148)] [+ Salvar visão] │
│                                                                              │
│ 🔍 Nº sinistro, apólice, segurado ou placa      Status ▾  Responsável ▾  Ramo ▾  Abertura ▾  Mais filtros │
│ Filtros: (Status: Em análise ✕) (Ramo: Auto ✕)  Limpar filtros            148 sinistros │
├──┬───────────┬──────────────────┬───────┬────────────────────┬──────────┬─────────────┬──────────────┬────────────┤
│☐ │ Nº        │ Segurado         │ Ramo  │ Status             │ Resp.    │ Prazo (SLA)▲│ Valor estim. │ Últ. mov.  │
├──┼───────────┼──────────────────┼───────┼────────────────────┼──────────┼─────────────┼──────────────┼────────────┤
│☐ │ SIN-20481 │ Maria S. Andrade │ Auto  │ ◐ Em análise       │ Ana      │ ⚠ Atrasado 2d │  R$ 18.400,00 │ há 3 d     │
│☐ │ SIN-20502 │ Transp. Lima ME  │ Carga │ ⏸ Aguard. docs     │ —        │ ⏱ Vence hoje  │  R$ 92.150,00 │ há 6 h     │
│☐ │ SIN-20511 │ João P. Costa    │ Resid.│ ◑ Em regulação     │ Bruno    │ ✓ 5 dias      │   R$ 4.320,00 │ há 1 d     │
└──┴───────────┴──────────────────┴───────┴────────────────────┴──────────┴─────────────┴──────────────┴────────────┘
  2 selecionados:  [Atribuir a…]  [Mudar status…]                         [Carregar mais]
```

Ao clicar numa linha, abre um **painel lateral** com o detalhe sem sair da lista, o que preserva filtros e rolagem. O painel tem dados do sinistro, pendências, histórico (linha do tempo) e as ações permitidas. Também há um link "Abrir em página inteira" (`/sinistros/:id`).

### 1.3 Decisões de tela

| Decisão | Por quê |
|---|---|
| **Visões salvas em abas com contagem** ("Meus", "Vencendo em 48h", "Atrasados"…) | O trabalho é repetitivo. A pessoa volta às mesmas 3–4 filas o dia todo, e a contagem mostra o tamanho da fila sem ela precisar abrir |
| **Ordenação padrão: prazo de SLA mais próximo** | É a pergunta principal da tela. Ordenar por data de abertura esconde os atrasados |
| **Status e SLA em colunas separadas** | Status diz *em que etapa* o sinistro está. SLA diz *se está atrasado*. Juntar os dois numa cor só confunde e falha o WCAG 1.4.1 |
| **Status e SLA com ícone + texto** (nunca só cor) | Daltonismo e leitura rápida |
| **4 filtros visíveis** (Status, Responsável, Ramo, Abertura). O resto (seguradora, região, faixa de valor, com/sem pendência) fica em "Mais filtros" | São os filtros mais usados. Os outros não precisam ocupar espaço fixo |
| **Filtros ativos viram chips removíveis** + "Limpar filtros" + total de resultados | A pessoa entende por que a lista mudou |
| **Todo o estado da tela vai no URL** (`?visao=…&status=…&ordenar=…`) | Dá para mandar o link a um colega, e voltar/avançar funciona |
| **Busca única** (nº, apólice, segurado, placa), sem diferenciar acento e caixa, com debounce de 300 ms | Na prática, a pessoa recebe "o sinistro da placa ABC1D23" pelo telefone |
| **Ações em lote: atribuir responsável e mudar status**, com contagem | É a tarefa diária do coordenador. Mudar status em lote só permite transições válidas para todos os selecionados |
| **Valor estimado alinhado à direita, `tabular-nums`, `Intl.NumberFormat`** | Facilita comparar valores |
| **"Últ. mov." em tempo relativo**, com a data completa no tooltip/`title` e no leitor de tela | Mostra rápido o que está parado |
| **Densidade compacta (≈36 px/linha) e confortável (≈48 px)**, com a escolha lembrada | Atende uso intenso e também quem prefere mais espaço |
| **CPF/CNPJ não aparecem na lista**. No detalhe aparecem mascarados (`***.456.789-**`), com "mostrar" auditado | LGPD: minimização. A fila não precisa do documento |

### 1.4 Modelo de status (validar com a equipe — **maior risco do projeto**)

```
Aviso recebido → Em análise → Aguardando documentos ⇄ Em análise
                            → Em regulação (vistoria/perícia) → Aprovado – aguardando pagamento → Pago ■
                            → Negado ■        Qualquer não-final → Cancelado ■
```
"Aberto" = qualquer status que não seja final (■). As transições permitidas ficam **na API**. O front só exibe as que a API devolve em `acoesPermitidas`, para não duplicar a regra.

### 1.5 Estados

| Estado | O que aparece |
|---|---|
| Carregando (> 300 ms) | Skeleton com o formato da tabela (8 linhas). Abaixo de 100 ms não mostra nada, para não piscar |
| Recarregando filtros | A lista anterior continua visível, levemente esmaecida, com indicador no cabeçalho. Não volta para o skeleton |
| Vazio geral | "Nenhum sinistro aberto no momento." Não é um erro, então não usa ilustração de erro |
| Vazio por filtro/busca | "Nenhum sinistro com esses filtros." + chips ativos + **Limpar filtros** |
| Vazio em "Meus" | "Nenhum sinistro atribuído a você." + link "Ver sinistros sem responsável" |
| Erro de rede | "Não foi possível carregar os sinistros. Confira a conexão e tente de novo." + **Tentar de novo**. Filtros mantidos |
| Contagens das abas falharam | A lista funciona e as abas aparecem sem número (erro parcial) |
| Dados desatualizados | "Atualizado há X min" + botão atualizar. Recarrega sozinho a cada 60 s com a aba visível |
| Conflito ao mudar status | "Este sinistro foi alterado por Bruno às 14:32. Recarregamos os dados; confira e tente de novo." |
| Sucesso em lote | `role="status"`: "3 sinistros atribuídos a Ana." + **Desfazer** (atribuição é reversível) |
| Sem permissão | "Você não tem acesso a sinistros desta carteira. Peça acesso ao coordenador." |

### 1.6 Plano visual (registro "Operar")
- **Cor por função**: fundo neutro, superfície, texto e texto secundário, ação (uma cor de marca, só em botões e links), foco visível, e semânticas para o SLA: perigo = atrasado, aviso = vence em ≤ 48 h, neutro = no prazo. O status usa **tons neutros com ícones distintos**, sem colorir cada status, para que o vermelho fique reservado para o que é urgente. Conferir contraste com `contrast_check.py` quando houver paleta.
- **Tipografia**: uma família (a do design system da empresa, se houver), escala 1,2, `tabular-nums` nos números.
- **Espaçamento**: escala de 4/8 px. Linhas separadas por espaço e uma divisória fina, sem cards dentro de cards.
- **Responsivo**: alvo é desktop. Abaixo de 768 px vira lista de cartões (nº, segurado, status, prazo). A rolagem horizontal fica contida na tabela, nunca na página.
- **Acessibilidade**: `<table>` real com `<th scope>`, `aria-sort` na coluna ordenada, checkbox com rótulo "Selecionar SIN-20481", painel lateral como diálogo com foco gerenciado e retorno do foco à linha.

---

## 2. Organização do front

Organizado **por funcionalidade**, não por tipo técnico. Tudo de sinistros fica num lugar só.

```
web/src/
  app/                         # rotas, providers (query client, auth), layout
    routes.tsx
  features/
    sinistros/
      api/
        sinistros.api.ts       # chamadas HTTP tipadas (listar, detalhe, transicionar, atribuir)
        queries.ts             # query keys + hooks: useSinistros, useContagens, useSinistro
      model/
        tipos.ts               # Sinistro, StatusSinistro, SlaSituacao (espelham o contrato)
        status.ts              # rótulo, ícone e ordem de cada status (não regra de transição!)
        filtros.ts             # schema dos filtros ⇄ URL (parse/serialize) — função pura, testada
      components/
        FiltrosBarra.tsx
        ChipsFiltrosAtivos.tsx
        VisoesAbas.tsx
        SinistrosTabela.tsx
        StatusBadge.tsx
        SlaIndicador.tsx
        AcoesEmLote.tsx
        SinistroPainel.tsx     # detalhe lateral + histórico
      pages/
        SinistrosListaPage.tsx
        SinistroDetalhePage.tsx
  shared/
    http/cliente.ts            # fetch + auth + tratamento de erro RFC 9457 → mensagem
    format/                    # moeda, data, tempo relativo (Intl)
    ui/                        # Tabela, Chip, Drawer, Skeleton, Toast… (ou o DS da empresa)
```

Regras:
- **O URL é a fonte da verdade dos filtros.** `filtros.ts` converte URL ⇄ objeto tipado (validação com zod ou similar). O objeto vira a *query key*. Não há estado de filtro duplicado em `useState`.
- **Dados do servidor ficam numa biblioteca de cache de requisições** (ex.: TanStack Query): cancela a requisição anterior, mantém a lista anterior enquanto carrega, refaz a busca no intervalo, e invalida lista e contagens após mutação.
- **O front não calcula SLA nem decide transições.** Exibe `slaSituacao` e `acoesPermitidas` que vêm da API.
- Testes: unitários para `filtros.ts` e formatadores; de componente para tabela/filtros (estados vazio/erro); um e2e do fluxo "filtrar → abrir → atribuir".

---

## 3. Organização da API

**Monólito modular** com o módulo `sinistros` em camadas internas. O domínio não depende de banco nem de HTTP.

```
api/src/
  modules/
    sinistros/
      domain/
        sinistro.ts            # entidade + invariantes
        status.ts              # máquina de estados: transicoesPermitidas(status, perfil)
        sla.ts                 # cálculo de prazo/situação (dias úteis? → pergunta 3)
      application/
        listarSinistros.ts     # aplica escopo de acesso + filtros + ordenação + cursor
        contarPorVisao.ts
        transicionarStatus.ts  # valida transição, versão, grava evento de histórico
        atribuirResponsavel.ts # unitário e em lote, idempotente
      infra/
        sinistros.repo.pg.ts   # SQL/ORM; único lugar que conhece as tabelas
      http/
        rotas.ts
        schemas.ts             # validação de entrada/saída (query params, corpo)
        mapper.ts              # entidade → DTO (mascara documento, formata enums)
    visoes-salvas/
    usuarios/                  # perfis, carteira/região do usuário
  shared/
    auth/                      # OIDC, middleware, pode(usuario, acao, recurso)
    errors/problem.ts          # RFC 9457 (application/problem+json)
    audit/                     # registro append-only
    db/, paginacao/cursor.ts
```

### 3.1 Contratos principais (`/api/v1`)

```
GET  /sinistros?status=em_analise,aguardando_documentos&responsavel=me&ramo=auto
                &aberto_de=2026-11-01&aberto_ate=2026-11-30&q=abc1d23
                &ordenar=sla_prazo:asc&limite=50&cursor=eyJ...
→ 200 {
    "itens": [{
      "id": "7f3c…", "numero": "SIN-20481",
      "segurado": { "nome": "Maria S. Andrade" },
      "ramo": "auto",
      "status": "em_analise", "statusDesde": "2026-12-01T13:02:00Z",
      "responsavel": { "id": "u_12", "nome": "Ana" },
      "abertoEm": "2026-11-20T10:15:00Z",
      "slaPrazo": "2026-12-02", "slaSituacao": "atrasado", "slaDiasRestantes": -2,
      "valorEstimado": { "centavos": 1840000, "moeda": "BRL" },
      "ultimaMovimentacaoEm": "2026-12-01T13:02:00Z",
      "versao": 7
    }],
    "proximoCursor": "eyJ…" | null,
    "total": 148
  }

GET  /sinistros/contagens?visoes=meus,vencendo_48h,atrasados,aguardando_docs,todos
GET  /sinistros/{id}                      # detalhe + acoesPermitidas
GET  /sinistros/{id}/historico            # eventos (quem, quando, de→para, motivo)
POST /sinistros/{id}/transicoes           # { "para": "aguardando_documentos", "motivo": "…" }
     If-Match: "7"   → 409/412 se a versão mudou
POST /sinistros/atribuicoes               # lote: { "ids": [...], "responsavelId": "u_12" }
     Idempotency-Key: <uuid>             → { "atualizados": [...], "falhas": [{id, motivo}] }
GET/POST/DELETE /visoes-salvas
```

- **Erros** em RFC 9457: `{ type, title, status, detail, errors[] }`. O front converte isso em texto amigável e nunca mostra `detail` técnico.
- **Paginação por cursor (keyset)** em `(sla_prazo, id)`, porque a lista muda o tempo todo e `OFFSET` pula ou repete linhas. O `total` sai de `count(*)`, que é barato com poucos milhares de abertos.
- **Valores em centavos inteiros** no contrato e `NUMERIC(14,2)` no banco.
- **Datas**: `slaPrazo` é data de negócio (sem hora). Eventos são instantes UTC exibidos no fuso de quem vê.

### 3.2 Dados

```
sinistro(id uuid pk, numero text unique, apolice_id, segurado_id, ramo, status,
         status_desde timestamptz, responsavel_id null, aberto_em timestamptz,
         sla_prazo date, valor_estimado numeric(14,2), carteira_id, versao int,
         atualizado_em timestamptz)
sinistro_evento(id, sinistro_id, tipo, de_status, para_status, motivo,
                usuario_id, ocorrido_em, correlacao_id)          -- append-only
visao_salva(id, usuario_id, nome, filtros jsonb, compartilhada bool)

Índices:
  (sla_prazo, id) WHERE status NOT IN ('pago','negado','cancelado')   -- fila principal
  (responsavel_id, sla_prazo) WHERE <aberto>                          -- "Meus"
  GIN trigram em unaccent(numero || nome segurado || placa)          -- busca
```

### 3.3 Segurança, auditoria e LGPD
- **Autorização no servidor, dentro da consulta**: `listarSinistros` sempre aplica o escopo do usuário (carteira/região, conforme a pergunta 2). Uma função central `pode(usuario, acao, sinistro)` é testada com tabela de casos.
- **Auditoria**: mudança de status, atribuição, ver documento completo e exportação, com registro de quem, quando, o quê (antes/depois) e id de correlação.
- **LGPD**: a lista traz só o nome. O documento vem mascarado. Dados de saúde (sinistros de vida/acidentes pessoais) **não** entram no painel sem base legal e perfil específico. Exportação CSV fica fora da primeira versão; se entrar, é auditada e limitada por perfil. Validar com o DPO.

### 3.4 Falhas previstas
| Cenário | Tratamento |
|---|---|
| Duas pessoas mudam o status do mesmo sinistro | `If-Match`/`versao` → 409. O front recarrega e explica quem alterou |
| Clique duplo ou retry em atribuição em lote | `Idempotency-Key`. O resultado traz sucessos e falhas por item |
| Lote com itens sem permissão ou transição inválida | Processa item a item e mostra "2 de 3 atualizados; SIN-20502 não pode ir para Pago a partir de Aguardando docs" |
| Contagens lentas | Endpoint separado. A lista não espera as contagens |

---

## 4. Opções de arquitetura

```mermaid
flowchart LR
  U[Equipe de sinistros<br/>navegador] -->|HTTPS + OIDC| W[SPA React<br/>painel]
  W -->|/api/v1| A[API Node<br/>monólito modular]
  A --> DB[(PostgreSQL<br/>sinistros, eventos, visões)]
  A --> IdP[SSO / OIDC]
  A -.opcional.-> CORE[Sistema core / seguradora]
```

| Critério | A. Monólito modular com banco próprio (recomendada se S3 valer) | B. BFF fino sobre o sistema core existente | C. Microsserviços (sinistros, SLA, atribuição) |
|---|---|---|---|
| Atende os requisitos? | Sim: filtros, SLA, histórico e transições sob nosso controle | Depende do que a API do core oferece (filtro, busca, paginação) | Sim, mas com sobra |
| Complexidade operacional | Baixa: 1 deploy, 1 banco | Baixa no começo; latência e indisponibilidade do core viram as nossas | Alta: vários deploys, mensageria, consistência entre serviços |
| Tempo até entregar | Semanas | Rápido se o core for bom; lento se precisar de réplica/sincronização | Meses |
| Reversibilidade | Alta: dá para extrair o módulo depois | Média | Baixa |
| Risco principal | Divergência se o sinistro "oficial" mora em outro sistema | Painel lento ou incompleto por limitação do core | Custo sem benefício para o volume esperado |

**Recomendação: A**, com o módulo `sinistros` isolado. Se a resposta à pergunta 1 for "o dado mora no core", a recomendação vira **B** com uma tabela de leitura sincronizada (réplica do que o painel precisa), em vez de consultar o core a cada filtro.

ADR: `docs/adr/0001-monolito-modular-painel-sinistros.md`.

---

## 5. Próximos passos (em ordem de risco)
1. **Responder às 3 perguntas** e validar o modelo de status e a regra de SLA com 2–3 analistas, usando sinistros reais anonimizados. Se isso estiver errado, todo o resto fica errado.
2. Definir o contrato `GET /sinistros` (OpenAPI) e gerar fixtures. Front e API podem andar em paralelo.
3. Construir a lista com fixtures: filtros no URL, ordenação por SLA e todos os estados da §1.5. Testar no navegador em 1280 px e 1920 px, e a versão em cartões em 375 px.
4. API: `domain/status.ts` e `sla.ts` com testes de tabela primeiro, depois repositório e rotas.
5. Painel lateral, atribuição em lote e histórico.
6. Visões salvas personalizadas (as fixas resolvem o começo).
