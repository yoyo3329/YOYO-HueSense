/* HueSense deterministic questionnaire engine. Pure JS; no external APIs. */
const HSEngine = (() => {
 const s=HS_SEED, opt=new Map(s.options.map(o=>[o.id,o])), term=new Map(s.terms.map(t=>[t.id,t])), pair=new Map(s.pairs.map(p=>[p.id,p]));
 const special=['unknown','no_requirement','other_text'];
 const allowed=['A','B','equal','none','unknown','skip'];
 const fail=m=>{throw new Error(m)};
 const text=v=>String(v??'').trim().slice(0,500);
 const unique=a=>[...new Set(a)];
 function normalize(raw={}){
  const selected={}, texts={}, aPriority=raw.aPriority||[], bPriority=raw.bPriority||[];
  if(!Array.isArray(aPriority)||!Array.isArray(bPriority)) fail('排序格式錯誤');
  for(const q of s.questions){
   if(['rank','priority'].includes(q.type))continue;
   if(q.type==='text'){texts[q.id]=text(raw.texts?.[q.id]);continue;}
   const a=raw.selected?.[q.id]||[]; if(!Array.isArray(a)||unique(a).length!==a.length)fail(q.id+' 選項格式錯誤');
   if(a.length>q.max)fail(q.id+' 超出選擇上限');
   const os=a.map(id=>{const o=opt.get(id);if(!o||o.q!==q.id)fail(q.id+' 選項不屬於此題');return o});
   if(os.length>1&&os.some(o=>o.exclusive||special.includes(o.code)))fail(q.id+' 特殊選項不可混選');
   texts[q.id]=text(raw.texts?.[q.id]);
   if(os.some(o=>['free_text','other_text'].includes(o.code))&&!texts[q.id])fail(q.id+' 請補充文字');
   selected[q.id]=a;
  }
  const os=Object.values(selected).flat().map(id=>opt.get(id));
  const positives=unique(os.filter(o=>o.polarity==='+').map(o=>o.target));
  const negatives=unique(os.filter(o=>o.polarity==='-').map(o=>o.target));
  const bp=os.filter(o=>['BQ01','BQ11','BQ12','BQ15','BQ16','BQ17'].includes(o.q)&&!['unknown','no_requirement'].includes(o.code)).map(o=>o.id);
  if(aPriority.length>3||unique(aPriority).length!==aPriority.length||aPriority.some(id=>!positives.includes(id))||(aPriority.length&&positives.length<2))fail('A08 排序僅限至少兩個已選正向詞，最多三項');
  if(unique(bPriority).length!==bPriority.length||bPriority.some(id=>!bp.includes(id))||(bPriority.length&&bp.length<2))fail('BQ14 僅能優先已選正向需求，至少兩項才可排序');
  const ordered=[...aPriority,...positives.filter(id=>!aPriority.includes(id)).sort()];
  const targets=ordered.concat(negatives).map(id=>({...term.get(id),sourceOptions:os.filter(o=>o.target===id&&o.polarity).map(o=>o.id),rank:aPriority.includes(id)?aPriority.indexOf(id)+1:null}));
  return {selected,texts,aPriority,bPriority,targets,positiveIds:ordered,negativeIds:negatives, bPositive:bp, intensity:os.find(o=>o.code==='intensity')?.value??null};
 }
 function plan(raw){
  const ab=normalize(raw);const os=Object.values(ab.selected).flat().map(id=>opt.get(id));
  const concrete=q=>os.some(o=>o.q===q&&o.code.startsWith('choice_'));
  const prioritized=q=>ab.bPriority.some(id=>opt.get(id).q===q);
  const pos=ab.targets.filter(t=>t.polarity==='+').slice(0,3),neg=ab.targets.filter(t=>t.polarity==='-').slice(0,1);
  const active=['P01','P02','P03'];if(concrete('BQ16')||ab.intensity!==null)active.push('P04','P05','P06');if(concrete('BQ17'))active.push('P07');
  const pri=id=> ['P02','P03'].includes(id)?3+(concrete('BQ15')?1:0)+(prioritized('BQ15')?2:0):['P04','P05','P06'].includes(id)?3+(prioritized('BQ16')?2:0):id==='P07'?2+(prioritized('BQ17')?2:0):3+(['BQ01','BQ11','BQ12'].some(prioritized)?2:0);
  const ordered=active.slice().sort((a,b)=>pri(b)-pri(a)||a.localeCompare(b));
  const mk=id=>{const p=pair.get(id);let checks=[];
   if(id==='P01'){
    checks=pos.concat(neg).map(t=>({id:t.id,label:t.label,kind:'semantic',polarity:t.polarity,question:`你認為這組配色呈現「${t.label}」的程度？`}));
    for(const o of os.filter(o=>['BQ01','BQ11','BQ12','BQ13'].includes(o.q)&&o.code==='free_text'))checks.push({id:o.id,label:ab.texts[o.q],kind:'style_text',polarity:o.q==='BQ13'?'-':'+',question:`這組配色有多符合${o.q==='BQ13'?'你希望避免的':''}「${ab.texts[o.q]}」？`});
   }
   if(['P02','P03'].includes(id))for(const o of os.filter(o=>o.q==='BQ15'&&(o.code.startsWith('choice_')||o.code==='other_text'))){const label=o.code==='other_text'?ab.texts[o.q]:o.label;checks.push({id:o.id,label,kind:'atmosphere',polarity:'+',duplicateSemantic:pos.find(t=>t.label===label)?.id||null,question:`你認為這組配色呈現「${label}」的程度？`});}
   const explicit=id==='P07'?os.find(o=>o.q==='BQ17'&&o.code.startsWith('choice_')): ['P04','P05','P06'].includes(id)?os.find(o=>o.q==='BQ16'&&o.code.startsWith('choice_')):null;
   return {...p,priority:pri(id),checks,hasA:ab.positiveIds.length+ab.negativeIds.length>0||ab.intensity!==null,hasB:ab.bPositive.length>0||os.some(o=>o.q==='BQ13'&&o.code==='free_text'),stylePrompt:explicit?`哪一組更符合你描述的「${explicit.label}」？`:'哪一組配色更符合你描述的品牌風格？',intensityTarget:id==='P01'?ab.intensity:null,emotion:id==='P01'};
  };
  return {version:s.version,ab,trials:ordered.map(mk),deferredTargets:ab.targets.filter(t=>!pos.concat(neg).some(u=>u.id===t.id)),mk};
 }
 function followups(pl,responses){
  const out=[]; const get=id=>responses[id]?.preference;
  if(['A','B'].includes(get('P03')))out.push(pl.mk('P08'));
  if(['A','B'].includes(get('P02')))out.push(pl.mk('P09'));
  if(pl.trials.some(t=>['preference','psych','style'].some(k=>['none','unknown'].includes(responses[t.id]?.[k]))))out.push(pl.mk('P10'));
  return out;
 }
 function validateResponse(t,r){
  if(!r||!Array.isArray(r.order)||r.order.length!==2||unique(r.order).length!==2||!r.order.includes(t.a)||!r.order.includes(t.b))fail(t.id+' 缺少有效呈現順序');
  const out={order:r.order.slice()};for(const k of ['perception','preference','psych','style']){let v=r[k]||'skip';if(!allowed.includes(v))fail(t.id+' 回答無效');out[k]=v;}
  const scalar=(v,min,max)=>{if(v===null||v===undefined||v===''||v==='unknown'||v==='skip')return null;const n=Number(v);if(!Number.isInteger(n)||n<min||n>max)fail('評分超出範圍');return n;};
  out.checks={};for(const c of t.checks){const v=r.checks?.[c.id]||{};out.checks[c.id]={A:scalar(v.A,1,7),B:scalar(v.B,1,7)};}
  out.intensity={A:null,B:null};if(t.intensityTarget!==null)for(const k of ['A','B'])out.intensity[k]=scalar(r.intensity?.[k],0,4);
  out.emotion={};if(t.emotion)for(const k of ['A','B']){const e=r.emotion?.[k]||{};out.emotion[k]={preV:scalar(e.preV,1,9),postV:scalar(e.postV,1,9),preA:scalar(e.preA,1,9),postA:scalar(e.postA,1,9)};}
  return out;
 }
 const dir=v=>v==='A'?-1:v==='B'?1:v==='equal'?0:null;
 function finish(raw,answers){
  const pl=plan(raw), clean={};for(const t of pl.trials)if(answers[t.id])clean[t.id]=validateResponse(t,answers[t.id]);
  if(pl.trials.some(t=>!clean[t.id]))fail('請完成首輪（可選略過）');
  const follow=followups(pl,clean);for(const t of follow)if(answers[t.id])clean[t.id]=validateResponse(t,answers[t.id]);
  const all=pl.trials.concat(follow);const calibration=all.map(t=>{const r=clean[t.id];const prior=t.id==='P08'?'P03':t.id==='P09'?'P02':null;const d=r?dir(r.preference):null,pd=prior?dir(clean[prior]?.preference):null;return {pair:t.id,axis:t.axis,kind:t.kind,order:r?.order||null,preference:r?.preference||'unanswered',psych:r?.psych||'unanswered',style:r?.style||'unanswered',personalDirection:d,psychDirection:t.hasA?dir(r?.psych):null,styleDirection:t.hasB?dir(r?.style):null,conflict:r&&['A','B'].includes(r.preference)&&['A','B'].includes(r.psych)?r.preference!==r.psych:null,consistency:prior&&Math.abs(d??0)===1&&Math.abs(pd??0)===1?(d===pd?'same':'different'):null,checks:t.checks.map(c=>{const v=r?.checks[c.id]||{};return {...c,A:v.A??null,B:v.B??null,delta:v.A!=null&&v.B!=null?v.B-v.A:null};}),intensity:t.intensityTarget===null?null:{target:t.intensityTarget,A:r?.intensity.A??null,B:r?.intensity.B??null,deltaA:r?.intensity.A!=null?r.intensity.A-t.intensityTarget:null,deltaB:r?.intensity.B!=null?r.intensity.B-t.intensityTarget:null},emotion:Object.fromEntries(Object.entries(r?.emotion||{}).map(([side,e])=>[side,{...e,deltaV:e.preV!=null&&e.postV!=null?e.postV-e.preV:null,deltaA:e.preA!=null&&e.postA!=null?e.postA-e.preA:null}])),use:t.kind==='保留驗證'?'validation_only':t.kind==='追問備用'?'exploration_only':'local_observation'};});
  // Collect only directly selected/accepted candidates; no cross-pair scoring from local directions.
  const candidateIds=unique(pl.trials.flatMap(t=>{const r=clean[t.id];if(r.psych==='none'||r.style==='none')return [];return ['psych','style','preference'].flatMap(k=>r[k]==='A'?[t.a]:r[k]==='B'?[t.b]:r[k]==='equal'?[t.a,t.b]:[]);}));
  return {version:s.version,ab:pl.ab,trials:all.map(({id,axis,kind,priority,checks})=>({id,axis,kind,priority,checks})),responses:clean,calibration,candidateIds,deferredTargets:pl.deferredTargets,missingFollowups:follow.filter(t=>!clean[t.id]).map(t=>t.id)};
 }
 function shortlist(result,ratings){
  // Explicit cross-pair overall brand fit score; no inference from local comparisons.
  const ranked=[];for(const id of result.candidateIds){const v=ratings?.[id];if(v==null||v===''||v==='skip'||v==='none')continue;const n=Number(v);if(!Number.isInteger(n)||n<1||n>7)fail('品牌整體符合度須為1–7');ranked.push({id,score:n,colors:s.colors.filter(c=>c.id===id)});}
  ranked.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));const seen=new Set();return ranked.filter(r=>{const key=r.colors.map(c=>c.role+':'+c.hex+':'+c.area).join('|');if(seen.has(key))return false;seen.add(key);return true;}).slice(0,4);
 }
 return {normalize,plan,followups,validateResponse,finish,shortlist,seed:s,dir};
})();
