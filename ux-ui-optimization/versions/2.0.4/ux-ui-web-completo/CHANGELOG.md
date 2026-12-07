# Changelog

## 2.0.4 — 2026-12-06 (candidata)
Correções da verificação independente da 2.0.3 com navegador (`reviews/2.0.3/VERIFICACAO.md` no workspace).
- **App de referência:** a segunda exclusão seguida era perdida em silêncio. O foco no aviso pausava/retomava o
  prazo e a lista era reconstruída entre `mousedown` e `mouseup`, destruindo o botão clicado. `render()` agora só
  reconstrói a lista quando os itens visíveis mudam. Verificador: 2 checagens críticas voltam a passar.
- **Verificador (`gastos-checks.cjs`):** depois de cada ação, espera o DOM ficar estável (250 ms sem mutação, até
  2 s) antes de ler. Lia na hora e reprovava apps com gravação assíncrona (3 falsos negativos na 2.0.3).
  Espera por estabilidade, não "até passar", para não aprovar checks negativos antes da gravação.
  Recalibrado nos 5 apps de controle (`benchmarks/verifier-calibration-2.0.4/`).
- **Testes de várias abas:** os 2 testes que simulavam abas usavam `singleWriter: true`, o que anulava o cenário.
  Agora cada aba tem sua instância com lock compartilhado; novo teste de recusa sem lock; novo
  `tests/multi-tab.test.mjs` com duas abas reais no Chromium (exclusão + cadastro simultâneos, desfazer,
  exclusões simultâneas, exclusões seguidas com aviso focado). O 3º teste falha na 2.0.3 e passa na 2.0.4.
- Módulos `money.mjs` e `deferred-delete.mjs` e o SKILL.md: sem mudança em relação à 2.0.3.

## 2.0.3 — 2026-12-06 (candidata)
- Núcleo e descrição compactados, roteamento de backend explícito, auditoria proporcional ao risco. Entregáveis mínimos preservados.
- Parser: espaços internos e fração incompleta rejeitados; formatação exata até MAX_SAFE_INTEGER de centavos; validação de cada parcela.
- Exclusão: confirmações por ID, restauração parcial visível, operação vinculada ao tombstone, expurgo padrão desligado, Web Locks para escritores cooperativos, armazenamento inválido não sobrescrito.
- Busca: sinônimos únicos, cliente genérico não é tenant, expansão deduplicada, corte de relevância opcional.
- Fixture autocontido usa os mesmos módulos; testes de regressão e protocolo de avaliação separados.
- Benchmarks de Claude Code e revisão humana pendentes; não implica superioridade nem redução real de custo.

## 2.0.2 — 2026-12-04
### Corrigido (revisão adversarial independente)
- **Perda de dados** em `deferred-delete.mjs`: se `softDelete` fosse lento e falhasse depois do prazo, o expurgo
  apagava o item mesmo assim. Agora só itens com exclusão lógica confirmada são expurgados, dentro da fila.
- **Perda de dados** em `localStorageStore.purgeExpired`: apagava todas as exclusões lógicas, inclusive o desfazer
  de outra aba. Agora respeita `retentionMs` (padrão 7 dias).
- `undo` informava sucesso quando a restauração não afetava nenhum item; agora lança erro (falha visível).
- `parseMoney`: aceitava "R$R$10", "10R$", "--10" e "-R$-10"; `maxCents` inválido não era rejeitado.
- SKILL.md: "leia sempre a referência mapeada" contradizia "Rápido: sem referências"; leitura obrigatória agora
  vale para Completo/Profundo.
- `a11y_static_audit.py`: detecta `<input type=image>` sem alt e `role=button` (e similares) sem `tabindex`.
- Testes: `node --test` 27/27, `pytest` 40/40.

## 2.0.1 — 2026-12-04
### Corrigido (encontrado no benchmark)
- A 2.0.0 ficou abaixo da 1.x em 3 de 7 casos porque os entregáveis obrigatórios (ADR, suposições, estados,
  registro de decisões) estavam só nas referências, e o modelo às vezes não as lia (traces: `wc -l` e nenhuma
  leitura). Adicionada "Entrega mínima" por modo no SKILL.md e instrução para ler a referência mapeada.

## 2.0.0 — 2026-12-04
Reestruturação completa a partir da 1.x (preservada em `ux-ui-optimization/original/`).

### Corrigido (defeitos comprovados na 1.x)
- Exclusão por índice com desfazer apagava o registro errado em exclusões consecutivas (perda de dados) e falhava em silêncio no último item. Agora: ids estáveis, exclusão lógica, lote com relógio único, fila serializada, expurgo por retenção. `assets/patterns/deferred-delete.mjs` + 11 testes.
- Orientação de confirmar exclusão em `pagehide`/`keepalive` removida (não confiável).
- `parseValor` aceitava "1.500" como 1,5, "1e3", "0xFF" e "12.34,56". Substituído por `parseMoney` com contrato explícito, centavos inteiros e 8 testes (inclui propriedade e mutação).
- `verificar.py` saía 0 com falhas e quebrava no app original; substituído por `gastos-checks.cjs` (PASS/FAIL/ERROR/SKIP, níveis, saída 0/1/2, JSON).
- Pausar o desfazer duas vezes encurtava o prazo; pausa agora é idempotente.

### Removido (regras arbitrárias)
5–8 mudanças, 4–6 cores, elemento-assinatura obrigatório, mobile-first sempre, só SVG, 150–300 ms universal, dois layouts obrigatórios, monólito modular padrão, limites de 500/300 linhas.

### Adicionado
- SKILL.md roteador: modos A/B/C combináveis, profundidade Rápido/Completo/Profundo por risco, registro, mapa de carregamento.
- 29 referências modulares (o texto original desta entrada dizia 27, contagem errada) (WCAG 2.2 classificado em normativo/suficiente/recomendação, frameworks, arquitetura, multi-tenant, segurança, desempenho, pesquisa).
- Scripts: `search_knowledge.py`, `contrast_check.py`, `a11y_static_audit.py`, `browser_audit.cjs`, `analyze_dependencies.py`, `validate_skill.py`; base `knowledge/` (67 entradas).
- Templates PRODUCT, DESIGN, AUDIT, ADR, ARCHITECTURE. Avisos de terceiros e licenças.
