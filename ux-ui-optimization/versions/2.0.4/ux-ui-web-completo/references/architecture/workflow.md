# Modo C: processo de decisão arquitetural

Inspirado na concisão de `system-design` (Anthropic, Apache-2.0) e no fluxo de `architecture-designer` (J. Allan, MIT). Proporcional ao risco: Rápido responde uma pergunta pontual com trade-off; Completo entrega desenho + ADR; Profundo adiciona modelagem de domínio, ameaças, operação e alternativas quantificadas.

## 1. Enquadrar
Uma pergunta ("extrair sinistros em serviço próprio?"), quem decide, prazo, o que é difícil de reverter. Pergunte só o que mudaria a resposta (até 3 itens); se a pessoa quer já, declare suposições no topo e siga.

## 2. Requisitos
- **Funcionais** por perfil (quem faz o quê).
- **Não funcionais com número**: usuários, volume de dados e crescimento, pico de requisições, latência aceitável (p95), disponibilidade (ex.: 99,5% = ~3,6 h/mês fora), RPO/RTO, retenção, auditoria, conformidade (LGPD, reguladores do setor), custo mensal tolerado.
- **Restrições**: tamanho e experiência da equipe, stack atual, hospedagem, orçamento, prazo, integrações obrigatórias.
Estime ordem de grandeza (conta de guardanapo) quando escala for argumento: 10 mil sinistros/mês ≈ 0,004 por segundo — escala raramente é o problema de uma corretora; consistência, auditoria e integrações costumam ser.

## 3. Entender o existente
Com código: `python3 scripts/analyze_dependencies.py <src> --format md` (ciclos, acoplamento, violações de camada) e `references/architecture/code-analysis.md`. Ferramenta não vê acoplamento por banco compartilhado nem cadeias síncronas em tempo de execução: confira à mão.

## 4. Opções (pelo menos duas reais)
Inclua a opção "mudar pouco" quando houver sistema existente. Compare no que importa para **estes** requisitos:

| Critério | Opção A | Opção B |
|---|---|---|
| Atende os requisitos críticos? | | |
| Complexidade operacional | | |
| Custo (infra + pessoas) | | |
| Familiaridade da equipe | | |
| Tempo até entregar | | |
| Reversibilidade | | |
| Riscos principais | | |
Sem trade-off identificado = análise incompleta. Padrões e quando usar: `references/architecture/patterns.md`.

## 5. Desenho
1. **Contexto e containers** (C4 níveis 1–2) em Mermaid; componentes só onde ajudam. Mostre o que existe ou foi decidido, não o desejável genérico.
2. **Módulos por capacidade de negócio**, cada um dono dos seus dados; dependências explícitas; domínio sem depender de infraestrutura.
3. **Dados**: entidades, relações, chaves, índices das consultas principais, histórico/auditoria, retenção, onde mora cada dado.
4. **API**: recursos, verbos, formato de erro (RFC 9457), paginação (cursor), filtros, versionamento, idempotência, autenticação/autorização por ação.
5. **Fluxos críticos**: sequência (Mermaid `sequenceDiagram`) com falhas: timeout, retry, idempotência, compensação.
6. **Segurança** (`references/security/appsec-architecture.md`) e **operação** (`references/architecture/operations.md`).
7. **Domínio complexo** (Profundo): `references/domain-modeling/eventstorming-ddd.md`.

## 6. Validar o desenho
Percorra cada requisito e aponte onde é atendido; percorra 3 cenários de falha; estime custo; liste o que fica mais difícil. O que não fecha vira risco registrado.

## 7. ADR
Um arquivo por decisão em `docs/adr/NNNN-titulo.md` (`templates/ADR.md`): contexto, opções, decisão, consequências, **gatilho para revisitar** (sinal concreto e mensurável). A decisão fecha quando quem vai manter aceita.

## 8. Entrega
1. Contexto, requisitos e suposições. 2. Opções com tabela. 3. Recomendação com diagrama. 4. Módulos, dados e API principais. 5. Falhas, segurança, operação e custo. 6. ADR(s) e o que revisitar com o crescimento. 7. Próximos passos e o que validar primeiro (o maior risco).

## 9. Anti-padrões
Escolher estilo antes dos requisitos; microsserviços para equipe pequena com domínio ainda instável; módulos por camada técnica (controllers/services) em vez de negócio; banco compartilhado entre "serviços"; decisão sem registro; tratar saída de ferramenta como revisão; regra de tamanho de arquivo como critério de arquitetura; tecnologia pela moda; resposta genérica que serviria para qualquer empresa.
