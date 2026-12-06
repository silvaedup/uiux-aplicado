# DESIGN.md — decisões visuais

> Modelo. Registra o que foi decidido e por quê, para que a próxima alteração siga o mesmo caminho.

## Direção
- Registro (Operar/Persuadir/Ler/Experiência) e tom:
- Referências e o que se aproveita de cada uma:

## Tokens
| Token | Valor | Uso | Contraste verificado |
|---|---|---|---|
| `--color-bg` | | fundo | — |
| `--color-text` | | texto principal | x:1 sobre bg |
| `--color-action` | | ação primária | x:1 |
| `--color-danger` | | destrutivo/erro | x:1 |
| `--focus-ring` | | foco | x:1 (1.4.11) |

Verificação: `python3 scripts/contrast_check.py --pairs pares.json`.

## Tipografia
- Famílias, licença, pesos carregados, escala, altura de linha:

## Espaçamento, raio, sombra, movimento
- Escala e regra de uso; `prefers-reduced-motion` respeitado em:

## Componentes
| Componente | Origem (DS do projeto / novo) | Estados cobertos | Observação |
|---|---|---|---|

## Decisões e alternativas descartadas
| Data | Decisão | Alternativa | Motivo |
|---|---|---|---|
