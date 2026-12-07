# Segurança no front-end e na API

Referências: OWASP Top 10 (2021; confira se há edição mais nova), OWASP ASVS 4.x, OWASP Cheat Sheet Series, MDN. Não faça teste invasivo em sistema real sem autorização escrita.

## 1. XSS
- Renderize dados como texto (`textContent`, interpolação do framework). Pontos perigosos: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `v-html`, `{@html}`, `[innerHTML]` com `bypassSecurityTrust*`, `href`/`src` com `javascript:`, `eval`, `new Function`, `setTimeout("string")`.
- HTML de usuário (editor rico): sanitize com biblioteca mantida (DOMPurify) no servidor e no cliente.
- URLs de usuário: permita só `http:`/`https:`/`mailto:`; `rel="noopener noreferrer"` em links externos com `target="_blank"`.
- **CSP** como defesa em profundidade: `default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`. Comece em `Content-Security-Policy-Report-Only`. Trusted Types onde suportado.

## 2. Sessão, cookies e tokens
- Cookie de sessão: `HttpOnly; Secure; SameSite=Lax` (ou `Strict`), `Path=/`, prefixo `__Host-`. Expiração e rotação após login e elevação de privilégio.
- Token em `localStorage` é lido por qualquer XSS; prefira cookie `HttpOnly` com o backend (BFF). Se SPA precisar de token, mantenha em memória e de curta duração.
- Logout invalida no servidor.

## 3. CSRF
Com cookies de sessão: `SameSite` + token anti-CSRF (padrão sincronizador ou double-submit assinado) em toda mudança de estado; nunca mude estado com GET. Verifique `Origin`/`Referer` em requisições sensíveis.

## 4. Controle de acesso (o item nº 1 do OWASP Top 10 2021)
- Toda autorização no servidor, por recurso e por ação ("este usuário pode editar **esta** apólice deste **tenant**?"). Esconder botão é UX, não segurança.
- IDs previsíveis não são proteção; IDOR é testado trocando o id na requisição.
- Ações destrutivas e restauração checam permissão e tenant (ver `references/usability/destructive-actions.md`).

## 5. Validação e injeção
- Valide no servidor com esquema (tipo, faixa, tamanho, formato, enum); rejeite campos desconhecidos (mass assignment).
- SQL só com parâmetros/ORM; sem concatenar. Cuidado com `ORDER BY`/nomes de coluna dinâmicos (lista branca).
- Upload: tipo verificado pelo conteúdo, tamanho máximo, nome gerado, armazenamento fora da raiz pública, varredura quando houver risco, URL assinada com expiração.
- SSRF em integrações que buscam URL: lista branca de destinos, bloquear rede interna.

## 6. Segredos e dados
- Nenhum segredo no bundle do front (tudo em `NEXT_PUBLIC_`/`VITE_` é público). Chaves no servidor, em cofre (Vault, Secrets Manager, Key Vault), rotacionáveis.
- Não registre dados pessoais, tokens ou senhas em logs; mascare (CPF `***.456.789-**`).
- Respostas de API devolvem só os campos necessários (sem `password_hash`, sem dados de outro tenant).

## 7. Cabeçalhos
`Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restritiva, `frame-ancestors` (no lugar de `X-Frame-Options`). CORS: origens explícitas, nunca `*` com credenciais.

## 8. Dependências
Lockfile versionado; `npm audit`/`pnpm audit`/Dependabot/Renovate; avalie manutenção e permissões antes de adicionar pacote; scripts de `postinstall` são código executado na sua máquina e no CI.

## 9. Abuso
Limite de taxa por usuário/IP/tenant em login, recuperação de senha, busca cara e exportação; mensagens de login que não revelam se o e-mail existe; MFA para perfis administrativos.
