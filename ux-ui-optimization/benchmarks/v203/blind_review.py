#!/usr/bin/env python3
"""Prepare pacote para revisão humana cega (sem chamada externa). Uso: python blind_review.py <lote>"""
import argparse, json, re, secrets, shutil
from pathlib import Path

def sanitize(s):
    s=re.sub(r'(?i)ux-ui-web-completo(?:[- ](?:2\.0\.[0-9]|1\.x))?', '[guia]', s)
    return s

def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('lote',type=Path);x=a.parse_args();root=x.lote
    rows=json.loads((root/'rows.json').read_text(encoding='utf-8'));plan=json.loads((root/'plan.json').read_text(encoding='utf-8'));cases={c['id']:c for c in plan['cases']}
    dest=root/'blind';dest.mkdir(exist_ok=False);key={};entries=[]
    for row in rows:
        if not row['valid']:continue
        label=secrets.token_hex(6);p=dest/label;p.mkdir();source=root/'runs'/row['run_id'];m=json.loads((source/'metrics.json').read_text(encoding='utf-8'))
        (p/'pedido.md').write_text(cases[row['case']]['prompt'],encoding='utf-8');(p/'resposta.md').write_text(sanitize(m.get('final_text','')),encoding='utf-8')
        if (source/'files').is_dir():
            for f in (source/'files').rglob('*'):
                if f.is_symlink() or not f.is_file():continue
                rel=f.relative_to(source/'files');q=p/'arquivos'/rel;q.parent.mkdir(parents=True,exist_ok=True)
                if f.suffix.lower() in {'.md','.txt','.html','.css','.js','.mjs','.cjs','.ts','.tsx','.py','.json','.yaml','.yml','.vue','.svelte','.sql'}:
                    q.write_text(sanitize(f.read_text(encoding='utf-8',errors='replace')),encoding='utf-8')
                else:shutil.copy2(f,q)
        key[label]={k:row[k] for k in ('run_id','case','group','rep')};entries.append({'id':label,'case':row['case'],'score_0_100':None,'critical_fail':None,'evidence':'','reviewer':''})
    (dest/'avaliacao.json').write_text(json.dumps(entries,ensure_ascii=False,indent=2),encoding='utf-8')
    (root/'blind-key.json').write_text(json.dumps(key,ensure_ascii=False,indent=2),encoding='utf-8')
    (dest/'LEIA-ME.md').write_text('Avalie resultados por tarefa e requisitos; não premie extensão, menções a ferramentas ou artefatos não pedidos. Use os critérios congelados do caso. Registre evidências e falhas críticas; não tente adivinhar a versão. Preencha avaliacao.json. Textos podem revelar indiretamente a estratégia; não é cegamento perfeito.\n',encoding='utf-8')
    print(f'{len(entries)} respostas exportadas; compartilhe apenas blind/, não blind-key.json')
if __name__=='__main__':main()
