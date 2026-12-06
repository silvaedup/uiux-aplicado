# Análise de código existente e refatoração segura

## 1. Ferramenta
```bash
python3 scripts/analyze_dependencies.py <pasta-src> [--depth 1] [--rules regras.json] [--format md|json|mermaid]
```
Resolve imports relativos e aliases simples de JS/TS (ignorando strings e comentários) e imports de Python (via `ast`), agrega por módulo (subpasta de `<pasta-src>` na profundidade escolhida) e informa: ciclos (componentes fortemente conectados, com uma aresta de exemplo para quebrar), acoplamento aferente/eferente e instabilidade por módulo, violações das regras de camada, arquivos com mais dependências e diagrama Mermaid. Limitações declaradas na saída: imports dinâmicos calculados, injeção de dependência, acoplamento por banco/fila/HTTP e aliases não configurados não aparecem.

Exemplo de regras (`regras.json`):
```json
{ "layers": ["presentation", "application", "domain", "infrastructure"],
  "allowed": { "presentation": ["application", "domain"], "application": ["domain"], "infrastructure": ["domain", "application"], "domain": [] },
  "module_layer": { "ui": "presentation", "casos-de-uso": "application", "dominio": "domain", "db": "infrastructure" } }
```

## 2. Interpretar
- **Ciclo** entre módulos: módulos não podem ser entendidos, testados ou extraídos separadamente. Quebre invertendo a dependência (interface no módulo de dentro), movendo o conceito compartilhado para o dono certo, ou trocando chamada por evento.
- **Instabilidade** I = Ce/(Ca+Ce): módulos muito usados (Ca alto) devem ser estáveis (mudam pouco, dependem de pouco). Domínio estável, interface instável.
- **Violação de camada**: domínio importando banco/HTTP/framework; UI acessando banco.
- **Arquivo/função grande**: sinal para investigar coesão (várias responsabilidades? muitos motivos para mudar?), não regra de corte por número de linhas.

## 3. Princípios aplicados com moderação
- **SOLID** como heurísticas de mudança: responsabilidade única = um motivo para mudar; aberto/fechado onde há variação real; dependa de abstrações na fronteira com infraestrutura.
- **Clean/Hexagonal**: regras de negócio sem depender de framework, banco ou UI — onde há regra. CRUD sem regra não precisa de 4 camadas.
- **DDD tático** em domínio complexo: agregados protegem invariantes; linguagem ubíqua nos nomes; contextos com modelos próprios.
- **Nomes**: pelo domínio (`CalculadoraDePremio`), não genéricos (`utils`, `helpers`, `common`) — salvo utilitário de fato genérico.
- **Bibliotecas**: prefira solução madura a reinventar (retry, validação, datas), mas só adicione dependência com justificativa (manutenção, tamanho, licença, segurança) e se o projeto ainda não tiver uma equivalente.
- Evite abstração prematura: a segunda duplicação ensina mais que a primeira.

## 4. Refatoração segura
1. Testes de caracterização do comportamento atual (incluindo o "errado" que outros dependem), antes de mudar.
2. Passos pequenos, cada um verde e commitado; refatoração separada de mudança de comportamento.
3. Mecânicas: extrair função/módulo, mover, introduzir interface, branch by abstraction, strangler fig para trocas grandes.
4. Regras de arquitetura viram teste (dependency-cruiser, eslint-plugin-boundaries, ArchUnit, import-linter) quando o projeto aceitar a ferramenta; senão, `analyze_dependencies.py --rules` no CI.

## 5. Legado
Mapeie fluxos críticos e dados antes do código; encontre os pontos de mudança frequente (histórico do git: arquivos mais alterados × mais complexos); priorize ali. Reescrita total só com justificativa forte e plano de convivência.
