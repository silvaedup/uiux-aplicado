# Ablações (gerado; não editar à mão)

Variantes da skill 2.0 para medir a contribuição de cada parte. Recriar:
```bash
rm -rf no-tools no-refs; for v in no-tools no-refs; do mkdir -p $v && cp -r ../../development/ux-ui-web-completo $v/; done
rm -rf no-tools/ux-ui-web-completo/{scripts,knowledge,assets} no-refs/ux-ui-web-completo/{references,templates}
```
- `no-tools`: sem scripts/, knowledge/ e assets/ (SKILL.md e referências intactos; citações a scripts ficam órfãs de propósito).
- `no-refs`: só SKILL.md (+ scripts, knowledge, assets); sem references/ e templates/.
Instaladas com o mesmo nome `ux-ui-web-completo` (grupos X1 = no-tools, X2 = no-refs, em `harness/cases_ext.json`).
