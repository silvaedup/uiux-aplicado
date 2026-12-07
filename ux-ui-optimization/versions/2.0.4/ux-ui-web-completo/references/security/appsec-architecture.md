# Segurança na arquitetura: identidade, autorização, privacidade e ameaças

## 1. Autenticação
- Prefira um provedor de identidade (OIDC/OAuth 2.1: Keycloak, Auth0, Entra ID, Cognito, Supabase Auth) a autenticação caseira, **se** couber no custo e na operação. Fluxo Authorization Code + PKCE para SPA e app.
- Senhas (se próprias): Argon2id/bcrypt, verificação contra senhas vazadas, sem regras de composição arbitrárias, MFA (TOTP/WebAuthn) para perfis sensíveis.
- Sessão: expiração ociosa e absoluta; revogação; rotação de refresh token com detecção de reuso.

## 2. Autorização
| Modelo | Quando | Cuidado |
|---|---|---|
| RBAC (papéis) | Poucos perfis estáveis (corretor, analista, gerente, admin) | Explosão de papéis para exceções |
| ABAC (atributos) | Regras por atributo do recurso/usuário/contexto ("analista vê sinistros da sua região até R$ 50 mil") | Política legível e testada; motor (OPA/Cedar) ou código centralizado |
| ReBAC (relações) | Compartilhamento por relação (dono, equipe, delegado) | Consulta de grafo; Zanzibar-like só em escala |
Combine: RBAC para o grosso + regras de atributo no domínio. Centralize a decisão (função `pode(usuario, acao, recurso)`), teste-a com tabela de casos e aplique em toda rota e consulta.

## 3. Multi-tenant
Ver `references/architecture/saas-multitenancy.md`. Regra: o `tenant_id` vem da sessão autenticada, nunca do corpo ou da URL sem verificação; toda consulta filtra por tenant (Row-Level Security no PostgreSQL como rede de segurança); testes automatizados tentam acessar dado de outro tenant.

## 4. LGPD (Lei 13.709/2018) — o que muda no desenho
- **Base legal** por finalidade (execução de contrato, obrigação legal/regulatória — ex.: normas da SUSEP para seguros —, legítimo interesse, consentimento). Registre no inventário de dados (ROPA).
- **Minimização**: colete o necessário; dado sensível (saúde, biometria) só com base específica e proteção reforçada.
- **Direitos do titular** (art. 18): acesso, correção, anonimização, portabilidade, eliminação, informação sobre compartilhamento — preveja endpoints/processos e prazos.
- **Retenção**: prazo por tipo de dado e obrigação legal; expurgo ou anonimização automatizados e auditados. Conflito eliminação × obrigação de guarda: a obrigação legal prevalece pelo prazo dela (art. 16).
- **Segurança e incidentes** (art. 46–49): controles técnicos, registro, plano de resposta, comunicação à ANPD e titulares quando houver risco relevante.
- **Operadores e transferência internacional**: contratos com fornecedores de nuvem/SaaS; local dos dados.
- **RIPD** (relatório de impacto) para tratamentos de alto risco.
Não é aconselhamento jurídico: valide com o encarregado (DPO) ou jurídico.

## 5. Modelagem de ameaças (STRIDE, leve)
Para cada fluxo crítico (login, pagamento, abertura de sinistro, exportação, integração): desenhe o diagrama de fluxo de dados com fronteiras de confiança e pergunte:
| Ameaça | Pergunta | Controle típico |
|---|---|---|
| **S**poofing | Alguém pode se passar por outro usuário/sistema? | Autenticação forte, mTLS/assinatura entre serviços |
| **T**ampering | Dado pode ser alterado em trânsito ou repouso? | TLS, assinatura, validação, controle de versão |
| **R**epudiation | Alguém pode negar que fez? | Log de auditoria imutável com quem/quando/o quê |
| **I**nformation disclosure | O que vaza se X falhar? | Autorização por recurso, criptografia, mascaramento |
| **D**enial of service | O que derruba? | Limites, filas, timeouts, quotas por tenant |
| **E**levation of privilege | Como alguém ganha permissão? | Menor privilégio, checagem no servidor, revisão de papéis |
Saída: lista de ameaças com risco (probabilidade × impacto), controle, dono e status.

## 6. Segredos e chaves
Cofre com rotação; credencial por ambiente e por serviço (e por tenant quando isolamento exigir); nada em repositório (scanner de segredos no CI); criptografia em repouso com KMS; envelope encryption para dado sensível; chave por tenant quando o contrato pedir.

## 7. Auditoria
Eventos de segurança e de negócio sensível (login, mudança de permissão, exclusão, exportação, alteração de valor): quem, quando, de onde, o quê (antes/depois), tenant, id de correlação. Armazenamento append-only, retenção definida, acesso restrito.
