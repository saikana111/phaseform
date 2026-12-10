import {controller} from './controller.js';
﻿import {sound,mixShape,interpolate,initialState,limits} from './audio.js';
import {coaching,sourceLinks} from './curriculum.js';

const labels={a:'A · Channel fader',b:'B · Channel fader',al:'A · LOW',bl:'B · LOW',hp:'A · High-pass CFX'};
const storeKey='phaseform.takes.v1';
function history(){
 try{const rows=JSON.parse(localStorage.getItem(storeKey));return Array.isArray(rows)?rows:[]}catch{return []}
}
export function logAttempt(row){
 localStorage.setItem(storeKey,JSON.stringify([row,...history()].slice(0,150)));
}
function normalized(key,value){const [lo,hi]=limits[key];return (value-lo)/(hi-lo)}
function grade(plan,events){
 const shape=mixShape(plan.id,plan.bars),keys=Object.keys(shape).filter(k=>shape[k].length>1),state=initialState(plan);
 const error=Object.fromEntries(keys.map(k=>[k,0])),counts={...error};
 let ix=0;
 // Sample during and immediately after each movement so a long silent lead-in cannot inflate the score.
 for(let beat=0;beat<plan.bars*16;beat++){
  const at=beat/16;
  while(ix<events.length&&events[ix].at<=at){state[events[ix].key]=events[ix].value;ix++}
  for(const k of keys){
   const curve=shape[k];
   if(!curve.some(([end,value],i)=>i&&value!==curve[i-1][1]&&at>=curve[i-1][0]-.25&&at<=end+.75))continue;
   error[k]+=Math.abs(normalized(k,state[k])-normalized(k,interpolate(curve,at)));counts[k]++;
  }
 }
 const scores=Object.fromEntries(keys.map(k=>[k,events.some(e=>e.key===k)?Math.round(100*(1-error[k]/Math.max(1,counts[k]))):0]));
 return {scores,score:Math.round(Object.values(scores).reduce((a,b)=>a+b,0)/keys.length)};
}
function countIn(ctx,start,beat){
 const clicks=[];
 for(let i=0;i<4;i++){
  const osc=ctx.createOscillator(),vol=ctx.createGain(),at=start+i*beat;
  osc.frequency.value=i?760:1100;vol.gain.setValueAtTime(.12,at);vol.gain.exponentialRampToValueAtTime(.001,at+.055);
  osc.connect(vol).connect(ctx.destination);osc.start(at);osc.stop(at+.06);clicks.push(osc);
 }
 return ()=>clicks.forEach(n=>{try{n.stop()}catch{}n.disconnect()});
}
export function practiceStudio({ctx,getSession,dialog,toast,escape}){
 const modal=document.getElementById('modal'),body=document.getElementById('modalBody');
 let run=null,frame=0,token=0,last=null;
 function halt(){
  token++;cancelAnimationFrame(frame);if(run){run.audio.stop();run.cancelClick();run=null}
 }
 let port=null;
 function disconnect(){
  if(port){port.onmidimessage=null;port.onstatechange=null;port.close().catch(()=>{});port=null}
 }
 modal.addEventListener('close',()=>{halt();disconnect();body.onkeydown=null});
 function bindMidi(button,status,onData,onConnection=()=>{}){
  let pending=false;
  function detached(){
   disconnect();button.textContent='Connect DDJ-FLX4';status.textContent='Controller disconnected.';onConnection(false);
  }
  button.onclick=async()=>{
   if(pending)return;
   if(port){detached();return}
   pending=true;button.disabled=true;
   try{
    if(!navigator.requestMIDIAccess)throw Error('Open the local trainer in a Web MIDI browser such as Chrome or Edge.');
    const access=await navigator.requestMIDIAccess({sysex:false});
    const input=[...access.inputs.values()].find(i=>/DDJ[ -]?FLX4/i.test(i.name)&&i.state==='connected');
    if(!input)throw Error('No DDJ-FLX4 input available. Check the USB data cable and release the MIDI port in Serato if it is busy.');
    await input.open();if(!button.isConnected||!modal.open){await input.close();return}
    port=input;port.onmidimessage=e=>onData(e.data,e.timeStamp);
    port.onstatechange=()=>{if(input.state==='disconnected')detached()};
    button.textContent='Disconnect FLX4';status.textContent='Connected to '+input.name+'.';onConnection(true);
   }catch(e){status.textContent=e.message}finally{pending=false;button.disabled=false}
  };
 }
 function stats(){
  const rows=history();
  dialog('Practice log',rows.length?`<p>Recent completed takes on this browser. Mixer takes show reference match. Downbeat drills show launch timing.</p>${rows.slice(0,30).map(r=>`<article class="logrow"><div><strong>${escape(r.lesson)}</strong><p>${escape(r.pair)} · ${escape(new Date(r.date).toLocaleString())}</p></div><b>${r.kind==='launch'?escape(Math.abs(r.ms))+' ms '+(r.ms<0?'early':'late'):escape(r.score)+'%'}</b></article>`).join('')}`:'<p>Your first completed mixer take will appear here. Open a lesson and choose Practice mix.</p>');
 }
 function open(){
  halt();const {plan,tracks}=getSession(),guide=coaching[plan.id],shape=mixShape(plan.id,plan.bars);
  const keys=Object.keys(shape).filter(k=>shape[k].length>1),state=initialState(plan);
  const sameTake=last&&last.plan.id===plan.id&&last.tracks.every((t,i)=>t===tracks[i])&&last.plan.cues.every((v,i)=>v===plan.cues[i]);
  const shortcut=plan.id==='trade'?'Trade lows':plan.id==='cut'?'Cut to B':plan.id==='filter'?'Restore B low':plan.id==='bridge'?'Finish on B':'Swap lows';
  dialog('Practice mix',`<div class="practiceintro"><div class="eyebrow">${plan.level} · ${plan.bars} BARS</div><h3>${plan.name}</h3><p>${guide.listen}</p></div><div class="beatread"><strong id="beatread">Ready</strong><span id="prompt">Four clicks count you in.</span></div><div id="takeMap" class="takemap"></div><div class="mixcontrols">${keys.map(k=>`<label>${labels[k]}<output id="val-${k}"></output><input type="range" data-control="${k}" min="0" max="100" value="${Math.round(normalized(k,state[k])*100)}" disabled></label>`).join('')}</div><div class="takebuttons"><button id="take" class="primary">Start take</button><button id="gesture" class="button" disabled>${shortcut} · Space</button><button id="review" class="button" ${sameTake?'':'hidden'}>Replay last take</button></div><button class="button" id="midi">Connect DDJ-FLX4</button><p id="midistatus" role="status"></p><div id="report" aria-live="polite"></div><details class="notes"><summary>How this drill works</summary><p>The trainer launches both decks in sync${plan.id==='loop'?' and holds the four-beat loop on A':''}. You operate every mixer control shown. Drag the sliders or focus one and use arrow keys. Space performs the paired handoff. Match the reference, then repeat by ear in Serato.</p><p>${guide.repair}</p><div class="refs">${sourceLinks(guide.refs)}</div></details>`);
  const buttons=body.querySelectorAll('[data-control]'),take=body.querySelector('#take'),gesture=body.querySelector('#gesture'),review=body.querySelector('#review');
  function paint(key,value){
   const pct=Math.round(100*normalized(key,value)),slider=body.querySelector('[data-control="'+key+'"]');
   if(slider){slider.value=pct;body.querySelector('#val-'+key).textContent=key==='al'||key==='bl'?Math.round(value)+' dB':pct+'%'}
  }
  const enable=v=>{buttons.forEach(b=>b.disabled=!v);gesture.disabled=!v};
  function move(key,value){
   if(!run||run.replay)return;
   const at=Math.max(0,(ctx.currentTime-run.audio.when)/run.bar);
   if(at>=plan.bars)return;
   state[key]=value;run.audio.set(key,value);run.events.push({key,value,at});paint(key,value)
  }
  buttons.forEach(input=>{const k=input.dataset.control;paint(k,state[k]);input.oninput=()=>{const [lo,hi]=limits[k];move(k,lo+(hi-lo)*Number(input.value)/100)}});
  body.querySelector('#takeMap').innerHTML=controller(getSession().steps[0][4]);
  const midi=body.querySelector('#midi'),status=body.querySelector('#midistatus');
  bindMidi(midi,status,data=>{const m=flxMove(data);if(m&&keys.includes(m[0]))move(...m)});
  gesture.onclick=()=>{if(plan.id==='trade'){const returnA=state.bl>state.al;move('al',returnA?0:-30);move('bl',returnA?-30:0)}else if(['cut','bridge'].includes(plan.id)){move('a',0);move('b',.82)}else{if(plan.id!=='filter')move('al',-30);move('bl',0)}};
  body.onkeydown=e=>{if(e.code==='Space'&&run&&!run.replay&&!e.repeat){e.preventDefault();gesture.click()}};
  function finish(saved){
   const current=run;halt();enable(false);take.disabled=false;take.textContent='Start take';review.disabled=false;
   body.querySelector('#beatread').textContent=saved?'Finished':'Stopped';body.querySelector('#prompt').textContent='';
   if(!saved||current.replay)return;
   const result=grade(plan,current.events);last={plan,tracks:[...tracks],events:current.events};review.hidden=false;
   const focus=plan.id==='filter'?'bl':plan.id==='cut'?'b':plan.id==='bridge'?'b':'bl';
   const threshold=plan.id==='bridge'?.95:.5;
   const cross=current.events.find(e=>e.key===focus&&normalized(focus,e.value)>=threshold);
   const points=shape[focus],edge=points.findIndex(([at,val])=>normalized(focus,val)>=threshold);
   let expected=0;
   if(edge>0){const [t0,v0]=points[edge-1],[t1,v1]=points[edge];expected=t0+(t1-t0)*(threshold-normalized(focus,v0))/(normalized(focus,v1)-normalized(focus,v0))}
   const delta=cross?Math.round((cross.at-expected)*current.bar*1000):null;
   const timing=cross?labels[focus]+' crossed its target '+Math.abs(delta)+' ms '+(delta<0?'early.':'late.'):'The handoff control never reached its target.';
   const row={date:Date.now(),score:result.score,lesson:plan.name,pair:tracks.map(t=>t.name).join(' → ')};
   try{logAttempt(row)}catch{toast('Practice log storage unavailable in this browser.')}
   const weakest=Object.keys(result.scores).sort((a,b)=>result.scores[a]-result.scores[b])[0];
   body.querySelector('#report').innerHTML=`<div class="result"><strong>${result.score}% reference match</strong><p>${Object.entries(result.scores).map(([k,v])=>labels[k]+' '+v+'%').join(' · ')}</p><p>${timing}</p><p>Next pass: focus on ${labels[weakest]}. ${guide.repair}</p></div>`;
  }
  async function start(replay){
   if(run){finish(false);return}
   const id=++token;take.disabled=true;review.disabled=true;
   try{
    await ctx.resume();if(id!==token||!modal.open||!take.isConnected)return;
    const bar=240/tracks[0].bpm,lead=ctx.currentTime+.08,when=lead+bar;
    const audio=sound(ctx,tracks,plan,0,{when,manual:true});
    const events=replay?last.events:[];run={bar,audio,events,replay,cancelClick:countIn(ctx,lead,bar/4)};
    Object.assign(state,initialState(plan));for(const k of keys)paint(k,state[k]);
    if(replay)for(const e of events)audio.set(e.key,e.value,when+e.at*bar);
    take.disabled=false;take.textContent='Stop';enable(!replay);body.querySelector('#report').textContent='';
    let cursor=0,shown=null;const {steps}=getSession();
    const tick=()=>{
     if(id!==token||!run)return;
     const at=(ctx.currentTime-when)/bar;
     if(at>=plan.bars){finish(true);return}
     if(replay)while(cursor<events.length&&events[cursor].at<=at){const e=events[cursor++];paint(e.key,e.value)}
     const step=steps.findLast(s=>s[0]<=Math.max(0,at));
     if(step!==shown){body.querySelector('#takeMap').innerHTML=controller(step[4]);shown=step}
     body.querySelector('#beatread').textContent=at<0?'Count '+Math.min(4,Math.max(1,Math.floor((at+1)*4)+1)):'Bar '+(1+Math.floor(at))+' · '+(1+Math.floor((at%1)*4));
     body.querySelector('#prompt').textContent=at<0?'Listen for the downbeat':step[1];frame=requestAnimationFrame(tick);
    };tick();
   }catch(e){halt();take.disabled=false;review.disabled=false;toast('Unable to play take. '+e.message)}
  }
  take.onclick=()=>start(false);review.onclick=()=>start(true);
 }
 function highway(){
  const {plan,tracks}=getSession();
  openControllerRun({ctx,plan,tracks,dialog,modal,bindMidi,toast});
 }
 return {open,stats,highway};
}
export function flxMove([status,cc,value]){
 if(status===0xb6&&cc===23)return ['hp',Math.max(0,(value-64)/63)];
 if(status!==0xb0&&status!==0xb1)return null;
 const deck=status===0xb0?'a':'b';
 if(cc===19)return [deck,.82*value/127];
 if(cc===15)return [deck+'l',-30+30*Math.min(1,value/64)];
 return null;
}
const laneNames={
 bplay:'B Play',aplay:'A Play',aloop:'A Loop',bloop:'B Loop',bmonitor:'B Cue',amonitor:'A Cue',
 a:'A Fader',b:'B Fader',al:'A Low',bl:'B Low',hp:'A CFX'
};
const diagramKeys={a:'afader',b:'bfader',al:'alow',bl:'blow',hp:'afilter'};
const physical=(key,value)=>key==='hp'?.5+value*.5:key.endsWith('l')?.5*normalized(key,value):normalized(key,value);
export function controllerChart(plan){
 const notes=[{key:'bplay',beat:0,label:'Press'}];
 if(plan.id==='cut')notes.push({key:'bmonitor',beat:8,label:'Press'});
 if(plan.id==='loop')notes.push({key:'aloop',beat:0,label:'Loop'},{key:'aloop',beat:(plan.bars-1)*4,label:'Exit'});
 for(const [key,curve] of Object.entries(mixShape(plan.id,plan.bars))){
  for(let i=1;i<curve.length;i++){
   const [end,value]=curve[i],[start,previous]=curve[i-1];
   if(value===previous)continue;
   // Use a midpoint on gradual sweeps and an endpoint for the final position.
   for(const fraction of (end-start>=2?[.5,1]:[1])){
    const target=physical(key,previous+(value-previous)*fraction);
    const pct=Math.round(target*100);
    const label=pct===50&&(key==='hp'||key.endsWith('l'))?'Noon':pct+'%';
    notes.push({key,beat:4*(start+(end-start)*fraction),target,direction:Math.sign(value-previous),label});
   }
  }
 }
 return notes.sort((a,b)=>a.beat-b.beat);
}
export function controllerInput([status,number,value]){
 if(!Number.isFinite(value))return null;
 const deck=status&15,kind=status&240;
 if(kind===144&&value>0){
  const side=deck===0?'a':'b';
  if(deck<2&&[11,77,84].includes(number))return {key:side+({11:'play',77:'loop',84:'monitor'})[number]};
  return {key:'other',name:'Other button'};
 }
 if(kind!==176||number>=32)return null;
 if(deck<2&&[19,15].includes(number))return {key:(deck?'b':'a')+(number===15?'l':''),value:value/127};
 if(deck===6&&number===23)return {key:'hp',value:value/127};
 return {key:'other',name:'Other knob or fader',value:value/127};
}
export function judgeInput(notes,input,beat,previous,window){
 const compatible=notes.filter(n=>!n.result&&n.key===input.key&&Math.abs(beat-n.beat)<=window);
 for(const n of compatible.sort((a,b)=>Math.abs(a.beat-beat)-Math.abs(b.beat-beat))){
  if(n.target!==undefined){
   if(!Number.isFinite(previous)||!Number.isFinite(input.value))continue;
   const progress=(input.value-previous)*n.direction;
   const reached=(input.value-n.target)*n.direction>=-.025;
   const approached=(previous-n.target)*n.direction<0 && Math.abs(input.value-n.target)<=.065;
   if(progress<=0||!reached||!approached)continue;
  }
  n.result='hit';n.offset=beat-n.beat;return n;
 }
 return null;
}
function openControllerRun({ctx,plan,tracks,dialog,modal,bindMidi,toast}){
 const beatLength=60/tracks[0].bpm,windowBeats=.55;
 let notes=controllerChart(plan),lanes=[...new Set(notes.map(n=>n.key))],positions={},ready=false;
 let playing=null,pending=false,closed=false,frame=0,markers=[],lastHighlight='',lastWrong=0;
 dialog('Controller run',`<div class="practiceintro"><span class="eyebrow">${plan.level} · ${tracks[0].bpm} BPM</span><h3>${plan.name}</h3><p>Follow the reference mix. Press the named button or reach the marked knob or fader position as its block crosses the line. Percentages show physical travel.</p></div><div class="takebuttons"><button class="button" id="laneMidi">Connect DDJ-FLX4</button><button class="primary" id="laneStart" disabled>Start scored run</button><button class="button" id="lanePreview">Preview cues</button></div><p id="laneDevice" role="status">Preview works without a controller.</p><details class="notes" id="laneSetup"><summary>Check starting positions</summary><p>Move each control slightly and return it to the indicated position so the FLX4 reports its value.</p><div id="lanePositions"></div></details><div class="lanehead"><strong id="laneClock">Ready</strong><span id="laneScore">0 / ${notes.length}</span></div><div class="highway" style="--lanes:${lanes.length}"><div class="roadlabels">${lanes.map(k=>'<span>'+laneNames[k]+'</span>').join('')}</div><div class="road"><div class="hitline"></div><div id="blocks"></div></div></div><div id="laneFeedback" role="status">Four clicks count you in. Start A up and B down. Set B LOW ${['bridge','cut'].includes(plan.id)?'at noon':'fully down'}, A LOW at noon and CFX centred.</div><div id="laneMap" class="takemap"></div><div id="laneSummary"></div>`);
 const $=id=>document.getElementById(id),start=$('laneStart'),preview=$('lanePreview'),feedback=$('laneFeedback'),clock=$('laneClock');
 const setupKeys=[...new Set(['a','b',...lanes.filter(k=>['al','bl','hp'].includes(k))])];
 const observed={},initial=initialState(plan);
 function showSetup(){
  $('lanePositions').innerHTML=setupKeys.map(k=>{
   const goal=physical(k,initial[k]),value=observed[k];
   const name=k.endsWith('l')||k==='hp'?Math.abs(goal-.5)<.01?'noon':'minimum':goal===0?'down':'up';
   const state=value===undefined?'Awaiting movement':Math.abs(value-goal)<.065?'Ready':'Adjust';
   return '<div class="setuprow"><span>'+laneNames[k]+' &middot; '+name+'</span><b>'+state+'</b></div>';
  }).join('');
 }
 showSetup();
 function score(){return notes.filter(n=>n.result==='hit').length}
 function buttons(){start.disabled=pending||!!playing?.preview||(!ready&&!playing);preview.disabled=pending||!!playing&&!playing.preview;preview.textContent=playing?.preview?'Stop preview':'Preview cues';start.textContent=playing&&!playing.preview?'Stop run':'Start scored run'}
 function draw(at){
  const next=notes.find(n=>!n.result&&n.beat>=at-windowBeats);
  const highlight=next?notes.filter(n=>!n.result&&n.beat===next.beat).map(n=>diagramKeys[n.key]??n.key):[];
  if(highlight.join()!==lastHighlight){$('laneMap').innerHTML=controller(highlight);lastHighlight=highlight.join()}
  for(const [i,n] of notes.entries()){
   const y=80-(n.beat-at)*10;
   const m=markers[i];m.hidden=y<0||y>103;
   if(!m.hidden){m.style.top=y+'%';m.dataset.result=n.result??''}
  }
  $('laneScore').textContent=playing?.preview?'Preview':score()+' / '+notes.length;
 }
 function reset(){
  notes=controllerChart(plan);lastHighlight='reset';
  $('blocks').innerHTML=notes.map(n=>`<span class="roadnote" style="--lane:${lanes.indexOf(n.key)}" title="${laneNames[n.key]} · ${n.label}">${n.label}</span>`).join('');
  markers=[...$('blocks').children];draw(-4);
 }
 function stop(completed){
  if(!playing)return;
  const wasPreview=playing.preview;playing.audio.stop();playing.cancel();playing=null;cancelAnimationFrame(frame);buttons();
  if(closed)return;
  clock.textContent=completed?'Finished':'Stopped';
  showSetup();if(!completed||wasPreview){feedback.textContent=wasPreview?'Preview ended. Connect the FLX4 for a scored run.':'Run stopped.';return}
  for(const n of notes)if(!n.result)n.result='miss';
  const hits=score(),percent=Math.round(100*hits/notes.length);
  feedback.textContent=hits+' of '+notes.length+' cues hit · '+percent+'%';
  $('laneSummary').innerHTML='<details open class="notes"><summary>Cue review</summary>'+notes.map(n=>`<p>Bar ${Math.floor(n.beat/4)+1} · ${laneNames[n.key]} · ${n.label} — ${n.result==='hit'?timing(n.offset):'Missed'}</p>`).join('')+'</details>';
  try{logAttempt({kind:'controller',date:Date.now(),score:percent,lesson:plan.name+' · Controller run',pair:tracks.map(t=>t.name).join(' → ')})}catch{toast('Practice log storage unavailable.')}
 }
 function timing(offset){const ms=Math.round(offset*beatLength*1000);return ms===0?'On time':Math.abs(ms)+' ms '+(ms<0?'early':'late')}
 function audioTime(stamp){
  const ts=ctx.getOutputTimestamp?.();
  if(ts?.performanceTime>0&&Number.isFinite(stamp))return ts.contextTime+(stamp-ts.performanceTime)/1000;
  return ctx.currentTime;
 }
 function receive(data,stamp){
  const input=controllerInput(data);if(!input)return;
  const previous=positions[input.key];if(input.value!==undefined){positions[input.key]=input.value;observed[input.key]=input.value;if(!playing)showSetup()}
  const name=laneNames[input.key]??input.name;
  if(!playing){feedback.textContent='Input received · '+name+(input.value===undefined?'':' · '+Math.round(input.value*100)+'%');return}
  if(playing.preview)return;
  const at=(audioTime(stamp)-playing.when)/beatLength;
  const n=judgeInput(notes,input,at,previous,windowBeats);
  if(n){feedback.textContent='Hit · '+name+' · '+timing(n.offset);draw(at)}
  else if(input.value===undefined||(!lanes.includes(input.key)&&performance.now()-lastWrong>500)){
   feedback.textContent=name+' · no matching cue now';lastWrong=performance.now();
  }
 }
 bindMidi($('laneMidi'),$('laneDevice'),receive,connected=>{ready=connected;if(!ready){positions={};for(const k of setupKeys)delete observed[k];showSetup()}if(!ready&&playing&&!playing.preview)stop(false);buttons()});
 async function begin(isPreview){
  if(playing){stop(false);return}
  if(pending||(!isPreview&&!ready))return;
  pending=true;buttons();
  try{
   await ctx.resume();if(closed||(!isPreview&&!ready))return;
   const lead=ctx.currentTime+.09,when=lead+beatLength*4;
   const audio=sound(ctx,tracks,plan,0,{when});
   playing={audio,when,preview:isPreview,cancel:countIn(ctx,lead,beatLength)};
   const initial=initialState(plan);for(const k of Object.keys(initial))positions[k]??=physical(k,initial[k]);
   $('laneSummary').textContent='';feedback.textContent=isPreview?'Preview · listen and follow the blocks':'Listen for beat one';reset();
   const tick=()=>{
    if(!playing||closed)return;
    const at=(audioTime(performance.now())-when)/beatLength;
    for(const n of notes)if(!n.result&&at>n.beat+windowBeats){n.result=isPreview?'preview':'miss';if(!isPreview)feedback.textContent='Missed · '+laneNames[n.key]+' · '+n.label}
    draw(at);if(at>=plan.bars*4){stop(true);return}
    clock.textContent=at<0?'Count in · '+Math.min(4,Math.max(1,5+Math.floor(at))):'Bar '+(1+Math.floor(at/4))+' · Beat '+(1+Math.floor(at)%4);
    frame=requestAnimationFrame(tick);
   };tick();
  }catch(e){stop(false);feedback.textContent='Unable to start. '+e.message}finally{pending=false;if(!closed)buttons()}
 }
 start.onclick=()=>begin(false);preview.onclick=()=>begin(true);
 modal.addEventListener('close',()=>{closed=true;stop(false)},{once:true});reset();
}
