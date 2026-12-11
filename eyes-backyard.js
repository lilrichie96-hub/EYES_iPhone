/* EYES 6.6.3 · one persistent phone doorway while custody belongs to a desktop.
   Controllers use the existing duel/2 or resonance/1 rules and commit/reveal tables.
   No background networking, custody mutation, new combat rules or desktop rendering. */
(function(root){
  'use strict';
  const TS={'.sv':'timestamp'}, PREFIX='eyes.backyard.move.v1|';
  const S={dev:null,me:null,lobby:null,battle:null,open:false,error:'',notice:'',busy:false,sending:false,timer:0,capAt:0,lobbyAt:0,request:null,choice:null,done:new Set(),epoch:0,stats:{polls:0,recovered:0,commits:0,reveals:0,verified:0}};
  const roam=()=>root.EyesRoam, now=()=>roam()?.now?.()||Date.now();
  const call=(method,path,body)=>roam().yardCall(method,path,body);
  const random=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[b&63]).join('');
  const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
  const mode=rv=>rv==='resonance/1'?'r':rv==='duel/2'?'b':null;
  const tables=b=>b.mode==='r'?{box:'rbox',auth:'rauth',bout:'rbout'}:{box:'ybox',auth:'bauth',bout:'bout'};
  const path=b=>`${tables(b).bout}/${b.dev}/${b.id}`;
  const saltKey=(b,r,h)=>`${PREFIX}${b.dev}|${b.id}|${b.side}|${r}|${h}`;
  const commitment=(b,r,m,s)=>sha(b.mode==='r'?JSON.stringify(['resonance/1',b.dev,b.id,r,b.side,m,s]):m+':'+s);
  function away(){try{return roam()?.cached().away||null;}catch{return null;}}
  function locationName(){const c=roam()?.cached()||{},y=roam()?.yards?.()||{};return c.devices?.[S.dev]?.name||y[S.dev]?.name||root.EyesSlingshot?.diagnostics?.().away?.name||'the desktop';}
  function message(error){return error?.code==='denied'?'Permission denied. The desktop, phones and Firebase rules must all support 6.6.3. Your creature can still be recalled.':error?.message==='storage'?'This browser could not preserve your move. Free some storage, then retry.':'Connection interrupted. Reconnecting… Your creature stays on '+locationName()+'.';}
  function schedule(ms){clearTimeout(S.timer);S.timer=setTimeout(tick,ms);}
  function forgetBattle(text=''){S.battle=null;S.choice=null;S.notice=text||S.notice;}
  function clearSalts(b){try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k?.startsWith(`${PREFIX}${b.dev}|${b.id}|`))localStorage.removeItem(k);}}catch{}}
  function prune(){try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k?.startsWith(PREFIX)){let x;try{x=JSON.parse(localStorage.getItem(k));}catch{}if(!x||x.at<Date.now()-86400000)localStorage.removeItem(k);}}}catch{}}
  function active(b=S.battle){return !!(b?.doc&&!b.doc.end&&!b.doc.no&&b.doc.exp>now()&&(b.mode!=='r'||b.doc.live?.until>now()));}
  function finish(b,text){if(S.battle!==b)return;S.done.add(b.id);if(S.done.size>32)S.done.delete(S.done.values().next().value);clearSalts(b);forgetBattle(text);}
  async function replay(b,d){
    if(!(d.acc?.a&&d.acc?.b))return;
    const R=b.mode==='r'?root.EyesResonance:root.EyesDuel?.RULES;if(!R)throw Error('rules');
    const descriptor=(a,n)=>R.creature({seed:a.seed,name:n,firstWord:a.word,T:{energy:a.style==='quick'?.8:.5,shyness:a.style==='watchful'?.8:.5}});
    let st=b.mode==='r'?R.start(descriptor(d.acc.a,d.a.n),descriptor(d.acc.b,d.b.n)):R.start();
    const seed=b.mode==='b'?R.seedOf(d.acc.a.sd,d.acc.b.sd):null;
    while(!st.over){
      const r=st.r,res=d.res?.[r],v=d.v?.[r],c=d.c?.[r];if(!res)break;
      if(!(v?.a&&v?.b&&c?.a&&c?.b))throw Error('mismatch');
      for(const side of ['a','b'])if(await commitment({...b,side},r,v[side].m,v[side].s)!==c[side])throw Error('mismatch');
      const out=b.mode==='r'?R.resolve(st,v.a.m,v.b.m):R.resolve(st,v.a.m,v.b.m,seed,R.word(d.acc.a.w),R.word(d.acc.b.w),2);
      const hash=b.mode==='r'?await sha(R.hash(out.state)):R.hash(out.state,2);
      if(hash!==res.h)throw Error('mismatch');st=out.state;
    }
    if(d.end&&d.end.over!=='none'&&(st.over!==d.end.over||st.r!==d.end.r))throw Error('mismatch');
    b.st=st;S.stats.verified++;
  }
  async function recover(b,r,h){
    let saved;try{saved=JSON.parse(localStorage.getItem(saltKey(b,r,h)));}catch{}
    if(!saved||saved.h!==h||await commitment(b,r,saved.m,saved.s)!==h)throw Error('missing-salt');
    S.stats.recovered++;return saved;
  }
  async function readBattle(b){
    const d=await call('GET',path(b));if(S.battle!==b)return;
    if(!d){finish(b,'The battle has ended. Everyone can return to the Backyard.');return;}
    b.doc=d;
    if((b.mode==='r'&&d.rv!=='resonance/1')||(b.mode==='b'&&d.rv!==2)){b.error='Incompatible battle version. Update both phones and the desktop.';return;}
    b.error='';
    try{await replay(b,d);}catch(error){
      b.verdict=error.message;
      b.error='The battle result could not be verified. End this battle and try again.';
      if(!d.end&&!d.no)await cancel('mismatch');return;
    }
    if(d.end||d.no){
      const me=b.side,other=me==='a'?'b':'a',over=d.end?.over;
      const text=d.no?'The invitation was declined or the battle was ended.':over==='none'?'The battle ended safely with no winner.':over==='draw'?'Battle complete — a draw.':over===me?d[me].n+' won!':d[other].n+' won. Thanks for playing.';
      if(!b.ended)b.ended=Date.now();b.result=text;
      if(Date.now()-b.ended>6500)finish(b,text);return;
    }
    if(d.exp<=now()||(b.mode==='r'&&d.live?.until<=now())){b.error='Waiting for the desktop to close an expired battle. You can return to the Backyard or recall.';return;}
    if(!b.st)return;
    const r=b.st.r,c=d.c?.[r]||{},v=d.v?.[r]||{};
    if(c[b.side]){
      try{
        b.pending=await recover(b,r,c[b.side]);
        if(c.a&&c.b&&!v[b.side]&&(b.mode==='b'||d.live.p==='reveal')){
          await call('PUT',path(b)+`/v/${r}/${b.side}`,{m:b.pending.m,s:b.pending.s});S.stats.reveals++;
        }
      }catch(error){if(error.message==='missing-salt'){b.error='This browser cannot recover its locked move. The battle is being ended safely.';await cancel('missing-salt');}else throw error;}
    }else b.pending=null;
  }
  async function discover(){
    if(active())return;
    // Read both existing mailboxes so a desktop-host invitation still works even
    // before the new lobby has published, or when the host retains duel/2 mode.
    for(const m of ['r','b']){
      const table=tables({mode:m}),box=await call('GET',`${table.box}/${S.me}/${S.dev}`);
      if(!box?.b||S.done.has(box.b)||S.battle?.id===box.b)continue;
      if(S.battle?.doc?.at&&box.at<S.battle.doc.at)continue;
      const side=await call('GET',`${table.auth}/${S.dev}/${box.b}/${S.me}`);
      if(!['a','b'].includes(side))continue;
      S.battle={id:box.b,dev:S.dev,side,mode:m,doc:null,st:null,pending:null,error:''};S.choice=null;S.request=null;S.error='';S.notice='';
      await readBattle(S.battle);if(active())open();return;
    }
  }
  async function tick(){
    if(S.busy){schedule(250);return;}
    if(document.hidden||S.nativeHidden){clearTimeout(S.timer);return;}
    const a=away();
    if(!a){if(S.dev){S.epoch++;S.dev=null;S.lobby=null;S.request=null;forgetBattle();S.open=false;S.error='';}render();schedule(4000);return;}
    if(S.dev!==a.device){S.epoch++;S.dev=a.device;S.lobby=null;forgetBattle();S.capAt=S.lobbyAt=0;S.error='';S.notice='';}
    const epoch=S.epoch;S.busy=true;
    try{
      S.me=await roam().me();S.stats.polls++;
      S.myKey=(await sha('eyes.peer.v1|'+S.me+'|'+roam().creatureId())).slice(0,16);
      if(Date.now()-S.capAt>35000){await call('PUT',`rcap/${S.me}/${S.dev}`,{rv:'resonance/1',at:TS,exp:now()+85000});S.capAt=Date.now();}
      if(Date.now()-S.lobbyAt>(S.open?4000:15000)){
        S.lobby=await call('GET','ylobby/'+S.dev);S.lobbyAt=Date.now();
      }
      if(epoch!==S.epoch)return;
      if(S.request){
        const ack=await call('GET',`yack/${S.me}/${S.dev}`);
        if(ack?.id===S.request.id){S.notice=ack.text;if(!ack.ok)S.error=ack.text;S.request=null;}
        else if(Date.now()-S.request.at>20000){S.error='The desktop has not answered this invitation. Check its connection and version, then retry.';S.request=null;}
      }
      await discover();
      if(S.battle)await readBattle(S.battle);
      if(epoch===S.epoch&&!S.request)S.connectedAt=Date.now();
      // Keep request errors until a new invitation; connection errors clear on recovery.
      if(S.networkError){S.error='';S.networkError=false;}
    }catch(error){
      if(epoch!==S.epoch)return;
      S.error=message(error);S.networkError=true;
      if(error.code==='denied'&&S.battle){
        const b=S.battle;try{const side=await call('GET',`${tables(b).auth}/${b.dev}/${b.id}/${S.me}`);if(!side)finish(b,'The battle has ended. Back in the Backyard.');}catch{}
      }
    }finally{S.busy=false;render();schedule(S.battle||S.request?1000:S.open?4000:8000);
      const q=S.queued;S.queued=null;if(q){if(S.battle?.id===q.id&&S.battle?.st?.r===q.r)choose(q.move).then(q.resolve);else{S.error='The turn changed before your move could be sent. Choose again for the current turn.';S.choice=null;render();q.resolve(false);}}
    }
  }
  async function invite(target){
    if(S.sending||S.request||active())return false;
    if(!S.lobby||S.lobby.exp<=now()||!mode(S.lobby.rv)){S.error='This desktop is not advertising a compatible Backyard. Update it to 6.6.3 and check its connection.';render();return false;}
    S.sending=true;S.error='';S.notice='';render();
    try{
      const id=random(20);S.request={id,at:Date.now()};
      await call('PUT',`yreq/${S.dev}/${S.me}`,{k:'bout',v:1,id,to:target,rv:S.lobby.rv,at:TS});
      S.notice='Invitation requested. Waiting for the desktop…';schedule(30);return true;
    }catch(error){S.request=null;S.error=message(error);return false;}
    finally{S.sending=false;render();}
  }
  async function accept(yes){
    if(!yes)return cancel('declined');
    const b=S.battle;if(S.sending||!b?.doc||!active(b)||b.doc.exp<=now())return false;
    S.sending=true;render();
    try{
      // Do not overwrite an immutable acceptance on double tap or resumed event.
      const old=await call('GET',path(b)+'/acc/'+b.side);
      if(!old){
        const dna=root.HavenDNA?.dna();if(!dna)throw Error('identity');
        let body;if(b.mode==='r'){const c=root.EyesResonance.creature(dna);body={rv:'resonance/1',seed:c.seed,word:c.word,style:c.style,at:TS};}
        else body={sd:random(10),w:root.EyesDuel.RULES.word(dna.firstWord),at:TS};
        await call('PUT',path(b)+'/acc/'+b.side,body);
      }schedule(30);return true;
    }catch(error){S.error=message(error);return false;}
    finally{S.sending=false;render();}
  }
  async function cancel(why='cancel'){
    const b=S.battle;if(S.sending||!b?.doc||!active(b))return false;
    S.sending=true;render();
    try{
      const body={s:b.side,at:TS};if(b.mode==='r')body.why=why;
      const existing=await call('GET',path(b)+'/no');
      if(!existing)await call('PUT',path(b)+'/no',body);schedule(30);return true;
    }catch(error){S.error=message(error);render();return false;}
    finally{S.sending=false;render();}
  }
  async function recall(){
    if(!away())return false;
    if(root.EyesSlingshot?.state?.()==='RECALL'){S.notice='Your creature is already being called home.';render();return true;}
    if(root.EyesSlingshot?.state?.()==='AWAY'){
      close();await root.EyesSlingshot._recall();schedule(20);return true;
    }
    S.notice='Calling your creature home…';render();
    try{const result=await roam().recall();S.notice=result.waiting?'The desktop is not answering. Recall will be available when its current custody lease expires.':'Your creature is home.';schedule(20);return true;}
    catch(error){S.error=message(error);render();return false;}
  }
  async function choose(move){
    const b=S.battle,r=b?.st?.r;if(S.sending||S.queued||!b||!canPick(b)||!moves(b).some(x=>x.id===move&&x.legal))return false;
    if(S.busy)return new Promise(resolve=>{S.queued={id:b.id,r,move,resolve};});
    S.sending=true;S.error='';render();
    try{
      // Persist BEFORE committing. One key per hash preserves the winning tab's
      // salt even if another tab submits a different move at the same time.
      prune();const salt=random(24),h=await commitment(b,r,move,salt),saved={m:move,s:salt,h,at:Date.now()};
      const k=saltKey(b,r,h),value=JSON.stringify(saved);localStorage.setItem(k,value);if(localStorage.getItem(k)!==value)throw Error('storage');
      try{await call('PUT',path(b)+`/c/${r}/${b.side}`,h);b.pending=saved;S.stats.commits++;}
      catch(error){const actual=await call('GET',path(b)+`/c/${r}/${b.side}`);if(actual)b.pending=await recover(b,r,actual);else throw error;}
      S.choice=null;schedule(30);return true;
    }catch(error){S.error=message(error);return false;}
    finally{S.sending=false;render();}
  }
  function canPick(b){return active(b)&&b.st&&!b.st.over&&!b.pending&&!b.error&&b.doc.exp>now()&&(b.mode==='b'||(b.doc.live?.p==='pick'&&b.doc.live.r===b.st.r&&b.doc.live.until>now()));}
  function moves(b){
    const me=b.side,x=b.st[me];
    if(b.mode==='r'){const R=root.EyesResonance;return Object.entries(R.MOVES).map(([id,v])=>({id,name:id==='signature'?R.KITS[x.creature.kit].name:v.name,hint:id==='signature'?R.KITS[x.creature.kit].description:v.hint,legal:R.legal(b.st,me,id)}));}
    const R=root.EyesDuel.RULES,w=R.word(b.doc.acc[me].w);
    return [['glare','Glare','Strike your opponent.'],['blink','Blink','Guard this turn.'],['charge','Charge','Gather charge.'],['special',R.SPECIAL[w]||'Special','Use your temperament special.']].map(([id,name,hint])=>({id,name,hint,legal:x.dream?id==='special':id!=='special'||x.c>=R.COST}));
  }
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  function button(text,fn,cls='by-button'){const b=el('button',cls,text);b.type='button';b.onclick=e=>{e.stopPropagation();Promise.resolve(fn()).catch(error=>{S.error=message(error);render();});};return b;}
  let satellite,panel,body,focusBack,view='';
  function build(){
    if(satellite)return;
    satellite=button('◎ Backyard',()=>open(),'by-satellite');satellite.id='backyardSatellite';satellite.setAttribute('aria-haspopup','dialog');satellite.hidden=true;document.body.append(satellite);
    panel=el('section','by-panel');panel.id='eyesBackyard';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Backyard');
    const header=el('header','by-header');header.append(el('h2','','Backyard'),button('Close',close,'by-link by-close'));body=el('div','by-body');panel.append(header,body);document.body.append(panel);
    panel.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const buttons=[...panel.querySelectorAll('button:not(:disabled)')].filter(x=>x.getBoundingClientRect().width);const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}});
    // Existing launcher back/home hooks are wrapped only while this overlay is open.
    if(root.Haven){const back=root.Haven.back?.bind(root.Haven),home=root.Haven.goHome?.bind(root.Haven);if(back)root.Haven.back=()=>S.open?(close(),true):back();if(home)root.Haven.goHome=(...args)=>{close();return home(...args);};}
  }
  function open(){if(!away())return false;build();focusBack=document.activeElement;root.EyesContact?.close?.();root.EyesJournal?.close?.();S.open=true;render();panel.querySelector('.by-close').focus();schedule(20);return true;}
  function close(){S.open=false;if(panel)panel.hidden=true;if(away())satellite?.focus();else if(focusBack?.isConnected)focusBack.focus();render();}
  function render(){
    if(!document.body)return;build();const a=away();satellite.hidden=!a;panel.hidden=!S.open||!a;satellite.setAttribute('aria-expanded',String(S.open));
    const label=active()?(!S.battle.doc.acc?.[S.battle.side]?'◎ Battle invitation':'◎ Battle controls'):'◎ Backyard';if(satellite.textContent!==label)satellite.textContent=label;
    if(!S.open||!a)return;
    const key=JSON.stringify([S.dev,S.myKey,S.lobby,S.battle,S.error,S.notice,S.sending,S.choice,!!S.request]);if(view===key)return;view=key;
    const focus=document.activeElement?.dataset.action,scroll=body.scrollTop;body.replaceChildren();
    body.append(el('p','by-location','Your creature is on '+locationName()+'.'));
    const status=el('p','by-status',S.error||(S.connectedAt&&Date.now()-S.connectedAt<20000?'Connected · moves stay on your phone; watch the desktop.':'Connecting to the Backyard…'));status.setAttribute('role','status');body.append(status);
    const nav=el('nav','by-nav');nav.append(button('Eye Contact',()=>{close();root.EyesContact?.open?.();}),button('Call home',recall));
    if(root.EyesJournal)nav.append(button('Journal',()=>{close();root.EyesJournal.open();}));body.append(nav);
    if(S.notice)body.append(el('p','by-notice',S.notice));
    const b=S.battle;
    if(!b?.doc){
      body.append(el('h3','','Sharing this Backyard'));
      const lobby=S.lobby;
      if(!lobby||lobby.exp<=now()){body.append(el('p','','The desktop has not advertised a current participant list. It needs EYES 6.6.3, matching Firebase rules and a connection.'));}
      else if(!mode(lobby.rv))body.append(el('p','','Incompatible desktop battle version. Update all clients.'));
      else{
        if(lobby.busy)body.append(el('p','','A battle is in progress. Participants will be available when it ends.'));
        const meKey=S.myKey; // computed privately from our own owner + creature identity
        for(const [k,p]of Object.entries(lobby.peers||{})){
          const row=el('div','by-peer');row.append(el('span','',p.n+(k===meKey?' · your creature':'')));
          if(k!==meKey){const btn=button('Invite to Battle',()=>invite(k));btn.dataset.peer=k;btn.disabled=!p.bt||!!S.request||S.sending||lobby.busy;row.append(btn);if(!p.bt)row.append(el('small','','Their owner has battle invitations off.'));}
          body.append(row);
        }
        if(Object.keys(lobby.peers||{}).length<2)body.append(el('p','','Send another creature to this desktop to invite it to battle.'));
      }
      if(S.error)body.append(button('Retry connection',()=>{S.lobbyAt=S.capAt=0;schedule(20);}));
    }else{
      const d=b.doc,me=b.side,other=me==='a'?'b':'a';
      body.append(el('h3','',d.a.n+' vs '+d.b.n),el('p','by-owner','You control '+d[me].n+'.'));
      if(b.error)body.append(el('p','by-error',b.error));
      if(b.result){body.append(el('p','by-result',b.result),button('Return to Backyard',()=>{finish(b,b.result);render();schedule(20);}));}
      else if(d.exp<=now()||(b.mode==='r'&&d.live?.until<=now())){
        body.append(el('p','','This invitation or turn expired. Your creature is still safe on the desktop.'),button('Return to Backyard',()=>{finish(b,'The expired battle was closed on this phone.');render();schedule(20);}));
      }
      else if(!d.acc?.[me]){
        body.append(el('p','','Accept a friendly battle with '+d[other].n+'? You choose moves here. The fight appears on '+locationName()+'.'));
        const row=el('div','by-actions');const yes=button('Accept',()=>accept(true),'by-button primary'),no=button('Decline',()=>accept(false));yes.disabled=no.disabled=S.sending;row.append(yes,no);body.append(row);
      }else if(!d.acc?.[other])body.append(el('p','','Waiting for '+d[other].n+'’s owner to accept…'),button('Cancel invitation',()=>cancel('cancel')));
      else if(b.st){
        const R=b.mode==='r'?root.EyesResonance:root.EyesDuel.RULES;
        for(const side of [me,other]){const x=b.st[side],bar=el('div','by-hp');const meter=el('meter');meter.min=0;meter.max=R.HP||100;meter.value=x.hp;meter.setAttribute('aria-label',d[side].n+' HP');bar.append(el('span','',d[side].n+' · '+x.hp+'/'+meter.max+' HP'),meter);body.append(bar);}
        const x=b.st[me];body.append(el('p','by-resources',`Round 1 · Turn ${b.st.r} · `+(b.mode==='r'?`Focus ${x.f}/5 · Resonance ${x.q}/3`:`Charge ${x.c}/${R.MAXC}`)));
        if(b.pending)body.append(el('p','by-wait','Move confirmed: '+(moves(b).find(m=>m.id===b.pending.m)?.name||b.pending.m)+'. '+(d.c?.[b.st.r]?.[other]?'Both moves locked. Watch the desktop.':'Waiting for opponent…')));
        else if(canPick(b)){
          const row=el('div','by-moves');for(const m of moves(b)){const btn=button(m.name,()=>{S.choice=m.id;render();body.querySelector('.by-confirm')?.focus();});btn.dataset.move=m.id;btn.setAttribute('aria-pressed',String(S.choice===m.id));btn.disabled=!m.legal||S.sending;row.append(btn);}body.append(row);
          const selected=moves(b).find(m=>m.id===S.choice);if(selected){body.append(el('p','by-hint',selected.hint));const confirm=button('Confirm '+selected.name,()=>choose(selected.id),'by-button primary by-confirm');confirm.disabled=S.sending;confirm.dataset.action='confirm';body.append(confirm);}
        }else body.append(el('p','by-wait',S.sending?'Sending move…':'Synchronizing turn · watch the desktop.'));
        body.append(button('End battle',()=>{S.choice='exit';render();},'by-link'));
        if(S.choice==='exit')body.append(el('p','','End this battle with no winner?'),button('Yes, end battle',()=>cancel('cancel')),button('Keep playing',()=>{S.choice=null;render();}));
      }
    }
    const target=focus&&body.querySelector(`[data-action="${focus}"]`);if(target)target.focus();body.scrollTop=scroll;
  }
  async function identify(){try{const a=away();if(!a)return;const me=await roam().me(),cid=roam().creatureId();S.myKey=(await sha('eyes.peer.v1|'+me+'|'+cid)).slice(0,16);}catch{}}
  const resume=()=>{identify();if(active())open();schedule(20);};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(S.timer);else resume();});
  addEventListener('pageshow',resume);addEventListener('online',resume);
  addEventListener('keydown',e=>{if(e.key==='Escape'&&S.open){e.preventDefault();e.stopImmediatePropagation();close();}},true);
  root.EyesBackyard={open,close,tick,invite,accept,choose,cancel,visibility:visible=>{S.nativeHidden=!visible;if(visible)resume();else clearTimeout(S.timer);},diagnostics:()=>({device:S.dev,bid:S.battle?.id,side:S.battle?.side,round:S.battle?.st?.r,mode:S.battle?.mode,phase:S.battle?.doc?.live?.p,open:S.open,pending:!!S.battle?.pending,error:S.error||S.battle?.error,verdict:S.battle?.verdict,request:!!S.request,stats:{...S.stats}})};
  // New clients use one controller owner; legacy scripts remain as compatible source references.
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{build();identify();schedule(300);},{once:true});else{build();identify();schedule(300);}
})(window);
