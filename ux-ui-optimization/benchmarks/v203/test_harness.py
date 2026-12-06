"""Tests run locally without Claude or credentials."""
import importlib.util,json,tempfile,unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('ux_bench',Path(__file__).with_name('run.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class HarnessTest(unittest.TestCase):
 def test_reads_only_on_success(self):
  pfx='/tmp/proj/.claude/skills/ux-ui-web-completo/'
  ev=[{'type':'assistant','message':{'content':[{'type':'tool_use','id':'1','name':'Skill','input':{'skill':'ux-ui-web-completo'}},{'type':'tool_use','id':'2','name':'Read','input':{'file_path':pfx+'references/a.md'}},{'type':'tool_use','id':'3','name':'Read','input':{'file_path':pfx+'references/b.md'}},{'type':'tool_use','id':'4','name':'Grep','input':{'pattern':pfx+'references/c.md'}}]}},
      {'type':'user','message':{'content':[{'type':'tool_result','tool_use_id':'1','content':'loaded'},{'type':'tool_result','tool_use_id':'2','content':'ok'},{'type':'tool_result','tool_use_id':'3','is_error':True,'content':'missing'}]}}, {'type':'result','subtype':'success','total_cost_usd':0.1}]
  with tempfile.TemporaryDirectory() as t:
   p=Path(t)/'x.jsonl';p.write_text('\n'.join(map(json.dumps,ev)));r=m.parse_events(p)
   self.assertTrue(r['skill_invoked']);self.assertEqual(r['skill_reads'],['references/a.md']);self.assertEqual(r['attempted_reads'],['references/a.md','references/b.md']);self.assertEqual(r['tool_calls'],4)
 def test_variants_have_expected_artifacts(self):
  with tempfile.TemporaryDirectory() as t:
   base=m.SKILLS['D'];before=m.manifest(base);v=m.variants(base,Path(t));self.assertEqual(m.manifest(base),before)
   self.assertEqual([x.name for x in (v['R']/'references').rglob('*.md')],['tools.md']);self.assertTrue((v['R']/'scripts/search_knowledge.py').exists())
   self.assertFalse((v['T']/'scripts/search_knowledge.py').exists());self.assertTrue((v['T']/'assets/patterns/money.mjs').exists());self.assertTrue((v['T']/'references/architecture/workflow.md').exists())
   self.assertFalse((v['K']/'scripts/search_knowledge.py').exists());self.assertTrue((v['K']/'scripts/contrast_check.py').exists());self.assertTrue((v['K']/'knowledge/colors.jsonl').exists())
   for g in ['V','P']:self.assertNotEqual(m.manifest(v[g])['sha256'],before['sha256'])
 def test_snapshot_hash_and_ignore(self):
  with tempfile.TemporaryDirectory() as t:
   root=Path(t)/'source';root.mkdir();(root/'SKILL.md').write_text('test');(root/'evals').mkdir();(root/'evals/answer.txt').write_text('secret-answer');dest=Path(t)/'dest'
   old=m.install(root,dest);self.assertEqual(old,m.manifest(root));self.assertFalse((dest/'evals').exists());(dest/'SKILL.md').write_text('changed');self.assertNotEqual(old,m.manifest(dest))
 def test_activation_cases_and_negatives(self):
  c=m.load_cases('activation');self.assertEqual(len(c),28);self.assertEqual(sum(x['trigger'] for x in c),16)
 def test_metrics_not_conflated(self):
  r=m.route_score({'expect_refs':['workflow','patterns|operations']},{'skill_reads':['references/architecture/workflow.md','references/architecture/operations.md','references/testing/verification.md']});self.assertEqual(r['hits'],2);self.assertEqual(r['total'],2);self.assertEqual(r['unlisted'],['verification'])
  rr=[{'group':'D','valid':True,'trigger':True,'invoked':True,'cost':.1,'routing':r},{'group':'D','valid':True,'trigger':True,'invoked':False,'cost':.2,'routing':r},{'group':'D','valid':True,'trigger':False,'invoked':True,'cost':.1,'routing':r}];s=m.summarize(rr)['D'];self.assertEqual(s['activation']['recall'],.5);self.assertEqual(s['activation']['precision'],.5);self.assertEqual(s['reference_recall_conditional'],1)
if __name__=='__main__':unittest.main()
