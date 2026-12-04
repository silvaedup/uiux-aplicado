# 03 — Matriz comparativa de competências (11 skills)

**O que esta matriz mede:** cobertura declarada no conteúdo, conferida por leitura dos arquivos nos commits
fixados. **Não mede qualidade nem resultado.** Resultado só onde houve benchmark (relatório 09).

Legenda: ● coberto com artefato verificável (script testado, teste, dado verificado) · ◐ coberto em texto ·
○ ausente · ✗ presente mas com erro verificado.

| Competência | Orig 1.x | Nova 2.0 | f-design | UUPM | Vercel | impecc. | wondelai | KWP-SD | Jeff | sickn33 | Dwsy | sr-arch |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Heurísticas de usabilidade, severidade | ◐ | ◐ | ○ | ◐ | ○ | ◐ | ◐ | ○ | ○ | ○ | ○ | ○ |
| WCAG 2.2 A/AA separada por tipo de exigência | ◐ | ◐ | ○ | ◐ | ◐ | ◐ | ✗ (4.1.1) | ○ | ○ | ○ | ○ | ○ |
| Auditoria a11y automática | ✗ (verificar.py) | ● (estática + navegador) | ○ | ○ | ○ | ● (motor próprio, não executado) | ○ | ○ | ○ | ○ | ○ | ○ |
| Contraste calculado | ○ | ● | ○ | ◐ (paletas sem verificação) | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ |
| Direção visual / anti-genérico | ◐ (regras fixas) | ◐ | ◐ | ◐ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ |
| Base pesquisável (paletas, fontes, padrões) | ○ | ● (67, BM25 avaliado) | ○ | ● (~3 mil linhas) | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| Design system / tokens | ◐ | ◐ | ◐ | ◐ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ |
| UI densa (tabelas, dashboards) | ◐ | ◐ | ○ | ◐ | ◐ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ |
| Exclusão segura / integridade de dados | ✗ (apaga errado) | ● (padrão + 14 testes; 2 caminhos de perda achados na revisão e corrigidos na 2.0.2) | ○ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| Entrada monetária pt-BR | ✗ (parser ambíguo) | ● (contrato + testes + mutação) | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| Frameworks (React, Vue, Angular, Svelte, Tailwind) | ◐ | ◐ | ○ | ◐ | ◐ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ |
| Verificação no navegador | ✗ | ● | ○ | ○ | ○ | ● | ○ | ○ | ○ | ○ | ○ | ○ |
| Pesquisa com usuários | ○ | ◐ | ○ | ○ | ○ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ |
| Desempenho web | ○ | ◐ | ○ | ◐ | ◐ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ |
| Segurança front e appsec | ○ | ◐ | ○ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ | ◐ |
| Fluxo de arquitetura + ADR | ◐ | ◐ | ○ | ○ | ○ | ○ | ○ | ◐ | ◐ | ◐ | ◐ | ◐ |
| SaaS multi-tenant | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ | ◐ | ○ | ◐ | ◐ |
| Modelagem de domínio (DDD/EventStorming) | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ◐ | ◐ | ◐ |
| Análise de dependências do código | ○ | ● (ciclos, camadas; testado) | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ✗ (0 ciclos no fixture com ciclo) |
| Evals determinísticas + ativação | ✗ (só LLM) | ● | ○ | ○ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ |
| Roteamento por risco (profundidade) | ○ | ◐ | ○ | ○ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ | ○ |

## Leitura
- A 2.0 é a única do conjunto que cobre UX **e** arquitetura num só ponto de entrada; as concorrentes são
  especialistas. Cobertura ampla não implica resultado melhor em cada especialidade: isso só o benchmark
  pode dizer, e o relatório 09 separa o que foi medido do que não foi.
- Onde a 2.0 tem ● é porque há artefato executável e testado no pacote. Onde tem ◐, o conteúdo é texto
  (revisado contra fonte normativa quando existe), sem garantia de que o modelo o aplique.
