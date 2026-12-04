# 0001. Painel de sinistros: módulo por negócio e filtragem no servidor

Data: 2026-12-04 · Status: proposta

## Contexto

A equipe precisa de um painel interno para acompanhar os sinistros abertos: lista com filtros (status, ramo, responsável, prazo, busca) e visões salvas ("Meus", "Da equipe", "Prazo vencendo", "Sem responsável").

Suposições a confirmar:
- Equipe pequena (1 a 4 devs) e um único app interno. Ainda não há stack definida no repositório.
- Volume: de centenas a dezenas de milhares de sinistros abertos ao mesmo tempo.
- Dados pessoais (nome, CPF, telefone) → LGPD: acesso por perfil e trilha de auditoria.
- Login corporativo (SSO/OIDC) disponível.

Requisitos não funcionais: lista responde em < 500 ms (p95) com filtros combinados; filtros compartilháveis por link; só quem tem permissão vê dados pessoais completos.

## Opções consideradas

### Onde filtrar

| Critério | A. Carregar tudo e filtrar no front | B. Filtrar e paginar na API |
|---|---|---|
| Complexidade | baixa no começo | média (query builder, índices) |
| Escalabilidade | quebra a partir de poucos milhares de linhas | cresce com índices |
| LGPD | envia dados de todos os sinistros ao navegador | envia só a página visível |
| Contagens das abas | grátis | endpoint de resumo |
| Mudar depois | reescrita | — |

### Como organizar o código

| Critério | A. Por tipo técnico (`controllers/`, `services/`, `components/`) | B. Por contexto de negócio (`sinistros/`, `apolices/`…) |
|---|---|---|
| Começo | familiar | familiar após uma semana |
| Achar o código de uma feature | espalhado em 4–5 pastas | numa pasta |
| Extrair serviço no futuro | difícil | o módulo já é a fronteira |

## Decisão

1. **Filtragem, ordenação e paginação na API** (opção B).
2. **Monólito modular organizado por contexto de negócio**, em front e API. Sem microsserviço.
3. A API devolve o status já com o **rótulo e a categoria de quem age**; o front não duplica regra de negócio.

### API (`/api/v1`)

```
GET  /sinistros                 lista paginada
     ?visao=meus|equipe|prazo_vencendo|sem_responsavel
     &status=em_analise,aguard_docs   (múltiplos, vírgula)
     &ramo=auto,residencial
     &responsavel=<id>|me
     &prazo=vencido|ate_2_dias
     &aberto_de=2026-11-01&aberto_ate=2026-11-30
     &q=SIN-2026-08812 | nº apólice | CPF
     &ordenar=prazo|-valor_estimado|-atualizado_em
     &pagina=1&por_pagina=50          (máx. 100)
GET  /sinistros/resumo          contagem por visão e por status (abas e filtros)
GET  /sinistros/{id}            detalhe (CPF completo só com permissão; acesso auditado)
POST /sinistros/{id}/transicoes {"para":"aguard_docs","motivo":"..."}  muda status
PATCH /sinistros/{id}           {"responsavel_id": "..."}               reatribui
GET  /sinistros/exportacao.csv  mesmos filtros da lista, com limite e auditoria
```

Resposta da lista:

```json
{
  "itens": [{
    "id": "c1f…", "numero": "SIN-2026-08812",
    "segurado": {"nome": "Maria Souza", "cpf_mascarado": "***.456.789-**"},
    "ramo": "auto",
    "status": {"codigo": "aguard_docs", "rotulo": "Aguardando documentos", "quem_age": "segurado"},
    "responsavel": {"id": "u42", "nome": "Ana Lima"},
    "prazo": {"vence_em": "2026-12-06T18:00:00-03:00", "consumido": 0.78},
    "valor_estimado": "18450.00",
    "atualizado_em": "2026-12-03T14:12:00-03:00"
  }],
  "total": 184, "pagina": 1, "por_pagina": 50
}
```

- Paginação por **offset** com total: lista interna, usuário pula páginas e quer saber "1–50 de 184". Trocar por cursor se o gatilho abaixo disparar.
- Valores monetários como **string decimal**, nunca float.
- Erros no formato **RFC 9457** (`application/problem+json`), com `errors` por parâmetro em 400 (ex.: `status` com valor desconhecido).
- Mudança de status é **transição** validada por máquina de estados no domínio (não `PATCH status` livre); retorna 409 se a transição não é permitida a partir do status atual.
- `POST /transicoes` aceita `Idempotency-Key` para clique duplo/retry.

### Dados

- `sinistro(id, numero UNIQUE, apolice_id, segurado_id, ramo, status, responsavel_id, aberto_em, prazo_vence_em, valor_estimado NUMERIC(14,2), atualizado_em)`
- `sinistro_evento(id, sinistro_id, tipo, de_status, para_status, autor_id, motivo, criado_em)`: histórico e auditoria; nunca apagar.
- `auditoria_acesso(usuario_id, sinistro_id, acao, criado_em)`: quem viu dados pessoais.
- Índices para as consultas reais:
  - `(responsavel_id, status, prazo_vence_em)` → "Meus", ordenado por prazo
  - `(status, prazo_vence_em)` → "Da equipe" e "Prazo vencendo"
  - índice parcial `WHERE responsavel_id IS NULL AND status <> 'encerrado'` → "Sem responsável"
  - `numero` e `apolice.numero` únicos; CPF buscado por hash, não por `LIKE`.

### Estrutura de pastas

API (camadas dentro do módulo; dependências apontam para `dominio/`):

```
api/src/
  modulos/
    sinistros/
      http/            rotas, validação de query (schema), mapeamento p/ JSON
      aplicacao/       casos de uso: listarSinistros, resumo, transicionarStatus, reatribuir
      dominio/         Sinistro, StatusSinistro + transicoes permitidas, regra de prazo
      infra/           repositorio SQL, query builder dos filtros
      sinistros.test/  testes de caso de uso e de rota
    apolices/          (só o que sinistros precisa ler, via interface)
  compartilhado/
    auth/              SSO, perfis (analista, supervisor, leitura), checagem por rota
    erros/             problem+json
    auditoria/
```

Front (feature folder; `ui/` não conhece sinistro):

```
web/src/
  features/
    sinistros/
      api/             cliente tipado: listar(filtros), resumo(), detalhe(id)
      filtros/         parse/serialize da URL ⇄ objeto Filtros (função pura, testada)
      componentes/     TabelaSinistros, BarraFiltros, ChipsFiltros, BadgeStatus, ReguaPrazo
      paginas/         ListaSinistrosPage, DetalheSinistroPage
      hooks/           useSinistros(filtros) → {dados, carregando, erro, recarregar}
  ui/                  Botão, Select multi, Tabela base, Estado vazio, Erro, Esqueleto
  lib/                 formatarMoeda, formatarPrazo, http (trata problem+json)
```

Regras de import: `features/*` pode usar `ui/` e `lib/`; `ui/` não importa de `features/`; uma feature não importa o interior de outra. Aplicar com regra de lint (ex.: `eslint-plugin-boundaries` ou `import/no-restricted-paths`).

## Consequências

- Mais fácil: achar e mudar tudo de "sinistros" num lugar; testar filtros como funções puras; links compartilháveis; dados pessoais saem do servidor só sob demanda.
- Mais difícil: cada filtro novo exige parâmetro, validação e às vezes índice na API.
- Riscos: contagens do `/resumo` podem ficar caras com volume alto; filtros combinados demais fogem dos índices.

## Gatilho para revisitar

- p95 da lista acima de 500 ms ou mais de ~200 mil sinistros abertos → cursor, contagem aproximada ou réplica de leitura/busca dedicada.
- Segunda equipe trabalhando só em sinistros, ou ritmo de deploy próprio → avaliar extrair o módulo como serviço.
- Atualização em tempo real virar requisito (ex.: fila de triagem disputada) → SSE/websocket no lugar de recarregar.
