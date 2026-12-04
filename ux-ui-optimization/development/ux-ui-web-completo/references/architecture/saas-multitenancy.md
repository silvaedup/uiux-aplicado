# SaaS multi-tenant

Pergunta central: qual isolamento cada cliente precisa (contrato, regulação, risco de vazamento, desempenho, personalização) e quanto custa operá-lo?

## 1. Modelos de isolamento
| Modelo | Isolamento | Custo por cliente | Operação | Quando |
|---|---|---|---|---|
| **Banco e esquema compartilhados** (`tenant_id` em toda tabela) | Lógico | Muito baixo | 1 migração, 1 backup | Muitos clientes pequenos/médios; padrão inicial comum |
| **Esquema por tenant** (mesmo banco) | Lógico mais forte | Baixo | Migração × N esquemas; limite de objetos | Dezenas a poucas centenas de clientes com alguma personalização |
| **Banco por tenant** (mesmo servidor/cluster) | Forte em dados | Médio | Provisionamento, migração e backup por banco | Clientes que exigem isolamento ou restauração individual |
| **Infraestrutura dedicada** (silo) | Total | Alto | Frota de ambientes, versões | Grandes contas, exigência contratual/regulatória, dados sensíveis |
| **Híbrido** (pool + silo para premium) | Por nível | Variável | Dois caminhos de operação | Base mista; comum na prática |
Comece pelo mais simples que atende ao contrato e ao risco; desenhe a **camada de roteamento de tenant** para permitir mover um cliente de modelo depois.

## 2. Isolamento lógico bem feito (modelo compartilhado)
- `tenant_id` derivado do token/sessão no servidor; nunca aceito do cliente sem verificação.
- Filtro aplicado por construção (repositório/ORM com escopo obrigatório) **e** Row-Level Security no PostgreSQL (`SET app.tenant_id` por transação + política) como segunda barreira.
- Índices compostos começando por `tenant_id`; chaves únicas incluem `tenant_id`.
- Cache, filas, buscas e arquivos com o tenant na chave/caminho/índice.
- Testes automatizados de vazamento: usuário do tenant A tenta ler/alterar/listar/exportar dado de B em toda rota.
- Jobs e relatórios em lote iteram por tenant com limite (evita vizinho barulhento).

## 3. Storage, chaves e credenciais
- Arquivos: prefixo por tenant (`tenants/{id}/...`) com política de acesso; bucket por tenant quando o contrato exigir. URLs assinadas curtas.
- Criptografia: KMS com chave por tenant quando exigido (permite "crypto-shredding" na saída do cliente); credenciais de integração por tenant em cofre, nunca compartilhadas.

## 4. Ciclo de vida do tenant
- **Provisionamento automatizado** (idempotente): registro, esquema/banco se for o caso, chaves, configuração, usuário admin, dados iniciais.
- **Atualização**: migrações compatíveis (expandir → migrar → contrair) para não exigir parada; em silo, ondas com canário e versão por tenant visível.
- **Feature flags por tenant** para liberação gradual.
- **Backup e restauração**: no modelo compartilhado, restaurar **um** cliente exige exportação lógica por tenant ou restauração em ambiente paralelo + cópia seletiva — teste o procedimento; em banco por tenant é direto.
- **Saída do cliente**: exportação completa em formato aberto, eliminação comprovada após o prazo contratual/legal.

## 5. Operação
Monitoramento central com dimensão tenant (erros, latência, uso, custo); quotas e limites por plano; auditoria por tenant; suporte com acesso controlado e registrado ("break-glass").

## 6. Custo (FinOps)
Meça custo por tenant (tags, rateio de banco e computação) para precificar e decidir migração de modelo. Silo para todos costuma inviabilizar planos pequenos; pool para todos pode inviabilizar contratos grandes.

## 7. Decisão
Responda: há exigência contratual/regulatória de isolamento físico? Algum cliente precisa de restauração individual com RPO curto? Personalização de esquema? Volume desigual (um cliente 100× maior)? Equipe para operar N bancos? As respostas escolhem o modelo; registre em ADR com gatilho (ex.: "primeiro cliente com exigência de banco dedicado").
