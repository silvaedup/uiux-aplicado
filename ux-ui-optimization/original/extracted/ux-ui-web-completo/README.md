# ux-ui-web-completo

Skill para o Claude que melhora UX/UI e acessibilidade de sites e apps web, projeta telas do zero e ajuda a definir a arquitetura de software.

## O que ela faz

| Modo | Quando usar | O que entrega |
|---|---|---|
| **A. Aplicar** | Já existe código e você quer melhorar usabilidade ou acessibilidade | Auditoria com severidade (Nielsen 0–4), correções aplicadas no padrão do projeto, verificação no navegador e relatório em tabela |
| **B. Projetar** | Tela nova ou redesenho | Plano visual antes do código, todos os estados dos componentes, gate de entrega e `DESIGN.md` |
| **C. Arquitetura** | Estrutura de sistema: módulos, camadas, API, dados | Requisitos, opções com trade-offs, diagrama, modelo de dados, API e ADR com gatilho para revisitar |

Base: 10 heurísticas de Nielsen, WCAG 2.2 nível AA (conferido com a página oficial do W3C), leis de UX (Fitts, Hick, Jakob, Tesler, Doherty) e boas práticas de arquitetura (monólito modular primeiro, módulos por contexto de negócio).

## Estrutura

```
ux-ui-web-completo/
├── SKILL.md                  # instruções principais e escolha do modo
├── references/
│   ├── checklist.md          # Nielsen, WCAG 2.2 AA, leis de UX, estados, números e padrões de correção
│   ├── stacks.md             # padrões em React, Vue, Angular e com API
│   ├── design.md             # modo B: plano visual, estados, movimento e gate de entrega
│   └── arquitetura.md        # modo C: decisão, trade-offs, falhas, ADR
└── evals/                    # casos de teste
    ├── erro-formulario-confuso/
    ├── exclusao-sem-arrependimento/
    ├── melhora-ux-geral/
    │   └── referencia/       # solução de referência + verificador Playwright
    ├── react-erro-formulario/
    ├── design-tela-nova/
    ├── arquitetura-corretora/
    └── misto-painel-e-estrutura/
```

## Instalação

**Claude Code (pessoal, todos os projetos):**

```bash
git clone https://github.com/SEU-USUARIO/ux-ui-web-completo ~/.claude/skills/ux-ui-web-completo
```

**Claude Code (só um projeto):** copie a pasta para `.claude/skills/ux-ui-web-completo/` na raiz do projeto.

**Claude no navegador ou no app:** compacte a pasta em ZIP (com o `SKILL.md` dentro da pasta) e envie em **Customize > Skills > + > Upload a skill**. Requer execução de código ativada.

## Como usar

Basta pedir naturalmente, por exemplo:

- "Aplica boas práticas de UX e acessibilidade nesse formulário."
- "Quando apago um item aparece 'Tem certeza?' e mesmo assim apago errado. Melhora isso."
- "Cria uma tela de abertura de sinistro para celular."
- "Como estruturo um sistema de gestão para corretora com 2 devs?"

## Testes

Cada pasta em `evals/` tem `prompt.md` (o pedido), `case.yaml` e `graders/01-expected-output.md` (o resultado esperado) e, quando há arquivos de entrada, `files/` e `place-files.sh`.

Verificador do caso `melhora-ux-geral` (requer Python, Playwright e Chrome):

```bash
python3 evals/melhora-ux-geral/referencia/verificar.py "$(pwd)/evals/melhora-ux-geral/referencia/gastos.html"
```

Resultado da solução de referência: 23 de 23 verificações. O app original falha porque os campos não têm rótulo nem `id`.

Status: o caso `melhora-ux-geral` foi executado; os demais estão escritos e ainda não foram rodados.

## Limitações

- Não substitui teste com leitor de tela real (NVDA, VoiceOver) nem teste de usabilidade com pessoas.
- Critérios AAA aparecem só como meta opcional.
- Limites de tamanho de arquivo e acoplamento no modo C são heurísticas, não benchmarks.

## Licença

Defina a licença antes de publicar (por exemplo, MIT) e adicione o arquivo `LICENSE`.
