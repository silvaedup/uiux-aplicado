# 05 — Decisões arquiteturais da skill

Formato ADR resumido. Cada decisão tem gatilho para revisitar.

## D1 — Uma skill com roteador, não várias skills
- **Contexto:** pedidos reais misturam UX e arquitetura ("melhora a tela e organiza a API"). Várias skills
  disputariam o gatilho e duplicariam regras.
- **Decisão:** um SKILL.md com triagem (modo × profundidade × registro × stack) e mapa condição→arquivo; 27
  referências carregadas sob demanda.
- **Consequência:** SKILL.md maior que o da 1.x (4.481 tokens). Rotas comuns carregam o mesmo ou menos;
  rotas Profundo carregam mais (relatório 07).
- **Revisitar se:** a precisão de ativação cair abaixo da 1.x, ou se medições mostrarem referências do mapa
  nunca carregadas quando deveriam.

## D2 — Profundidade pelo risco
- **Decisão:** Rápido/Completo/Profundo pela consequência de erro (dinheiro, exclusão no servidor, dados
  pessoais, tenancy, migração), não pelo tamanho do pedido.
- **Revisitar se:** os casos Rápido carregarem referências desnecessárias nos traces.

## D3 — Comportamento crítico como código testado, não como texto
- **Decisão:** exclusão com desfazer e entrada monetária viram módulos sem dependência
  (`assets/patterns/*.mjs`) com testes; o texto das referências aponta para eles.
- **Motivo:** a 1.x tinha o texto certo e o exemplo errado; só teste pegaria.
- **Revisitar se:** um framework exigir variante (ex.: React Query): criar adaptador, não reescrever.

## D4 — Scripts determinísticos só com stdlib e somente leitura
- **Decisão:** Python stdlib (PyYAML opcional) e Node; Playwright usado se já existir; axe-core usado se o
  projeto já tiver. Nada instala nada. Saída `--json`, códigos 0/1/2.
- **Motivo:** reprodutibilidade e segurança (missão: não adicionar dependências sem justificativa).
- **Revisitar se:** surgir necessidade que a stdlib não cubra com precisão aceitável (ex.: parser TS completo).

## D5 — Base de conhecimento pequena e verificada, busca opcional
- **Decisão:** 67 entradas JSONL; paletas testadas (96 pares passam AA); BM25 com sinônimos bilíngues.
- **Evidência:** holdout limpo P@1 0,600 (BM25) vs 0,400 (substring): ajuda, mas erra com paráfrases;
  por isso é opcional no SKILL.md ("use quando precisar de opções concretas").
- **Revisitar se:** a base passar de ~500 entradas (considerar índice persistido) ou o P@1 de holdout cair.

## D6 — WCAG por tipo de exigência
- **Decisão:** `wcag22.md` separa normativo A/AA, técnica suficiente, recomendação, boa prática, exceção e
  preferência; 55 critérios (31 A + 24 AA; 4.1.1 removido). Nenhuma declaração de conformidade sem escopo e método.

## D7 — Avaliação: determinístico primeiro, juiz LLM cego depois
- **Decisão:** comportamento medido por código (navegador, render React, auditorias); juiz (modelo diferente
  do avaliado) só para o que é texto, com rubrica binária, sem saber o grupo; original dos graders preservado.
- **Revisitar se:** concordância do juiz em reavaliação ficar baixa (relatório 08).

## D8 — Conteúdo de terceiros
- **Decisão:** adaptar só de fontes com licença verificada (MIT, Apache-2.0), com aviso e texto da licença;
  Dwsy (licença não verificada) só como ideia; nenhum instalador externo executado.
