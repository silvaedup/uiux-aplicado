# 11 — Auditoria de segurança

Escopo: a skill 2.0 (o que é instalado no projeto do usuário), os avaliadores e o harness de benchmark,
e o conteúdo de terceiros. Método: varredura por padrão (comandos abaixo) + leitura + testes de exploração.

## 1. Skill instalada
| Verificação | Comando/método | Resultado |
|---|---|---|
| Acesso à rede nos scripts | `grep -nE "urllib\|requests\|http\.client\|socket\|fetch\(\|https?://" scripts/* assets/patterns/*` | Nenhum. `browser_audit.cjs` só abre a URL/arquivo que o usuário passa |
| Execução de comandos / eval | `grep -nE "subprocess\|os\.system\|exec\(\|eval\(\|child_process\|new Function\|shell=True"` | Nenhum |
| Escrita em disco | `grep` por write/mkdir/unlink/rmtree | Só `browser_audit.cjs` grava em `--out` (padrão `./browser-audit`). Demais scripts são somente leitura |
| Segredos | regex de chaves (sk-, ghp_, AKIA, api_key=…) | Nenhum |
| Dados pessoais | regex de e-mail | Só exemplos fictícios (`nome@empresa.com.br`) |
| Dependências | — | Nenhuma obrigatória; PyYAML, Playwright e axe-core usados só se já existirem |
| Arquivos executáveis de terceiros | — | Nenhum. Conteúdo adaptado é texto (MIT/Apache-2.0) |
| Instruções que mudam configuração global | leitura do SKILL.md | Nenhuma; regra 6 trata conteúdo externo como dado |

Orientação de segurança no conteúdo: `security/frontend-security.md` (XSS, CSP, cookies, segredos no front,
dependências) e `security/appsec-architecture.md` (authn/authz, isolamento de tenant, LGPD, ameaças). O padrão
de exclusão não depende de `pagehide`/`keepalive` e persiste a exclusão lógica antes do expurgo.

## 2. Avaliadores e harness
| Achado | Severidade | Estado |
|---|---|---|
| Servidor local do `gastos-checks.cjs` caía com URI malformada (`decodeURIComponent` sem try) — página gerada podia derrubar o verificador | Média | CORRIGIDO (400 em vez de exceção) e reverificado (referência 25/25) |
| Checagem de prefixo sem separador (`ROOT=/x/files` aceitava `/x/files-outro`) | Baixa (não explorável via navegador: o parser de URL normaliza `%2e%2e`, demonstrado) | CORRIGIDO (`ROOT + path.sep`) |
| Servidor escuta só em 127.0.0.1, porta aleatória, vive só durante a verificação | — | OK |
| Execuções aninhadas do benchmark (`claude -p`) com Bash permitido **sem restrição de caminho** | Médio (inerente ao teste de agente) | PARCIALMENTE MITIGADO: diretório de trabalho fora do repositório, `--strict-mcp-config` (sem conectores), `--max-budget-usd`, sem `--dangerously-skip-permissions`, diretório apagado após cada execução. **Não havia sandbox de sistema de arquivos**: em `design-tela-nova__B__r12` o agente criou e apagou `/tmp/sintest` fora do diretório de trabalho (`rm -rf`). Sem dano, mas o isolamento era por convenção. Para repetir com segurança: contêiner descartável ou `--allowedTools` com Bash restrito |
| Varredura de contaminação | Baixo | Limitada: procura só caminhos de outras execuções/do repositório em chamadas de ferramenta; não detecta conhecimento vindo por outro canal (ex.: memória do modelo, cache) |
| Código gerado (não confiável) executado no Chromium dos avaliadores | Baixo | Páginas geradas a partir de prompts benignos; executadas sem credenciais nem cookies; contexto novo por verificação |
| Dependências dos avaliadores (react, react-dom, jsdom) | Baixo | Versões fixadas em `benchmarks/graders/package.json`, fora da skill |

## 3. Terceiros
- Nenhum instalador externo executado (Vercel: `curl` de `main` sem versão para `~/.claude/commands`; impeccable:
  binário Rust). Só os scripts da senior-architect foram executados, após leitura (stdlib, somente leitura), num fixture.
- Licenças: MIT e Apache-2.0 com textos em `licenses/`; Dwsy com licença não verificada: nenhum texto copiado.

## 4. Bloqueadores da missão (seção 14) — situação
| Bloqueador | Situação |
|---|---|
| Perda de dados / exclusão errada | Corrigido e testado na 2.0.2. Até a 2.0.1 havia 2 caminhos de perda no próprio padrão novo (achados pela revisão adversarial; relatório 04, R1–R2) |
| Vulnerabilidade | Nenhuma conhecida na skill; 2 corrigidas no avaliador |
| Vazamento de segredo | Nenhum |
| Violação de isolamento de tenant | Não aplicável a código executável; orientação em `saas-multitenancy.md` |
| Resultado falsificado | Risco de contaminação de eval encontrado e corrigido (relatório 04, N6) |
| Declaração de conformidade sem base | A skill proíbe; scripts dizem o que não provam |
| Incompatibilidade com Claude Code | `validate_skill.py` sem erros; skill acionada nos benchmarks (relatório 09) |
| Script externo inseguro | Nenhum incluído |
