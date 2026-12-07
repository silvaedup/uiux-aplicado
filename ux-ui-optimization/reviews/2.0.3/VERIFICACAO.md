# Verificação independente da 2.0.3 candidata

Data: 2026-12-06. Material: `ux-ui-web-completo-2.0.3.zip` (sha256 `8c8f49c3…6e44`) e o workspace em 3 partes.
Ambiente: o mesmo de `docs/AMBIENTE.md`, com o navegador funcionando. Nenhuma chamada ao modelo; nenhuma cota gasta.
Nada da 2.0.3 foi incorporado a este repositório: aqui ficam só esta verificação e os arquivos de reprodução.

## Resultado principal
O app de referência da 2.0.3 **falha em 2 checagens críticas** do verificador comportamental. Essa suíte não pôde
rodar no ambiente do auditor (navegador bloqueado).

| Verificador | 2.0.3 como recebida | 2.0.3 + correção mínima do app + espera de 300 ms no verificador |
|---|---|---|
| `gastos-checks.cjs --suite all` | **20/25, 2 críticas** | 25/25 |

Saídas: `repro/gastos-checks-2.0.3-original.txt`, `repro/gastos-checks-2.0.3-corrigido.txt`.

### Defeito real: a segunda exclusão seguida é perdida em silêncio
Sequência (reproduzida com `repro/rastreia-clique.cjs`, que registra os eventos do navegador):
1. Excluir um item abre o aviso "Desfazer" e põe o foco nele; o `focusin` pausa o prazo e redesenha a lista inteira.
2. O `mousedown` no × de outro item tira o foco do aviso; o `focusout` retoma o prazo e redesenha a lista de novo.
3. O botão em que a pessoa clicou é destruído entre `mousedown` e `mouseup`, e o navegador não dispara `click`.

Resultado: o item não é excluído, sem nenhum aviso. Acontece com mouse real e com qualquer intervalo entre os
cliques (testado com 0, 100 e 500 ms). Não há perda de dados: o item continua gravado. Mas é exatamente a
checagem crítica "exclusões consecutivas" e uma falha silenciosa.

Correção mínima usada para confirmar a causa (`repro/correcao-minima-render.diff`): `render()` só reconstrói a
lista quando os itens visíveis mudam. Com ela, as 2 críticas passam. A correção definitiva fica com o autor;
alternativas: não redesenhar em pausar/retomar, ou reaproveitar os nós da lista.

### Falsos negativos do verificador (3 checagens)
"Desfazer restaura o item", "Aceita 1.234,56" e "separador de milhar" falham porque a 2.0.3 atualiza a tela
assincronamente (gravação com Web Locks), entre 50 e 200 ms depois do clique, e o verificador lê na hora
(`repro/tempo-de-atualizacao.cjs`). O app está correto. O verificador deveria esperar o estado esperado com
prazo, em vez de ler imediatamente (`repro/verificador-espera-300ms.diff` mostra o ajuste usado aqui; não é a
forma definitiva).

## Demais conferências
| Item do relatório da 2.0.3 | Resultado aqui |
|---|---|
| Preservação do histórico | OK: todos os arquivos do workspace 2.0.2 idênticos aos hashes de `SHA256SUMS.txt`, exceto `development/` (atualizado de propósito), `MANIFEST.md` e `PROGRESS.md`; nada removido. Bundle Git remontado das 2 partes clona no commit `6b865d9` |
| `versions/2.0.3` = ZIP 2.0.3 = `development/` | OK (fora `__pycache__`) |
| Testes Python | 43/43 no workspace; 42 + 1 pulado no ZIP isolado (depende de `original/`), como o relatório diz |
| Testes Node | 36/36 aqui (o auditor teve 34 + 2 bloqueados por navegador) |
| Testes do harness | 5/5 |
| Validador estrito | 0 erros |
| Busca BM25 | Reproduz exatamente: 90,0 / 86,7 / 60,0%. Recall@3 abaixo de P@1 no holdout 2 é legítimo: o recall é a fração das respostas corretas encontradas, e há consultas com várias |
| Testes que falham na 2.0.2 | Os 4 citados falham. Rodando as suítes inteiras da 2.0.3 contra os módulos da 2.0.2: 8 falhas, parte por API nova (lock, ID de operação), não defeito |
| Testes antigos alterados | Só ganharam opções (`allowImmediatePurge`, `singleWriter`); as expectativas não mudaram. **Mas o teste de várias abas passou a rodar com `singleWriter: true`**, o que contradiz o cenário que ele testa; a concorrência entre abas só é testada com Web Locks simulado |
| Flags do CLI no harness | `--restricted`, `--tools`, `--mcp-config`, `--strict-mcp-config` existem na versão 2.1.337 (`claude --help`). O campo `skills` do evento `init`, usado para validar a descoberta, existe. O harness recusa apelidos de modelo. Não executado |
| Credenciais no harness | `--auth-template` copia `.credentials.json` para uma pasta temporária fora do projeto, apagada no fim. A ferramenta Read do agente avaliado pode ler caminhos absolutos, então a credencial fica ao alcance durante a execução. Use credencial dedicada de teste, como o protocolo já pede |

## Situação
| Item | Status |
|---|---|
| App de referência 2.0.3 | **REPROVADO** (2 críticas; causa identificada; correção mínima demonstrada) |
| Correções de dinheiro e exclusão nos módulos | COMPROVADO pelos testes (36/36) |
| Verificador comportamental com app assíncrono | Precisa de ajuste (3 falsos negativos) |
| Concorrência real entre abas | NÃO TESTADO (só simulado) |
| Harness novo com o CLI real | NÃO TESTADO (flags conferidas pela ajuda) |

## Correção: 2.0.4 (2026-12-07)
Feita a pedido do proprietário. Módulos `money.mjs` e `deferred-delete.mjs` e o SKILL.md não mudaram.

| Mudança | Evidência |
|---|---|
| `render()` do app de referência só reconstrói a lista quando os itens visíveis mudam | Verificador: 25/25 na 2.0.4; novo teste de navegador "exclusões seguidas com o aviso focado" falha na 2.0.3 e passa na 2.0.4 |
| Verificador espera o DOM ficar estável (250 ms sem mutação, até 2 s) depois de cada ação | Calibração nos 5 apps de controle (`benchmarks/verifier-calibration-2.0.4/`): app original 5 PASS e 2 críticas, referência 1.x 2 críticas e referência 2.0.2 25/25, todos com os mesmos vereditos do verificador antigo; 2.0.3 com 23/25, só as 2 críticas reais; 2.0.4 com 25/25. **As 25 execuções arquivadas do benchmark reavaliadas: vereditos idênticos em 25/25** (`regrade.json`) |
| Testes de várias abas com lock compartilhado (sem `singleWriter`) + teste de recusa sem lock | `tests/deferred-delete.test.mjs` 22/22 |
| `tests/multi-tab.test.mjs`: 3 testes com duas abas reais no Chromium | 3/3 na 2.0.4; na 2.0.3 os 2 primeiros passam (padrão de abas correto) e o 3º falha (o defeito do clique) |

Suíte 2.0.4: pytest 43/43 (42 + 1 pulado no pacote isolado), Node 40/40, harness 5/5, validador 0, auditoria
estática do app 0. Pacote `releases/ux-ui-web-completo-2.0.4.zip`, sha256 `4cb1d508…eb3dd`.

Continua NÃO TESTADO: benchmark com Claude (custo, ativação, qualidade), revisão humana dos padrões, outros
navegadores além do Chromium.
