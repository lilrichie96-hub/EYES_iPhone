/* Shared production client integration. No standing connection or periodic idle polling.
   Title is checked before every sync; public immutable facts and private metadata stay separate. */
(function(root){
 'use strict';
 const C=root.EyesLifeCore,stats={gets:0,patches:0,uploaded:0,downloaded:0},BUCKETS=[...'0123456789abcdef'].map(n=>'p'+n);
 let database,flight=null,timer=0,view=null,lastSync=0,lastError='',lastPending=0,legacyFlight=null,legacyPending=0;
 const enabled=()=>!!(root.EYES_LIFE_CLOUD_READY&&C&&root.EyesFirebase);
 const profile=()=>root.HavenDNA?.profile?.();
 const cid=()=>{try{return C.identity(profile());}catch{return null;}};
 const store=()=>database||(database=C.openLifeStore().catch(error=>{database=null;throw error;}));
 const err=(message,code)=>Object.assign(new Error(message),{code});
 const now=()=>root.EyesRoam?.now?.()||Date.now();
 async function call(method,path,body,query){
  const user=await root.EyesFirebase.session(),u=new URL(root.EyesFirebase.project+'/'+path+'.json');u.searchParams.set('auth',user.token);
  for(const[k,v]of Object.entries(query||{}))u.searchParams.set(k,JSON.stringify(v));
  const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),10000);
  try{
   const response=await fetch(u,{method,cache:'no-store',signal:ctl.signal,headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   if(!response.ok)throw err('Memories could not synchronize ('+response.status+').',response.status===401||response.status===403?'denied':'server');
   if(method==='GET')stats.gets++;else stats.patches++;return await response.json();
  }catch(error){if(error.code)throw error;throw err('Memories are waiting for a connection.','offline');}finally{clearTimeout(timeout);}
 }
 async function title(current){
  if(root.EyesExchange?.ensureLifeIdentity)await root.EyesExchange.ensureLifeIdentity();
  const user=await root.EyesFirebase.session(),own=await call('GET','exchangeV1/own/'+current);
  if(own?.uid!==user.uid)throw err('This phone no longer owns this creature. Its saved memories are kept.','ownership');
  return {user,own};
 }
 async function rememberRows(current,type,values,pending=true){
  if(!values.length)return;const db=await store();
  // New facts and their outbox marker commit together. Re-reading old history
  // does not upload the creature's entire life again on every foreground visit.
  await db.add(current,type,values,pending);
 }
 async function updateView(current){
  if(current!==cid())return;const db=await store(),rows=await db.all(current),p=profile();
  // Never replace a complete journal/phenotype with an intermediate download.
  // Once qualified, this immutable local ledger remains a usable offline view.
  if(!rows.length||!(await db.meta('ready/'+current)).ready)return;
  const events=C.merge(current,rows.filter(r=>r.type==='event').map(r=>r.value));
  const history=C.historyTree(current,rows.filter(r=>r.type==='history').map(r=>r.value));
  if(history.conflicts.length)throw err('Conflicting memories have been preserved for reconciliation.','conflict');
  view={cid:current,development:C.development(current,events,now(),p.born),tree:{...history.tree,lifeEvents:events},events,historyCount:rows.filter(r=>r.type==='history').length};
  // Only a compact public phenotype cache is synchronous; full histories stay in IndexedDB.
  try{localStorage.setItem('eyes.life.view.v1',JSON.stringify({cid:current,development:view.development}));}catch{}
  root.HavenDNA?.refreshLife?.();
 }
 async function download(current,type,bucket,key,heads,budget){
  const db=await store(),group=type+':'+(bucket||'all'),meta=await db.meta(key),old=meta.walk?.[group];
  if(!bucket&&meta.boot?.[type])return true;
  if(bucket&&!old&&meta.heads?.[group]===(heads[bucket]||null))return true;
  let walk=old||{cursor:null,heads:{...heads}};
  await db.change(key,m=>({...m,walk:{...m.walk,[group]:walk}}));
  while(budget.pages>0){
   budget.pages--;
   const query={orderBy:'$key',limitToFirst:walk.cursor?129:128};
   if(walk.cursor)query.startAt=walk.cursor;else if(bucket)query.startAt=bucket+'_';
   if(bucket)query.endAt=bucket+'_\uf8ff';
   const tree=await call('GET','lifeV1/'+current+'/'+(type==='event'?'events':'history'),undefined,query)||{};
   const keys=Object.keys(tree).sort().filter(id=>!walk.cursor||id>walk.cursor);
   const rows=keys.map(id=>{const value=tree[id];if(value.id!==id||value.cid!==current)throw err('A memory has the wrong identity.','identity');return type==='event'?C.event(value):value;});
   await rememberRows(current,type,rows,false);stats.downloaded+=rows.length;
   if(Object.keys(tree).length<(walk.cursor?129:128)||!keys.length){
    await db.change(key,m=>{
     const next={...m,walk:{...m.walk},heads:{...m.heads},boot:{...m.boot}};delete next.walk[group];
     if(bucket)next.heads[group]=walk.heads[bucket]||null;
     else{next.boot[type]=true;for(const b of BUCKETS)next.heads[type+':'+b]=walk.heads[b]||null;}
     return next;
    });return true;
   }
   walk={...walk,cursor:keys.at(-1)};await db.change(key,m=>({...m,walk:{...m.walk,[group]:walk}}));
  }
  return false;
 }
 async function ingest(current,user,tree){
  const db=await store(),plan=await C.historyPlan(profile(),user.uid,tree);
  if(plan.cid!==current||current!==cid())throw err('The active creature changed.','identity');
  await rememberRows(current,'history',plan.records);
  await db.change('audit/'+user.uid+'/'+current,()=>plan.audit);
  const tracked=await db.meta('visits/'+current),result=C.historyTree(current,plan.records),chronicle=root.EyesChronicle;
  if(chronicle){
   const model=chronicle.model(result.tree),entries=new Map(chronicle.entries(model).map(e=>[e.id,e])),events=[];
   for(const[tid,part]of Object.entries(tree.dv||{})){
    const visit=tracked[tid];if(!visit)continue;
    for(const h of Object.values(part.h||{})){
     if(h.at<visit.at-5000)continue;
     let safe;try{safe=C.publicHighlight(h);}catch{continue;}
     const data=JSON.parse(safe.d),entry=entries.get(h.i);if(!entry)continue;
     const kind=h.t==='discovery_found'?'discovery':h.t==='desktop_battle_completed'||h.t==='friendly_spar_completed'?'spar':h.t==='expedition_completed'||h.t==='shared_expedition_completed'?'explore':h.t.startsWith('social_')?'social':h.t==='activity_completed'?(data.activity==='nest'?'rest':'play'):null;
     if(!kind)continue;
     const duration=Math.min(7200,Math.max(0,data.duration_s||data.away_s||data.slept_s||(data.minutes||0)*60||(kind==='spar'?60:0)));
     events.push(C.event({id:await C.portableId(['experience',current,h.i]),cid:current,at:h.at,kind,text:entry.text,subject:data.ids?.[0]||data.activity||(kind==='spar'?'friendly-duel':''),peer:data.peer||'',duration}));
    }
   }
   await rememberRows(current,'event',events);
  }
  return plan.audit;
 }
 async function perform(opts){
  const current=cid();if(!current)return {disabled:true};const {user}=await title(current),db=await store(),key='sync/'+user.uid+'/'+current;
  const heads=await call('GET','lifeV1/'+current+'/heads')||{},budget={pages:opts.strict?160:12};let complete=true;
  for(const type of['event','history']){
   const meta=await db.meta(key);
   if(!meta.boot?.[type])complete=(await download(current,type,null,key,heads,budget))&&complete;
   else for(const bucket of BUCKETS)complete=(await download(current,type,bucket,key,heads,budget))&&complete;
  }
  let audit=await db.meta('audit/'+user.uid+'/'+current);
  if(opts.legacy&&!opts.legacyTree)opts={...opts,legacyTree:await exportLegacy(!!opts.strict)};
  if(opts.legacyTree)audit=await ingest(current,user,opts.legacyTree);
  const rows=await db.all(current),byKey=new Map(rows.map(r=>[r.type+'/'+r.value.id,r]));
  let pending=await db.meta('pending/'+current),keys=Object.keys(pending),max=opts.strict?keys.length:32;
  for(let i=0;i<Math.min(keys.length,max);i+=16){
   if(current!==cid())throw err('The active creature changed.','identity');
   const batch=keys.slice(i,Math.min(i+16,max)),body={};
   for(const item of batch){const row=byKey.get(item);if(!row)throw err('A pending memory needs storage recovery.','storage');body[(row.type==='event'?'events':'history')+'/'+row.value.id]=row.value;
    const bucket=/^p[0-9a-f]_/.test(row.value.id)?row.value.id.slice(0,2):null;if(bucket)body['heads/'+bucket]=[...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');
   }
   await call('PATCH','lifeV1/'+current,body);
   await db.change('pending/'+current,m=>{const next={...m};for(const item of batch)delete next[item];return next;});stats.uploaded+=batch.length;
  }
  pending=await db.meta('pending/'+current);lastPending=Object.keys(pending).length;lastSync=Date.now();lastError='';
  if(complete&&audit?.complete)await db.change('ready/'+current,()=>({ready:true}));
  await updateView(current);
  if(!opts.strict&&(!complete||lastPending||legacyPending))schedule(1500);
  return {cid:current,complete:complete&&!lastPending,audit,pending:lastPending};
 }
 function sync(opts={}){
  if(!enabled())return Promise.resolve({disabled:true});
  if(flight)return opts.strict?flight.then(()=>sync(opts)):flight;
  flight=perform(opts).catch(error=>{lastError=error.message;throw error;}).finally(()=>{flight=null;});return flight;
 }
 function schedule(delay=2000){clearTimeout(timer);if(enabled()&&!document.hidden)timer=setTimeout(()=>sync({legacy:true}).catch(()=>{}),delay);}
 function exportLegacy(strict=false){
  if(legacyFlight)return strict?legacyFlight.then(()=>exportLegacy(true)):legacyFlight;
  legacyFlight=(async()=>{
   const current=cid(),user=await root.EyesFirebase.session(),db=await store(),key='legacy/'+user.uid+'/'+current;
   const cached=await db.meta(key),base='expV1/'+user.uid+'/'+root.EyesExperience.ckey(root.EyesExperience.creatureId());
   const [receipts,archive,totals]=await Promise.all(['cus','arch','tot'].map(branch=>call('GET',base+'/'+branch)));
   const tree={cus:receipts||{},dv:{...cached.tree?.dv},arch:archive||{},...(totals?{tot:totals}:{})},read={...cached.read};
   const revision=tid=>String(tree.cus[tid].seen)+':'+(totals?.n||0);
   const changed=Object.keys(tree.cus).filter(tid=>!Object.hasOwn(read,tid)||read[tid]!==revision(tid));
   const recent=Object.keys(tree.cus).filter(tid=>!changed.includes(tid)&&now()-tree.cus[tid].seen<48*3600000).sort((a,b)=>tree.cus[b].seen-tree.cus[a].seen);
   const need=strict?Object.keys(tree.cus):[...changed,...recent];
   const selected=need.slice(0,strict?5000:24);
   for(let i=0;i<selected.length;i+=4){
    const batch=selected.slice(i,i+4),values=await Promise.all(batch.map(tid=>call('GET',base+'/dv/'+tid)));
    for(let n=0;n<batch.length;n++){const tid=batch[n];if(values[n])tree.dv[tid]=values[n];else delete tree.dv[tid];read[tid]=revision(tid);}
    await db.change(key,()=>({tree,read}));
   }
   for(const tid of Object.keys(tree.dv))if(!tree.cus[tid])delete tree.dv[tid];
   legacyPending=changed.filter(tid=>!selected.includes(tid)).length;
   await db.change(key,()=>({tree,read}));if(current!==cid())throw err('The active creature changed.','identity');
   return tree;
  })().finally(()=>{legacyFlight=null;});return legacyFlight;
 }
 async function trackVisit(tid,device,expectedGeneration){
  if(!enabled())return;const current=cid();if(!current)return;
  const db=await store();await db.change('visits/'+current,m=>m[tid]?m:{...m,[tid]:{at:now(),device,expectedGeneration,state:'prepared'}});
 }
 async function visitResult(tid,result){
  if(!enabled())return;const current=cid();if(!current)return;const db=await store();
  await db.change('visits/'+current,m=>{
   if(!m[tid])return m;const next={...m,[tid]:{...m[tid],state:result}};
   // A successful CAS fences all other prepared attempts at that generation.
   // Ambiguous network failures remain pending until authoritative reconciliation.
   if(result==='committed')for(const[id,visit]of Object.entries(next))if(id!==tid&&visit.state==='prepared'&&visit.expectedGeneration===next[tid].expectedGeneration)next[id]={...visit,state:'cancelled'};
   return next;
  });
 }
 async function report(kind,data){
  if(!enabled()||!['play','company'].includes(kind)||Number(data?.seconds)<45)return;
  const current=cid();if(!current)return;const at=Math.floor(now()/60000)*60000,subject=(data.acts||[]).filter(a=>typeof a==='string').sort().join(',').slice(0,96)||kind;
  const value=C.event({id:await C.portableId([current,'phone',kind,subject,at]),cid:current,at,kind:'play',text:'Played together for a while.',subject,peer:'',duration:45});
  await rememberRows(current,'event',[value]);await updateView(current);schedule();
 }
 async function prepareTrade(){
  if(!enabled())return {disabled:true};
  const where=await root.EyesRoam.where();if(!where.home)throw err('Call this Eye home before trading so its memories can finish.','away');
  const legacyTree=await root.EyesExperience.exportComplete(),result=await sync({strict:true,legacyTree});
  const db=await store(),tracked=await db.meta('visits/'+cid()),completed=[];
  for(const tid of Object.keys(tracked)){
   if(tracked[tid].state==='cancelled'&&!legacyTree.cus?.[tid])continue;
   if(tracked[tid].state==='complete'&&!legacyTree.dv?.[tid])continue;
   if(!legacyTree.cus?.[tid]&&where.rec?.generation===tracked[tid].expectedGeneration){await visitResult(tid,'cancelled');continue;}
   const visit=legacyTree.dv?.[tid],done=visit?.done;
   if(!done||done.n!==visit.sum?.n||done.h!==Object.keys(visit.h||{}).length)throw err('The desktop is still sending this visit’s memories. Keep the devices connected before trading.','memories-pending');
   completed.push(tid);
  }
  if(!result.complete||!result.audit?.complete)throw err('Some memories are still arriving or need reconciliation. The originals are kept; trade again after they finish.','memories-pending');
  await db.change('visits/'+cid(),m=>{const next={...m};for(const tid of completed)if(next[tid])next[tid]={...next[tid],state:'complete'};return next;});
  return result;
 }
 async function prepareDetach(device){
  if(!enabled())return;const current=cid();if(!current)return;
  const visits=await(await store()).meta('visits/'+current);
  if(Object.values(visits).some(v=>v.device===device&&v.state!=='cancelled'))await prepareTrade();
 }
 root.EyesLife={sync,trackVisit,visitResult,report,prepareTrade,prepareDetach,exportLegacy,enabled,
  view:()=>view&&view.cid===cid()?view.development:null,
  cachedTree:()=>view&&view.cid===cid()&&view.historyCount?view.tree:null,
  async data(){const current=cid();return current?(await(await store()).all(current)).map(r=>({type:r.type,value:r.value})):[];},
  diagnostics:()=>({enabled:enabled(),cid:cid(),lastSync,error:lastError,pending:lastPending,legacyPending,stats:{...stats}})
 };
 if(enabled()){
  const current=cid();if(current)updateView(current).catch(error=>{lastError=error.message;});
  schedule();root.addEventListener('online',()=>schedule());document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else if(Date.now()-lastSync>60000)schedule();});
 }
})(window);
