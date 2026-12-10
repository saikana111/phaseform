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
 function stats(){
  const rows=history();
  dialog('Practice log',rows.length?`<p>Recent completed takes on this browser. Mixer takes show reference match. Downbeat drills show launch timing.</p>${rows.slice(0,30).map(r=>`<article class="logrow"><div><strong>${escape(r.lesson)}</strong><p>${escape(r.pair)} · ${escape(new Date(r.date).toLocaleString())}</p></div><b>${r.kind==='launch'?escape(Math.abs(r.ms))+' ms '+(r.ms<0?'early':'late'):escape(r.score)+'%'}</b></article>`).join('')}`:'<p>Your first completed mixer take will appear here. Open a lesson and choose Practice mix.</p>');
 }
 function open(){
  halt();const {plan,tracks}=getSession(),guide=coaching[plan.id],shape=mixShape(plan.id,plan.bars);
  const keys=Object.keys(shape).filter(k=>shape[k].length>1),state=initialState(plan);
  const sameTake=last&&last.plan.id===plan.id&&last.tracks.every((t,i)=>t===tracks[i])&&last.plan.cues.every((v,i)=>v===plan.cues[i]);
  const shortcut=plan.id==='cut'?'Cut to B':plan.id==='filter'?'Restore B low':plan.id==='bridge'?'Finish on B':'Swap lows';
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
  midi.onclick=async()=>{
   if(port){disconnect();status.textContent='Controller disconnected.';midi.textContent='Connect DDJ-FLX4';return}
   midi.disabled=true;
   try{
    if(!navigator.requestMIDIAccess)throw Error('Open the local trainer in Chrome or Edge for Web MIDI.');
    const access=await navigator.requestMIDIAccess();
    const input=[...access.inputs.values()].find(i=>/DDJ[ -]?FLX4/i.test(i.name)&&i.state==='connected');
    if(!input)throw Error('No FLX4 input available. Connect via USB and release the MIDI port in other DJ software.');
    await input.open();if(!midi.isConnected||!modal.open){await input.close();return}
    port=input;port.onmidimessage=e=>{const m=flxMove(e.data);if(m&&keys.includes(m[0]))move(...m)};
    port.onstatechange=()=>{if(input.state==='disconnected'){disconnect();midi.textContent='Connect DDJ-FLX4';status.textContent='Controller unplugged. The on-screen mixer is available.'}};
    midi.textContent='Disconnect FLX4';status.textContent='Set channel A up, B down and the knobs to the shown starting values. During a take the hardware drives this browser mixer.';
   }catch(e){status.textContent=e.message}finally{midi.disabled=false}
  };
  gesture.onclick=()=>{if(['cut','bridge'].includes(plan.id)){move('a',0);move('b',.82)}else{if(plan.id!=='filter')move('al',-30);move('bl',0)}};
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
 return {open,stats};
}
export function flxMove([status,cc,value]){
 if(status===0xb6&&cc===23)return ['hp',Math.max(0,(value-64)/63)];
 if(status!==0xb0&&status!==0xb1)return null;
 const deck=status===0xb0?'a':'b';
 if(cc===19)return [deck,.82*value/127];
 if(cc===15)return [deck+'l',-30+30*Math.min(1,value/64)];
 return null;
}
