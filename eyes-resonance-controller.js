/* Shared Android/iPhone Resonance controller. Generated platform copies: sync-controller.mjs.
   Uses the existing authenticated EyesRoam REST adapter. No new account or transport.
   Production gate defaults OFF. Salts never enter the database until both owners commit. */
(function(root){
  'use strict';
  const R=root.EyesResonance, TS={'.sv':'timestamp'}, PREFIX='eyes.resonance.commit.v1|';
  const S={dev:null,bid:null,side:null,doc:null,st:null,pending:null,queued:null,error:null,card:null,busy:false,sending:false,timer:0,capAt:0,choice:null,checked:0,stats:{commits:0,reveals:0,replays:0,recovered:0}};
  const enc=encodeURIComponent, clean=s=>String(s||'').replace(/[<>&"\u0000-\u001f]/g,'').slice(0,24);
  const call=(m,p,b)=>root.EyesRoam.yardCall(m,p,b), path=()=>`rbout/${S.dev}/${S.bid}`;
  const now=()=>root.EyesRoam.now?root.EyesRoam.now():Date.now();
  async function sha(value){const x=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return [...new Uint8Array(x)].map(b=>b.toString(16).padStart(2,'0')).join('');}
  const commit=(r,m,s)=>sha(JSON.stringify([R.VERSION,S.dev,S.bid,r,S.side,m,s]));
  const key=(r,h)=>`${PREFIX}${enc(S.dev)}|${S.bid}|${r}|${S.side}|${h}`;
  const random=()=>{const x=crypto.getRandomValues(new Uint8Array(24));return [...x].map(v=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[v&63]).join('');};
  const enabled=()=>!!(root.EYES_RESONANCE_CLOUD_READY && R && root.EyesRoam);
  function away(){try{return root.EyesSlingshot&&['AWAY','RECALL'].includes(root.EyesSlingshot.state())?root.EyesRoam.cached().away:null;}catch{return null;}}
  function reset(){if(S.queued){S.queued.resolve(false);S.queued=null;}S.dev=S.bid=S.side=S.doc=S.st=S.pending=null;S.checked=0;S.choice=null;S.error=null;render();}
  function schedule(ms){clearTimeout(S.timer);if(enabled())S.timer=setTimeout(tick,ms);}
  function stale(d){return !d||d.rv!==R.VERSION||d.exp<=now()||!d.live||d.live.until<=now();}
  function prune(sessionOnly=false){
    try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(!k||!k.startsWith(PREFIX))continue;
      const record=JSON.parse(localStorage.getItem(k));
      if(sessionOnly?k.startsWith(`${PREFIX}${enc(S.dev)}|${S.bid}|`):!record||record.at<Date.now()-7*86400000)localStorage.removeItem(k);
    }}catch{/* A denied store is handled before any commitment is sent. */}
  }
  async function abandon(why){if(!S.bid||!S.side)return;await call('PUT',path()+'/no',{s:S.side,why,at:TS}).catch(()=>{});S.error=why;render();}
  function descriptor(a,name){return R.creature({seed:a.seed,name,firstWord:a.word,T:{energy:a.style==='quick'?.8:.5,shyness:a.style==='watchful'?.8:.5}});}
  async function replay(d){
    if(!(d.acc&&d.acc.a&&d.acc.b))return;
    let state=R.start(descriptor(d.acc.a,d.a.n),descriptor(d.acc.b,d.b.n)), n=0;
    while(!state.over){
      const r=state.r, v=(d.v||{})[r], res=(d.res||{})[r], c=(d.c||{})[r];
      if(!res)break;
      if(!(v&&v.a&&v.b&&c&&c.a&&c.b))throw Error('mismatch');
      for(const side of ['a','b']){
        const h=await sha(JSON.stringify([R.VERSION,S.dev,S.bid,r,side,v[side].m,v[side].s]));
        if(h!==c[side])throw Error('mismatch');
      }
      const out=R.resolve(state,v.a.m,v.b.m);
      if(await sha(R.hash(out.state))!==res.h)throw Error('mismatch');
      state=out.state;n++;
    }
    if(d.end&&d.end.over!=='none'&&(state.over!==d.end.over||state.why!==d.end.why||state.r!==d.end.r))throw Error('mismatch');
    S.st=state;S.checked=n;S.stats.replays++;
  }
  async function recover(r,h){
    let saved;try{saved=JSON.parse(localStorage.getItem(key(r,h)));}catch{}
    if(!saved||saved.h!==h||await commit(r,saved.m,saved.s)!==h){await abandon('missing-salt');return null;}
    S.stats.recovered++;return saved;
  }
  async function tick(){
    if(root.EyesBackyard)return;
    if(S.busy)return;
    if(!enabled()){reset();return;}
    const a=away();if(!a||document.hidden){if(!a)reset();schedule(4000);return;}
    if(S.dev&&S.dev!==a.device)reset();S.dev=a.device;S.busy=true;
    try{
      const me=await root.EyesRoam.me();
      if(Date.now()-S.capAt>45000){await call('PUT',`rcap/${me}/${S.dev}`,{rv:R.VERSION,at:TS,exp:now()+85000});S.capAt=Date.now();}
      if(!S.bid){
        const box=await call('GET',`rbox/${me}/${S.dev}`);
        if(!box||box.rv!==R.VERSION)return;
        S.bid=box.b;S.side=await call('GET',`rauth/${S.dev}/${S.bid}/${me}`);
        if(!['a','b'].includes(S.side)){reset();return;}
      }
      const d=await call('GET',path());
      if(!d){reset();return;}
      S.doc=d;S.error=null;
      if(d.rv!==R.VERSION){S.error='unsupported';return;}
      try{await replay(d);}catch{await abandon('mismatch');return;}
      if(d.end||d.no){prune(true);return;}
      if(stale(d)){S.error='expired';return;}
      if(!S.st)return;
      const r=S.st.r,c=(d.c||{})[r]||{},v=(d.v||{})[r]||{};
      if(d.live.r!==r){S.error='synchronizing';return;}
      if(c[S.side]){
        if(!S.pending||S.pending.h!==c[S.side])S.pending=await recover(r,c[S.side]);
        if(S.pending&&d.live.p==='reveal'&&c.a&&c.b&&!v[S.side]){
          await call('PUT',path()+`/v/${r}/${S.side}`,{m:S.pending.m,s:S.pending.s});S.stats.reveals++;
        }
      }else S.pending=null;
    }catch(error){
      S.error='offline';
      // The restarted host may have removed authorization before our next read.
      // Confirm that fact through our own readable side mapping, then discard only
      // the controller session. Creature custody stays with EyesRoam.
      if(error&&error.code==='denied'&&S.bid){
        try{const me=await root.EyesRoam.me(),side=await call('GET',`rauth/${S.dev}/${S.bid}/${me}`);if(!side)reset();}catch{}
      }
    }
    finally{
      S.busy=false;const queued=S.queued;S.queued=null;render();schedule(S.bid?1000:4000);
      if(queued){
        if(queued.dev===S.dev&&queued.bid===S.bid&&queued.side===S.side&&queued.round===S.st?.r)choose(queued.move).then(queued.resolve);
        else queued.resolve(false);
      }
    }
  }
  async function accept(yes){
    if(!S.bid||!S.side||!S.doc||stale(S.doc))return false;
    if(!yes){await abandon('declined');return true;}
    try{
      const dna=root.HavenDNA&&root.HavenDNA.dna();if(!dna)throw Error();
      const c=R.creature(dna), body={rv:R.VERSION,seed:c.seed,word:c.word,style:c.style,at:TS};
      await call('PUT',path()+'/acc/'+S.side,body);schedule(20);return true;
    }catch{S.error='offline';render();return false;}
  }
  async function choose(move){
    const d=S.doc,r=S.st&&S.st.r;
    if(S.sending||S.queued||S.pending||!S.st||S.error||stale(d)||d.end||d.no||d.live.p!=='pick'||d.live.r!==r||!R.legal(S.st,S.side,move))return false;
    if(S.busy)return new Promise(resolve=>{S.queued={dev:S.dev,bid:S.bid,side:S.side,round:r,move,resolve};render();});
    S.busy=true;S.sending=true;render();
    try{
      const salt=random(),h=await commit(r,move,salt),saved={m:move,s:salt,h,at:Date.now()};
      // One key per attempted hash prevents a second tab from overwriting the winning salt.
      prune();localStorage.setItem(key(r,h),JSON.stringify(saved));
      if(localStorage.getItem(key(r,h))!==JSON.stringify(saved))throw Error('storage');
      S.pending=saved;
      try{await call('PUT',path()+`/c/${r}/${S.side}`,h);S.stats.commits++;}
      catch{
        const actual=await call('GET',path()+`/c/${r}/${S.side}`);
        if(actual)S.pending=await recover(r,actual);else S.pending=null;
      }
      S.choice=null;return !!S.pending;
    }catch{S.error='storage-or-network';return false;}
    finally{S.busy=false;S.sending=false;render();schedule(20);}
  }
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  const button=(text,fn,cls='sl-btn')=>{const b=el('button',cls,text);b.type='button';b.onclick=e=>{e.stopPropagation();fn();};return b;};
  async function requestEncounter(){
    if(!S.dev||S.asking)return;S.asking=true;render();
    try{const me=await root.EyesRoam.me();await call('PUT',`yreq/${S.dev}/${me}`,{k:'bout',at:TS});S.asked=Date.now();S.askError=false;}
    catch{S.askError=true;}finally{S.asking=false;render();}
  }
  function render(){
    const host=document.querySelector('#eyesSling .sl-away');
    const guest=!!(root.EyesRoam?.isYard&&root.EyesRoam.isYard(S.dev));
    if(!enabled()||!host||host.hidden||(!S.doc&&!guest)){if(S.card)S.card.remove();S.card=null;return;}
    if(!S.card||!S.card.isConnected){S.card=el('section','yb-card yb-resonance');S.card.setAttribute('aria-label','Resonance controller');(host.querySelector('.sl-away-cap')||host).append(S.card);}
    S.card.classList.toggle('yb-live',!!S.doc);
    if(!S.doc){
      const asked=!!(S.asked&&Date.now()-S.asked<40000),key=JSON.stringify([S.asking,asked,S.askError]);if(S.card._viewKey===key)return;S.card._viewKey=key;S.card.replaceChildren();
      const b=button(S.asking?'Asking…':asked?'Asked for a battle…':'Ask for a battle',requestEncounter,'sl-link');b.disabled=!!(S.asking||asked);S.card.append(b);
      if(S.askError)S.card.append(el('p','yb-line','Could not reach the desktop. Try again when connected.'));return;
    }
    const h=S.card,d=S.doc,me=S.side,other=me==='a'?'b':'a';
    const viewKey=JSON.stringify([S.bid,me,d,S.error,S.choice,S.pending?.h,S.queued?.move,S.sending]);
    if(h._viewKey===viewKey)return;h._viewKey=viewKey;h.replaceChildren();
    h.append(el('p','yb-title',clean(d.a.n)+' · '+clean(d.b.n)));
    h.append(el('p','yb-owner','You control '+clean(d[me].n)));
    if(S.error){h.append(el('p','yb-line',({offline:'Connection interrupted. Reconnecting…',expired:'This encounter expired. Your Eye can return home safely.',mismatch:'The result could not be verified. No result will count.','missing-salt':'This phone cannot recover its locked move. The encounter has been cancelled.','storage-or-network':'Could not save and send that choice. Reconnect or cancel.',synchronizing:'Synchronizing the next turn…'})[S.error]||'Waiting for the desktop.'));}
    if(d.end){h.append(el('p','yb-line',d.end.over==='none'?'The encounter ended safely, with no winner.':!S.error&&S.st&&S.st.over===d.end.over?(d.end.over===me?clean(d[me].n)+' won the round!':d.end.over==='draw'?'The round ended in a draw.':clean(d[other].n)+' won the round. '+clean(d[me].n)+' fought brightly.'):'Verifying result…'));return;}
    if(d.no){h.append(el('p','yb-line','The encounter has been cancelled.'));return;}
    const acc=d.acc||{};
    if(!acc[me]){h.append(el('p','yb-line','Accept a friendly Resonance encounter on the desktop?'),button('Accept',()=>accept(true),'sl-btn primary'),button('Not now',()=>accept(false)));return;}
    if(!acc[other]){h.append(el('p','yb-line','Waiting for the other owner to accept.'));return;}
    if(!S.st)return;
    const x=S.st[me];
    const health=el('div','yb-health');for(const side of[me,other]){const bar=el('div','yb-hp');const fill=el('i');fill.style.width=S.st[side].hp+'%';bar.append(fill,el('span','',clean(d[side].n)+' '+S.st[side].hp+'/100'));health.append(bar);}h.append(health);
    h.append(el('p','yb-resources',`Round 1 · Turn ${S.st.r} · Focus ${x.f}/5 · Resonance ${x.q}/3`));
    if(S.queued||S.sending){h.append(el('p','yb-line','Saving your confirmed move…'));}
    else if(S.pending){h.append(el('p','yb-line','Move locked privately. Watch the desktop.'));}
    else if(!S.error&&d.live.p==='pick'&&d.live.r===S.st.r){
      const row=el('div','yb-moves');
      for(const [move,info]of Object.entries(R.MOVES)){
        const b=button('',()=>{S.choice=move;render();});b.dataset.move=move;b.setAttribute('aria-pressed',String(S.choice===move));b.setAttribute('aria-label',info.name+'. '+info.hint);
        const summary={pulse:`${x.creature.pulse} damage · +1 focus`,lance:`${x.creature.lance} damage · 2 focus`,veil:'Guard & counter',attune:'+2 focus · +1 resonance',signature:'3 focus · 2 resonance'};
        b.append(el('strong','',info.glyph+' '+(move==='signature'?R.KITS[x.creature.kit].name:info.name)),el('small','',summary[move]));b.disabled=!R.legal(S.st,me,move);row.append(b);
      }h.append(row);
      if(S.choice){const info=R.MOVES[S.choice],hint=S.choice==='signature'?R.KITS[x.creature.kit].description:info.hint.replace('14 damage',x.creature.pulse+' damage').replace('23 damage',x.creature.lance+' damage');h.append(el('p','yb-line yb-hint',hint),button('Confirm '+(S.choice==='signature'?R.KITS[x.creature.kit].name:info.name),()=>choose(S.choice),'sl-btn primary yb-confirm'));}
    }else h.append(el('p','yb-line','Watch the desktop.'));
    h.append(button('End encounter',()=>abandon('cancel'),'sl-link'));
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(20);});
  root.EyesResonanceController={diagnostics:()=>({bid:S.bid,side:S.side,round:S.st&&S.st.r,phase:S.doc&&S.doc.live.p,error:S.error,replayed:S.checked,pending:!!S.pending,queued:!!S.queued,stats:{...S.stats}}),tick,accept,choose,cancel:()=>abandon('cancel')};
  schedule(3000);
})(window);
