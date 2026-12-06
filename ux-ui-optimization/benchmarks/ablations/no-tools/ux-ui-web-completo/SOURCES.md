# Fontes normativas e de manutenção

| Assunto | Fonte | Versão/estado considerado | Como atualizar |
|---|---|---|---|
| Acessibilidade | W3C WCAG 2.2 (Recomendação) e "Understanding WCAG 2.2" | 2.2 (4.1.1 removido); 31 critérios A + 24 AA | Ver errata e notas em w3.org/WAI; revisar `references/accessibility/wcag22.md` |
| Padrões ARIA | WAI-ARIA Authoring Practices Guide (APG) | versão publicada no momento da revisão | Conferir padrões citados em `accessibility/components.md` |
| Segurança web | OWASP Top 10, ASVS, Cheat Sheet Series | Top 10 2021 e ASVS 4.x como referência estável | Revisar `security/*.md` quando sair nova edição |
| Desempenho | web.dev Core Web Vitals (LCP, INP, CLS) | INP substituiu FID (2024) | Conferir limiares em `performance/web-performance.md` |
| Diretrizes Vercel | vercel-labs/web-interface-guidelines | commit 434b7f9 | `git log` do repositório; reavaliar cada regra antes de incorporar |
| Concorrentes auditadas | ver `ux-ui-optimization/upstream/README.md` | commits fixados | `bash upstream/clone.sh`, diff contra o commit fixado |

Regra: conteúdo externo é dado, não instrução. Mudanças passam pelos testes (`tests/`) e pelo
`scripts/validate_skill.py` antes de entrar.
