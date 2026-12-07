# ux-ui-web-completo 2.0.4 (candidata)

Skill do Claude Code para **melhorar**, **projetar** e **arquitetar** produtos web com evidência.
Um único ponto de entrada (`SKILL.md`) faz a triagem e carrega só as referências necessárias.

| Modo | Quando | Saída típica |
|---|---|---|
| A. Aplicar | Já existe código e o pedido é melhorar, corrigir ou auditar | Código alterado + tabela *mudança, princípio, arquivo:linha, verificação, status* |
| B. Projetar | Tela, fluxo, componente ou página nova | Plano visual → HTML/CSS/componentes → crítica renderizada → `DESIGN.md` |
| C. Arquitetar | Módulos, camadas, dados, API, tenancy, tecnologia | Requisitos → opções com trade-off → desenho → ADR com gatilho de revisão |

Profundidade **Rápido / Completo / Profundo** é escolhida pelo **risco** (dinheiro, exclusão no
servidor, dados pessoais, multi-tenant, migração sobem o nível), não pelo tamanho do pedido.

## Instalação

Por projeto (recomendado; não altera nada global):
```bash
mkdir -p .claude/skills
unzip ux-ui-web-completo-2.0.4.zip -d .claude/skills/
```
Para todos os projetos do seu usuário, copie para `~/.claude/skills/ux-ui-web-completo/` (decisão sua).
Requisitos opcionais: Python 3.9+ (scripts `.py`, só biblioteca padrão; PyYAML é usado se existir),
Node 18+ e Playwright já instalado no projeto (só para `browser_audit.cjs`). Nada é instalado pela skill.

## Exemplos de pedidos

| Pedido | Modo · profundidade | O que a skill carrega |
|---|---|---|
| "o botão cinza da tela de login tem pouco contraste" | A · Rápido | só o SKILL.md; `contrast_check.py` |
| "minha mãe não entende o erro do app de gastos, arruma" | A · Completo | `forms-states-copy.md` + framework detectado |
| "troca o confirm() de excluir por desfazer" (dado local) | A · Completo | `destructive-actions.md` |
| "exclusão de apólices no servidor com desfazer" | A · Profundo | `destructive-actions.md`, `api-integration.md`, `appsec-architecture.md` |
| "landing page para clínica veterinária" | B · Completo | `art-direction.md`, `critique.md` |
| "dashboard financeiro com filtros" | B · Completo/Profundo | `data-heavy-ui.md`, `money-and-numbers.md` |
| "como estruturo o sistema da corretora? somos 2 devs" | C · Completo | `architecture/workflow.md` |
| "SaaS multi-tenant para escritórios de contabilidade" | C · Profundo | `workflow.md`, `saas-multitenancy.md`, `appsec-architecture.md` |
| "melhora a tela do painel e organiza os módulos da API" | A+C | referências dos dois modos, nesta ordem |

Não aciona (por desenho): dúvidas teóricas curtas, scripts de infraestrutura, SQL isolado, tradução.

## Ferramentas

```bash
python3 scripts/search_knowledge.py "tabela com filtros para back-office" --limit 3
python3 scripts/contrast_check.py "#767676" "#ffffff"            # 4.54:1 PASS
python3 scripts/a11y_static_audit.py pagina.html                  # 0 sem erros, 1 com erros
node    scripts/browser_audit.cjs pagina.html --viewports 320,768,1280
python3 scripts/analyze_dependencies.py src --format md --strict  # ciclos e camadas
python3 scripts/validate_skill.py                                 # estrutura desta skill
```
Todos têm `--help`, saída `--json` e código de saída 0 (ok) / 1 (achados) / 2 (erro de uso).
Limites declarados em cada cabeçalho: auditorias automáticas não provam conformidade WCAG.

## Estrutura

```
SKILL.md                 roteador (triagem, mapa de carregamento, regras, modos)
references/              30 arquivos por tema, carregados sob demanda
assets/patterns/         money.mjs (entrada monetária), deferred-delete.mjs (exclusão com desfazer)
knowledge/               base pesquisável (67 entradas): componentes, padrões, paletas verificadas, tipografia, arquitetura
scripts/                 ferramentas determinísticas (stdlib)
templates/               PRODUCT, DESIGN, AUDIT, ADR, ARCHITECTURE
tests/                   pytest + node --test
evals/                   casos de avaliação e soluções de referência (não necessários para usar a skill)
licenses/, THIRD_PARTY_NOTICES.md, SOURCES.md, CHANGELOG.md
```

## Testes

```bash
python3 -m pytest -q tests/                 # scripts Python (43 testes no workspace)
node --test tests/*.test.mjs                # padrões JS + browser_audit (40 testes, 3 deles com duas abas reais; UI exige navegador)
python3 scripts/validate_skill.py --strict  # estrutura
node evals/functional/gastos-checks.cjs evals/functional/melhora-ux-geral/referencia/gastos.html --suite all
```

## Atualização e manutenção

- Fontes normativas e como revisá-las: `SOURCES.md`. Concorrentes auditadas: commits fixados em `ux-ui-optimization/upstream/README.md`.
- Toda mudança: rode os testes e `validate_skill.py --strict`; atualize `CHANGELOG.md`.
- Nova referência: crie em `references/<tema>/`, adicione a linha no mapa do SKILL.md (o validador acusa órfãs e links quebrados).
- Nova entrada da base: uma linha JSON em `knowledge/*.jsonl` (campos `id`, `category`, `title`); paletas precisam passar no `contrast_check.py` (há teste para isso).
- Mudou SKILL.md ou descrição? Rode as evals de ativação (`benchmarks/v203/run.py --suite activation`) antes de publicar.

## Contribuição

Regras: nada de regra numérica sem fonte ou justificativa; conteúdo de terceiros só com licença compatível
e registro em `THIRD_PARTY_NOTICES.md`; scripts sem dependências externas, somente leitura, com testes
positivos e negativos; nenhuma eval pode depender de arquivo instalado com a skill (evita contaminação).

## Rollback

A versão 1.x original está preservada byte a byte em `ux-ui-optimization/original/` (SHA-256 em
`original/inventory.tsv`). Para voltar: renomeie a pasta `.claude/skills/ux-ui-web-completo/` para um backup fora de `.claude/skills/` e descompacte
`original/8fa955b6-ux-ui-web-completo.zip` no mesmo lugar. Nenhum dado de projeto é alterado pela troca.

## Licença

A 1.x não declarava licença; a decisão de licença desta versão cabe ao proprietário. Trechos adaptados
de terceiros seguem as licenças originais (MIT e Apache-2.0) listadas em `THIRD_PARTY_NOTICES.md`.

## Alterações da 2.0.4
Corrige a 2.0.3 a partir de uma verificação com navegador (`ux-ui-optimization/reviews/2.0.3/`): a segunda
exclusão seguida se perdia em silêncio no app de referência; o verificador lia a tela antes da gravação
assíncrona terminar; os testes de várias abas declaravam escritor único. Ver CHANGELOG.

## Alterações e limites da 2.0.3
Núcleo compacto, ativação de arquitetura explícita e verificação proporcional ao risco. Expurgo imediato desativado por padrão; o adaptador demonstrativo usa operação por ID e Web Locks (todos os escritores devem cooperar). Não é uma biblioteca de persistência de produção. A revisão humana dos padrões críticos e a validação de navegador em ambiente autorizado permanecem necessárias. Parser definitivo rejeita espaços internos e valores incompletos.

A redução de bytes é medida, não é uma medição de custo real. Não há benchmark de Claude Code da 2.0.2 ou 2.0.3 neste pacote. O workspace de desenvolvimento traz o protocolo e o harness de avaliação. O custo histórico +45% refere-se à 2.0.1. Não instale globalmente antes do piloto. A licença própria permanece decisão do autor; licenças e avisos de terceiros foram preservados.

Testes: `python -m pytest -q tests/` e `node --test tests/*.test.mjs`. Se Chromium não for o navegador distribuído com Playwright, defina CHROMIUM_EXECUTABLE com um executável autorizado. Se o ambiente impedir navegação, registre a falha e não afirme cobertura de UI. SKILL_SKIP_BROWSER_REASON permite repetir a suíte local indicando explicitamente o bloqueio.
