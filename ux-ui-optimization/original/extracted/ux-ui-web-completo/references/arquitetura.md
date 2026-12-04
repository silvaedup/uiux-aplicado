# Modo C: arquitetura de software

## 1. Enquadrar e esclarecer

Escreva uma pergunta única (ex.: "separar o módulo de sinistros em um serviço próprio?"), as restrições (tamanho da equipe, ritmo de deploy, consistência de dados, orçamento, prazo, stack atual) e quem decide.

Pergunte só o que mudaria o resultado, no máximo três coisas. Se a pessoa quer a resposta já, siga e declare as suposições no topo.

## 2. Requisitos

- **Funcionais:** o que o sistema faz, por perfil de usuário.
- **Não funcionais:** volume de usuários e dados, latência aceitável, disponibilidade, custo, segurança, auditoria (LGPD quando houver dados pessoais).
- **Restrições:** equipe, prazo, tecnologia já adotada, hospedagem.

Confirme que todos os requisitos têm resposta no desenho antes de seguir.

## 3. Analisar o que existe (se houver código)

Procure:
- Dependências circulares entre módulos (ex.: `controllers → services → repositories → controllers`). Correção: quebrar a última aresta do ciclo.
- Violação de camada (infraestrutura importando apresentação; domínio importando banco).
- Arquivos muito grandes (referência interna: mais de ~500 linhas) e classes muito grandes (~300 linhas).
- Dados compartilhados entre módulos sem dono claro.

Esses limites são heurísticas, não benchmarks do setor. Ferramentas não enxergam acoplamento em tempo de execução (banco compartilhado, cadeias de chamadas síncronas); revise isso à mão. Cada achado leva `arquivo:linha`, gravidade e correção sugerida.

## 4. Opções e trade-offs

Escreva pelo menos duas opções reais e o custo de cada uma. Compare em:

| Critério | Opção A | Opção B |
|---|---|---|
| Complexidade | | |
| Custo (infra e manutenção) | | |
| Familiaridade da equipe | | |
| Tempo até entregar | | |
| Escalabilidade | | |
| Facilidade de mudar depois | | |

Toda decisão tem trade-off. Se você não encontrou um, ainda não pensou o suficiente.

## 5. Desenho

1. **Visão geral:** componentes, fluxo de dados, onde cada dado mora. Diagrama em Mermaid ou ASCII; mostre só o que existe ou o que foi decidido.
2. **Camadas:** apresentação → aplicação → domínio ← infraestrutura. Dependências apontam para o domínio.
3. **Módulos por contexto de negócio** (ex.: Clientes, Apólices, Sinistros, Financeiro), não por tipo técnico (controllers, services). Cada módulo é dono dos seus dados.
4. **API:** recursos, verbos, formato de erro padronizado, paginação, filtros, versionamento, autenticação e autorização por perfil.
5. **Dados:** entidades, relações principais, chaves, índices para as consultas mais frequentes, histórico ou auditoria quando a regra pedir.
6. **Detalhes quando relevantes:** cache (o que, onde, por quanto tempo, como invalida), filas e eventos, jobs agendados, upload de arquivos.

## 6. Falhas, segurança e operação

- O que acontece com falha parcial? Retry com limite, idempotência nas operações repetíveis, timeouts.
- Backup e restauração testados.
- Logs, métricas e alertas mínimos (erros, latência, filas paradas).
- Segredos fora do código; menor privilégio; validação na entrada; dados pessoais protegidos.

## 7. Monólito ou microsserviços

- Equipe pequena ou domínio ainda pouco claro: **monólito modular**, com limites de módulo aplicados (pacotes separados, regras de import, testes de arquitetura).
- Extraia um serviço só quando a fronteira estiver estável e houver necessidade própria de escala, de deploy ou de equipe.
- Desenhar fronteiras de serviço antes de entender o domínio força redesenhos caros e traz a complexidade de sistemas distribuídos sem benefício.

## 8. ADR (registro de decisão)

Um arquivo por decisão em `docs/adr/NNNN-titulo.md`:

```markdown
# NNNN. Título da decisão

Data: AAAA-MM-DD · Status: proposta | aceita | substituída por NNNN

## Contexto
Problema, requisitos e restrições que forçam a decisão.

## Opções consideradas
1. Opção A: como funciona, custo, prós e contras.
2. Opção B: idem.

## Decisão
O que foi escolhido e por quê.

## Consequências
O que fica mais fácil, o que fica mais difícil, riscos assumidos.

## Gatilho para revisitar
O sinal concreto que reabriria esta decisão (ex.: "mais de 50 mil sinistros/mês" ou "segunda equipe trabalhando no módulo").
```

A decisão está fechada quando as pessoas que vão manter o sistema aceitam o ADR.

## 9. Anti-padrões

- Microsserviços para equipe pequena ou domínio pouco claro.
- Decisão sem registro escrito, revertida em silêncio depois.
- Tratar a saída de uma ferramenta como revisão de arquitetura.
- Módulos por tipo técnico em vez de por negócio.
- Tecnologia escolhida pela moda, não pelo problema e pela equipe.
- Em React, componente com dezenas de props booleanas em vez de composição.

## 10. Formato da entrega

1. Contexto, requisitos e suposições.
2. Opções com tabela de trade-offs.
3. Arquitetura recomendada com diagrama.
4. Módulos, API e modelo de dados principais.
5. Falhas, segurança e operação.
6. ADR(s) e o que revisitar quando o sistema crescer.
