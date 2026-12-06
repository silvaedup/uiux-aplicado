#!/usr/bin/env python3
"""Benchmark v2.0.3. Padrão: dry-run sem chamar Claude. Ver PROTOCOLO.md.
Uso: python run.py --suite quality --groups B,C,D --only erro-formulario-confuso,arquitetura-corretora
"""
from __future__ import annotations
import argparse, datetime, hashlib, json, os, random, re, shutil, subprocess, sys, tempfile, uuid, math
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
SKILL='ux-ui-web-completo'
SKILLS={'B':ROOT/'original/extracted'/SKILL,'C':ROOT/'versions/2.0.2'/SKILL,'D':ROOT/'versions/2.0.3'/SKILL}
COMPETITORS={
 'E01':ROOT/'competitors/01-frontend-design/source/skills/frontend-design',
 'E02':ROOT/'competitors/02-ui-ux-pro-max/source/.claude/skills/ui-ux-pro-max',
 'E05':ROOT/'competitors/05-ux-heuristics/source/ux-heuristics',
 'E06':ROOT/'competitors/06-system-design-kwp/source/engineering/skills/system-design',
 'E07':ROOT/'competitors/07-architecture-designer/source/plugin/skills/architecture-designer',
 'E08':ROOT/'competitors/08-software-architecture/source/skills/software-architecture',
 'E10':ROOT/'competitors/10-senior-architect/source/engineering-team/skills/senior-architect',
}
VARIANTS={'R':'no-refs','T':'no-tools','K':'no-bm25','V':'no-visual-audit','P':'no-risk-routing'}
# Exclui soluções e testes, não conhecimento operacional. Mesma regra para todas as versões.
IGNORE={'.git','evals','tests','node_modules','__pycache__','.pytest_cache','README.md','CHANGELOG.md'}

def dump(path,obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def files(root):
    if not root.is_dir(): raise ValueError(f'Pasta ausente: {root}')
    result=[]
    for p in sorted(root.rglob('*')):
        rel=p.relative_to(root)
        if any(x in IGNORE for x in rel.parts): continue
        if p.is_symlink(): raise ValueError(f'Symlink não permitido: {p}')
        if p.is_file(): result.append((rel,p))
    return result

def manifest(root):
    rows={rel.as_posix():sha(p) for rel,p in files(root)}
    return {'files':rows,'sha256':hashlib.sha256(json.dumps(rows,sort_keys=True,separators=(',',':')).encode()).hexdigest()}

def install(src,dest):
    for rel,p in files(src):
        dst=dest/rel; dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dst)
    return manifest(dest)

def variants(base, dest):
    """Ablate one mechanism per arm; remove stale pointers and preserve remaining modules."""
    for group,name in VARIANTS.items():
        root=dest/group/SKILL
        install(base,root)
        p=root/'SKILL.md';s=p.read_text(encoding='utf-8')
        if group=='R':
            # Remove specialized reference content, NOT tools, knowledge, templates, or assets.
            for f in (root/'references').rglob('*.md'):
                if f.name!='tools.md': f.unlink()
            # Replace route lines rather than create file-not-found confound.
            a=s.index('## Rotas'); b=s.index('## Regras invariáveis')
            s=s[:a]+'''## Rotas\nNeste braço, referências especializadas estão desativadas. Use o núcleo, os templates, exemplos de código e a base local conforme necessário. Para opções concretas, use `scripts/search_knowledge.py` com categoria e até 5 resultados. Ferramentas opcionais: `references/testing/tools.md`.\n\n'''+s[b:]
            # remaining templates/notices may mention removed paths historically; don't leave operational pointers
            for f in root.rglob('*.md'):
                if f==p: continue
                t=f.read_text(encoding='utf-8');t=re.sub(r'references/(?!testing/tools\.md)[\w./<>|\\-]+\.md','[referência especializada desativada]',t);f.write_text(t,encoding='utf-8')
        elif group in ('T','K'):
            targets=([f.name for f in (root/'scripts').iterdir() if f.is_file()] if group=='T' else ['search_knowledge.py'])
            for x in targets: (root/'scripts'/x).unlink()
            # Keep the surrounding guidance, not the command to a missing file.
            def clean(t):
                for x in targets:
                    t=re.sub(r'`[^`\n]*scripts/'+re.escape(x)+r'[^`\n]*`','[ferramenta desativada; use verificação ou busca manual]',t)
                    t=t.replace('scripts/'+x,'[ferramenta desativada]')
                return t
            s=clean(s)
            for f in root.rglob('*.md'):
                if f!=p: f.write_text(clean(f.read_text(encoding='utf-8')),encoding='utf-8')
            s += '\nNeste braço, '+('scripts da skill estão desativados; ' if group=='T' else 'BM25 está desativado; ')+ 'use mecanismos nativos do projeto, verificação manual e busca por categoria nos arquivos de knowledge. Não tente abrir scripts removidos.\n'
        elif group=='V':
            # UI can still be implemented and independently graded. Only agent-side visual audit is disabled.
            s += '\nNeste braço, não use navegador ou auditoria renderizada por iniciativa da skill. Preserve testes funcionais, de dados e acessibilidade estática; registre visual como não verificado. Esta restrição não se aplica ao avaliador externo.\n'
        elif group=='P':
            s += '\nNeste braço, substitua a triagem adaptativa de profundidade por Completo para toda tarefa, com todos os testes críticos pertinentes preservados. Não rebaixe dinheiro, segurança ou integridade de dados; aplique sempre a verificação Completo, incluindo navegador se houver UI.\n'
        p.write_text(s,encoding='utf-8')
        # Validate direct pointers in entry point; remaining docs preserve historical names where not executable.
        for target in re.findall(r'`((?:references|scripts)/[^`\s]+)`',s):
            if '<' in target:
                m=re.search(r'<([^>]+)>',target);paths=[target[:m.start()]+v+target[m.end():] for v in m.group(1).split('|')]
            else: paths=[target]
            if any(not (root/x).exists() for x in paths): raise ValueError(f'Ponteiro quebrado em {group}: {target}')
        dump(dest/group/'manifest.json',manifest(root))
    return {g:dest/g/SKILL for g in VARIANTS}

def skill_name(src):
    if not src:return SKILL
    text=(src/'SKILL.md').read_text(encoding='utf-8')
    fm=text.split('---',2)
    match=re.search(r'^name:\s*([a-z0-9-]+)\s*$',fm[1],re.M) if len(fm)==3 else None
    if not match:raise ValueError(f'Nome de skill inválido: {src}')
    return match.group(1)

def safe_source(rel):
    p=ROOT/rel
    if not p.resolve().is_relative_to(ROOT.resolve()) or p.is_symlink() or not p.is_file(): raise ValueError(f'Fixture inválida: {rel}')
    return p

def load_cases(suite, custom=None):
    if custom:
        p=Path(custom); raw=p.read_text(encoding='utf-8'); data=[json.loads(l) for l in raw.splitlines() if l.strip()] if p.suffix=='.jsonl' else json.loads(raw)
        if isinstance(data,dict): data=data['cases']
    elif suite=='activation':
        p=SKILLS['D']/'evals/activation/cases.jsonl'; data=[json.loads(l) for l in p.read_text(encoding='utf-8').splitlines() if l.strip()]
        data+=json.loads((HERE/'activation_extra.json').read_text(encoding='utf-8'))['cases']
    else:
        data=[]
        for file in ('cases.json','cases_holdout.json'):
            data+=json.loads((ROOT/'benchmarks/harness'/file).read_text(encoding='utf-8'))['cases']
    if not isinstance(data,list) or not data: raise ValueError('Casos vazios')
    ids=[c['id'] for c in data]
    if len(ids)!=len(set(ids)) or any(not re.fullmatch(r'[A-Za-z0-9_-]+',i) for i in ids): raise ValueError('IDs repetidos ou inválidos')
    for c in data:
        if not isinstance(c.get('prompt'),str) or not c['prompt'].strip(): raise ValueError('Prompt vazio')
        if suite=='activation' and not isinstance(c.get('trigger'),bool): raise ValueError('Caso de ativação sem trigger booleano')
        for f in c.get('files',[]): safe_source(f)
    return data

def parse_events(path,skill_name=SKILL):
    calls={};confirmed=[];attempts=[];init=None;result=None;bad_lines=0
    for line in path.read_text(encoding='utf-8',errors='replace').splitlines():
        try: e=json.loads(line)
        except json.JSONDecodeError: bad_lines+=1;continue
        if e.get('type')=='system' and e.get('subtype')=='init': init=e
        if e.get('type')=='result': result=e
        for c in (e.get('message') or {}).get('content',[]) if isinstance((e.get('message') or {}).get('content',[]),list) else []:
            if c.get('type')=='tool_use':
                calls[c.get('id')]=c;attempts.append(c.get('name'))
            elif c.get('type')=='tool_result' and not c.get('is_error',False):
                call=calls.get(c.get('tool_use_id'))
                if call: confirmed.append(call)
    def invoked(xs):
        return any(x.get('name')=='Skill' and skill_name in str((x.get('input') or {}).get('skill','')) for x in xs)
    def refs(xs):
        paths=set()
        for x in xs:
            if x.get('name')!='Read': continue
            p=str((x.get('input') or {}).get('file_path','')).replace('\\','/')
            marker=f'.claude/skills/{skill_name}/'
            if marker in p:
                rel=p.split(marker,1)[1]
                if rel.startswith(('references/','knowledge/')): paths.add(rel)
        return sorted(paths)
    return {'init':init,'result':result,'tool_calls':len(attempts),'tools':{x:attempts.count(x) for x in set(attempts)},'skill_invoked':invoked(confirmed),'skill_attempted':invoked(calls.values()),'skill_reads':refs(confirmed),'attempted_reads':refs(calls.values()),'unpaired_tool_calls':len(calls)-len({x.get('id') for x in confirmed}), 'bad_json_lines':bad_lines,'final_text':(result or {}).get('result','')}

def route_score(case,metrics):
    expected=case.get('expect_refs',[])
    observed={Path(x).stem for x in metrics['skill_reads']}
    groups=[set(x.split('|')) for x in expected]
    # Overlapping groups can cause double-counting if labeled poorly; external authors must avoid overlap.
    hits=sum(bool(g&observed) for g in groups)
    relevant=set().union(*groups) if groups else set()
    return {'expected':expected,'observed':sorted(observed),'hits':hits,'total':len(expected),'unlisted':sorted(observed-relevant),'precision_proxy':len(observed&relevant)/len(observed) if observed else None,'recall':hits/len(groups) if groups else None}

def summarize(rows):
    out={}
    for g in sorted({r['group'] for r in rows}):
        rr=[r for r in rows if r['group']==g and r['valid']]
        act=[r for r in rr if 'trigger' in r]
        tp=sum(r['trigger'] and r['invoked'] for r in act);fn=sum(r['trigger'] and not r['invoked'] for r in act)
        fp=sum(not r['trigger'] and r['invoked'] for r in act);tn=sum(not r['trigger'] and not r['invoked'] for r in act)
        costs=[r['cost'] for r in rr if r['cost'] is not None]
        applicable=[r['routing'] for r in act if r['trigger'] and r['invoked'] and r['routing']['total'] and g in ('C','D')]
        h=sum(x['hits'] for x in applicable);n=sum(x['total'] for x in applicable)
        out[g]={'valid':len(rr),'invalid':sum(r['group']==g and not r['valid'] for r in rows),'cost_mean':sum(costs)/len(costs) if costs else None,'cost_total_valid':sum(costs),'activation':{'tp':tp,'fn':fn,'fp':fp,'tn':tn,'precision':tp/(tp+fp) if tp+fp else None,'recall':tp/(tp+fn) if tp+fn else None,'f1':2*tp/(2*tp+fp+fn) if 2*tp+fp+fn else None},'reference_hits':h,'reference_total':n,'reference_recall_conditional':h/n if n else None}
    return out

def snapshot_output(work,out):
    out.mkdir()
    for p in work.rglob('*'):
        rel=p.relative_to(work)
        if any(x.startswith('.') or x=='node_modules' for x in rel.parts) or p.is_symlink(): continue
        if p.is_file() and p.stat().st_size<=5_000_000:
            t=out/rel;t.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,t)

def one(case,g,rep,src,runroot,a,cli_version,cap):
    rid=f'{case["id"]}__{g}__r{rep}__{uuid.uuid4().hex[:8]}'
    out=runroot/'runs'/rid;out.mkdir(parents=True)
    with tempfile.TemporaryDirectory(prefix='ux-bench-') as temp:
        work=Path(temp)/'project';work.mkdir();conf=Path(temp)/'config';conf.mkdir()
        # Authentication: dedicated API credentials in environment, or explicitly supplied isolated profile directory.
        if a.auth_template:
            for f in Path(a.auth_template).iterdir():
                if f.is_symlink() or f.name not in {'.credentials.json','.claude.json'}: continue
                if f.is_file(): shutil.copy2(f,conf/f.name)
        env={k:v for k,v in os.environ.items() if not k.startswith('CLAUDE_CODE_SESSION') and k not in {'CLAUDE_CONFIG_DIR','CLAUDECODE'}}
        env['CLAUDE_CONFIG_DIR']=str(conf)
        fixtures={}
        for rel in case.get('files',[]):
            p=safe_source(rel);d=work/p.name
            if d.exists(): raise ValueError('Fixtures com basename repetido')
            shutil.copy2(p,d);fixtures[p.name]=sha(d)
        name=skill_name(src)
        dest=work/'.claude/skills'/name
        installed=install(src,dest) if src else None
        if src and installed!=manifest(src): raise ValueError('Skill instalada diverge do snapshot')
        tools=['Read','Glob','Grep','Skill']+(['Write','Edit'] if a.suite=='quality' else [])
        if a.allow_bash_in_disposable_vm and a.suite=='quality':tools+=['Bash']
        turns=min(int(case.get('max_turns',a.max_turns)),a.max_turns)
        cmd=[a.cli,'-p',case['prompt'],'--model',a.model,'--output-format','stream-json','--verbose','--max-turns',str(turns),'--max-budget-usd',str(cap),'--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--restricted','--tools',','.join(tools),'--allowedTools',','.join(tools),'--no-session-persistence','--permission-mode','acceptEdits']
        meta={'run_id':rid,'case':case['id'],'group':g,'rep':rep,'skill_sha256':(installed or {}).get('sha256'),'skill_files':(installed or {}).get('files',{}),'fixtures':fixtures,'prompt_sha256':hashlib.sha256(case['prompt'].encode()).hexdigest(),'model_requested':a.model,'cli_version':cli_version,'tools':tools,'max_turns':turns,'cap_estimated_usd':cap,'restricted':True,'bash_vm_attestation':a.allow_bash_in_disposable_vm}
        dump(out/'meta.json',meta)
        exit_code=None;err=''
        try:
            with (out/'events.jsonl').open('w',encoding='utf-8') as fh:
                p=subprocess.run(cmd,cwd=work,env=env,stdout=fh,stderr=subprocess.PIPE,text=True,timeout=a.timeout)
            exit_code=p.returncode;err=p.stderr[-3000:]
        except (subprocess.TimeoutExpired,OSError) as e: err=type(e).__name__+': '+str(e)[:500]
        (out/'events.jsonl').touch();m=parse_events(out/'events.jsonl',name)
        # Detect model/CLI drift and changes to skill during the run. Never infer zero cost on failure.
        r=m['result'] or {};cost=r.get('total_cost_usd');init=m['init'] or {}
        actual_model=init.get('model');reported_cli=init.get('claude_code_version')
        drift=actual_model!=a.model or not reported_cli or reported_cli not in cli_version
        changed=(manifest(dest)!=installed if src and dest.exists() else bool(src))
        init_skills=init.get('skills');discovery_ok=isinstance(init_skills,list) and ((name in init_skills)==bool(src))
        valid=(exit_code==0 and bool(r) and not r.get('is_error') and r.get('subtype')=='success' and isinstance(cost,(int,float)) and not isinstance(cost,bool) and math.isfinite(cost) and cost>=0 and not drift and not changed and discovery_ok and m['bad_json_lines']==0)
        # Do not collect configuration/credentials or skill source from working directory.
        snapshot_output(work,out/'files');meta.update(exit_code=exit_code,stderr_tail=err,valid=valid,actual_model=actual_model,reported_cli=reported_cli,skill_changed=changed,discovery_ok=discovery_ok);dump(out/'meta.json',meta);dump(out/'metrics.json',m)
        row={'run_id':rid,'case':case['id'],'group':g,'rep':rep,'valid':valid,'cost':cost if isinstance(cost,(int,float)) else None,'invoked':m['skill_invoked'],'attempted':m['skill_attempted'],'routing':route_score(case,m),'duration_ms':r.get('duration_ms'),'usage':r.get('usage'),'tool_calls':m['tool_calls'],'skill_sha256':meta['skill_sha256'],'exit_code':exit_code}
        if a.suite=='activation':row['trigger']=case['trigger']
        return row

def main(argv=None):
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--suite',choices=['quality','activation'],default='quality');ap.add_argument('--groups',default='B,C,D');ap.add_argument('--only');ap.add_argument('--cases-file');ap.add_argument('--reps',type=int,default=1);ap.add_argument('--seed',type=int,default=203)
    ap.add_argument('--budget',type=float,default=1.0,help='limite estimado por execução');ap.add_argument('--total-cap',type=float,default=6.0);ap.add_argument('--max-turns',type=int,default=24);ap.add_argument('--timeout',type=int,default=600);ap.add_argument('--execute',action='store_true');ap.add_argument('--model');ap.add_argument('--cli',default='claude');ap.add_argument('--auth-template');ap.add_argument('--allow-bash-in-disposable-vm',action='store_true');ap.add_argument('--out',type=Path,default=HERE/'new_runs');ap.add_argument('--extra-skill',action='append',default=[],metavar='GRUPO=PASTA',help='skill externa já preparada, auditada e licenciada; sem executar instaladores')
    a=ap.parse_args(argv)
    if not(1<=a.reps<=20 and 1<=a.max_turns<=100 and a.timeout>0 and 0<a.budget<=a.total_cap and math.isfinite(a.total_cap)):ap.error('reps, turnos, timeout ou orçamento inválido')
    extra={}
    for item in a.extra_skill:
        if '=' not in item:ap.error('use GRUPO=PASTA')
        g,d=item.split('=',1)
        if not re.fullmatch(r'E[0-9]{2}',g) or g in extra or g in COMPETITORS:ap.error('grupo extra deve ser E## sem colisão')
        extra[g]=Path(d).resolve()
    groups=a.groups.split(','); allowed={'A',*SKILLS,*VARIANTS,*COMPETITORS,*extra}
    if not groups or len(set(groups))!=len(groups) or not set(groups)<=allowed:ap.error('grupos inválidos')
    cases=load_cases(a.suite,a.cases_file)
    if a.only:
        want=set(a.only.split(','));cases=[c for c in cases if c['id'] in want]
        if {c['id'] for c in cases}!=want:ap.error('casos não encontrados')
    if not cases:ap.error('sem casos')
    plan=[(c,g,r) for c in cases for g in groups for r in range(1,a.reps+1)];random.Random(a.seed).shuffle(plan)
    print(f'Plano: {len(plan)} execuções sequenciais, teto estimado/run US$ {a.budget:.2f}, soma dos tetos US$ {len(plan)*a.budget:.2f}, teto acumulado US$ {a.total_cap:.2f}; custos podem exceder estimativas. Sem juiz automático.')
    for c,g,r in plan:print(f'{c["id"]} {g} r{r}')
    if not a.execute:return 0
    if not a.model or a.model in ('sonnet','opus','haiku','fable','default'):ap.error('fixe o identificador completo do modelo')
    if len(plan)*a.budget>a.total_cap:ap.error('soma de tetos excede o orçamento; reduza o piloto ou aprove um teto maior')
    if not shutil.which(a.cli):ap.error('Claude CLI indisponível')
    if a.auth_template and not Path(a.auth_template).is_dir():ap.error('perfil de autenticação dedicado não encontrado')
    if not a.auth_template and not os.environ.get('ANTHROPIC_API_KEY'):ap.error('use credencial de teste via ambiente ou --auth-template dedicado (nunca perfil pessoal)')
    # Preflight CLI flags without sending prompts. Restricted mode is required for isolation of built-in file tools.
    with tempfile.TemporaryDirectory(prefix='ux-preflight-') as conf:
        env={**os.environ,'CLAUDE_CONFIG_DIR':conf};helpout=subprocess.run([a.cli,'--help'],env=env,capture_output=True,text=True,timeout=30)
        version=subprocess.run([a.cli,'--version'],env=env,capture_output=True,text=True,timeout=30)
    required=['--restricted','--tools','--strict-mcp-config','--max-budget-usd','--model','--no-session-persistence']
    if helpout.returncode or version.returncode or any(x not in helpout.stdout for x in required):ap.error('CLI sem flags requeridas; não execute sem isolamento')
    version=version.stdout.strip();runroot=a.out/f'{datetime.datetime.now(datetime.timezone.utc):%Y%m%dT%H%M%S}-{uuid.uuid4().hex[:6]}';runroot.mkdir(parents=True)
    srcs={**SKILLS,**COMPETITORS,**extra}
    if any(g in VARIANTS for g in groups):srcs.update(variants(SKILLS['D'],runroot/'variants'))
    # freeze sources for all runs; prevents in-place changes and version-mixing.
    frozen={}
    for g in groups:
        if g!='A':
            d=runroot/'snapshots'/g/skill_name(srcs[g]);install(srcs[g],d);frozen[g]=d
    dump(runroot/'plan.json',{'suite':a.suite,'model':a.model,'cli_version':version,'seed':a.seed,'max_budget_per_run':a.budget,'total_cap':a.total_cap,'groups':groups,'plan':[{'case':c['id'],'group':g,'rep':r} for c,g,r in plan],'cases':cases,'hashes':{g:manifest(p)['sha256'] for g,p in frozen.items()}})
    rows=[];spent=0
    for c,g,r in plan:
        if spent+a.budget>a.total_cap:print('Parado: não há orçamento restante para outro teto por execução.');break
        row=one(c,g,r,frozen.get(g),runroot,a,version,a.budget);rows.append(row)
        if row['cost'] is not None:spent+=row['cost']
        dump(runroot/'rows.json',rows);dump(runroot/'summary.json',{'estimated_spend_all_known':spent,'groups':summarize(rows),'planned':len(plan),'completed':len(rows)})
        print(json.dumps(row,ensure_ascii=False),flush=True)
        if not row['valid']:print('Parado na primeira execução inválida; investigue antes de consumir mais cota.');return 1
    return 0 if len(rows)==len(plan) else 1

if __name__=='__main__':sys.exit(main())
