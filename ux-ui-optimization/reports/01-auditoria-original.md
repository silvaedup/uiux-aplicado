# 01 — Auditoria da skill original (ux-ui-web-completo 1.x)

## Preservação
- Arquivo recebido: `original/8fa955b6-ux-ui-web-completo.zip`, SHA-256 em `original/zip.sha256` (bc541721…c23).
- Extraído em `original/extracted/` (38 arquivos, 67.306 bytes). SHA-256 e tamanho por arquivo em `original/inventory.tsv`.
- Nada em `original/` foi alterado depois do commit da Fase 0 (`git log -- original/` mostra um único commit).

## Ambiente de auditoria
Ubuntu 24.04 (contêiner), Python 3.13.18, Node 22.23.5, Claude Code 2.1.336, pytest 9.1.1,
Playwright 1.63 (Node, global) com Chromium em /opt/pw-browsers. Playwright para Python só num venv
descartável do scratchpad, para rodar o `verificar.py` original sem instalar nada no sistema.

## Inventário
| Parte | Conteúdo | Tamanho |
|---|---|---|
| SKILL.md | Modos A/B/C, gate de entrega, regras de estilo | 7.105 B · 1.062 palavras · 2.967 tokens (medidos) |
| references/ | arquitetura, checklist, design, stacks | 4 arquivos · 11.124 tokens (estimados por razão calibrada) |
| evals/ | 7 casos, cada um com 1 grader LLM ("The result matches this description") | — |
| scripts | `verificar.py` (Playwright Python) | — |
| fixtures | 3 cópias idênticas de `gastos.html` (md5 3766403b…) + `CadastroCliente.tsx` | — |

## Achados (todos reproduzidos; evidência em `benchmarks/repro/` e `benchmarks/phase2/`)

### Críticos — perda de dados
1. **Exclusão pelo índice do array com desfazer adiado** (`referencia/gastos.html`, função `apagar(i)` + `concluirPendentes()`):
   com uma exclusão pendente, `concluirPendentes()` remove o item e desloca os índices; o índice capturado
   pela segunda exclusão passa a apontar para outro registro. Reprodução (`repro_original_defects.cjs`):
   lista [A, B, C], excluir A e depois B → **C é apagado e B fica** (`consecutivas_storage_final: ["B"]`).
2. **Último item com outro pendente**: excluir A (pendente) e depois C → nada é excluído e não há aviso
   (falha silenciosa; `ultimo_visivel_apos_clicar_C` continua mostrando B e C).
3. **Orientação de confirmar exclusão em `pagehide` com `keepalive`**: não há garantia de entrega
   (navegador pode descartar, cota de keepalive, aba móvel congelada). Ações destrutivas não devem
   depender disso.

### Altos — correção de dados e verificação
4. **`parseValor` ambíguo** (`references/checklist.md`): "1.500" → 1,5; "1,500" → 1,5; "1e3" → 1000;
   "0xFF" → 255; "12.34,56" → 1234,56. Valor monetário gravado errado sem aviso.
5. **`verificar.py` não falha quando deveria**: imprime "22/23" e sai com código 0 (mutação documentada
   em `verificar_exitcode_mutacao.txt`); no app original (não corrigido) quebra com Timeout e traceback em
   vez de reportar FAIL (`verificar_original_no_app_original.out.txt`). Seletores acoplados às classes da
   própria referência; linha `pg.evaluate("for...")` sem efeito. A afirmação "23/23" valida a referência
   contra si mesma, não o comportamento pedido.
6. **Pausa do desfazer não idempotente**: dois eventos de pausa (hover + foco) encurtam o prazo
   (`toastRestante_apos_2s_e_hover: 3956` ms, esperado ~6000).
7. **Evals só com grader LLM** de frase única: sem verificação determinística, sem casos negativos, sem
   testes de ativação. Os próprios graders exigem as regras arbitrárias (elemento-assinatura, mobile-first,
   monólito modular, "gate de entrega marcado").

### Médios — regras sem fundamento
8. Regras numéricas ou absolutas sem fonte: 5–8 mudanças por tarefa; 4–6 cores; elemento-assinatura
   obrigatório; mobile-first sempre; ícones só SVG; 150–300 ms para toda animação; comparar sempre dois
   layouts; monólito modular como padrão; dividir arquivos por 500/300 linhas.
9. Fixture com XSS: `innerHTML` com `g.desc` interpolado (os três `gastos.html`). Os campos usam só
   placeholder (2 erros 3.3.2 no `a11y_static_audit.py`).

### Pontos fortes preservados
Modos A/B/C (mantidos e tornados combináveis), relato com tabela de mudanças, foco em erros no
formulário e em desfazer em vez de confirm(), atenção a LGPD e ADR no modo C, idioma pt-BR.

## Conclusão
A 1.x tem boas intenções de produto, mas o exemplo de referência que ensina exclusão com desfazer
**apaga o registro errado**, o parser monetário grava valores errados e o verificador não detecta
falhas. Esses três pontos são bloqueantes pelos critérios da missão e foram tratados na Fase 2 (relatório 06).
