# 0001. Painel de sinistros como módulo de um monólito modular, lendo da base de sinistros

Data: 2026-12-04 · Status: proposta

## Contexto
A equipe precisa de um painel interno para acompanhar sinistros abertos: lista com filtros, ordenação por prazo e detalhe.
Suposições a confirmar: equipe pequena (1–4 devs), centenas a poucos milhares de sinistros abertos,
os dados de sinistro já existem num sistema/banco principal, uso só interno com login corporativo.
Há dados pessoais (segurado, CPF, placa), então LGPD, controle de acesso por perfil e auditoria de leitura do detalhe se aplicam.

## Opções consideradas
1. **Módulo `sinistros` num monólito modular (API + front), lendo da base existente (réplica de leitura ou API do sistema principal).**
   Um deploy, consulta sempre atual, menos peças. Contra: filtros dependem do esquema e dos índices da base de origem; consultas pesadas podem disputar recurso se não houver réplica.
2. **Serviço separado com projeção própria** (tabela desnormalizada alimentada por eventos ou job a cada N min).
   Filtros e índices livres, isolamento de carga. Contra: sincronização, dados atrasados, reconciliação, mais infra e mais coisa para quebrar. Hoje não há escala nem equipe que justifique.

| Critério | Opção 1 | Opção 2 |
|---|---|---|
| Complexidade | baixa | média/alta (sync, reprocessamento) |
| Custo | 1 app, 1 deploy | app + fila/job + banco próprio |
| Tempo até entregar | semanas | +2–4 semanas estimadas |
| Dados atualizados | tempo real | atraso de minutos |
| Escalabilidade de consulta | limitada pela origem | alta |
| Mudar depois | fácil: o repositório é a única peça a trocar | — |

## Decisão
Opção 1. O módulo isola o acesso a dados atrás de um `SinistroRepository`; se a origem virar gargalo, troca-se a
implementação do repositório por uma projeção (opção 2) sem mexer em rotas, casos de uso nem front.

Regras de negócio (cálculo de prazo/SLA, quais status contam como "aberto") ficam no domínio da API, nunca no front.

## Consequências
- Mais fácil: entregar rápido, um único lugar para regra de prazo, sem dado defasado.
- Mais difícil: filtros que a base de origem não indexa (ex.: busca textual por nome) podem ficar lentos. Mitigação: índices na réplica e limite de página.
- Risco: acoplamento ao esquema da base de origem, contido no repositório.

## Gatilho para revisitar
- p95 de `GET /sinistros` acima de 800 ms com índices adequados; ou
- a consulta do painel afetando o sistema principal; ou
- mais de ~50 mil sinistros abertos, ou uma segunda equipe evoluindo o módulo com ritmo de deploy próprio.
