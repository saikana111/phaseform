import {recipes,study,synth,choices,placements,handoffBar,recommend,sound} from './audio.js';
import {additionalSteps,coaching,sources,sourceLinks} from './curriculum.js';
import {practiceStudio,logAttempt} from './practice.js';
import {controller} from './controller.js';
const $=id=>document.getElementById(id),ctx=new AudioContext();
const tracks=[synth(ctx,0),synth(ctx,1)];
let recipe=recipes[1],plan,steps,pos=0,player=null,origin=0,active=-1,timer,request=0,referenceFrame=0;
const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
const stamp=n=>time(n)+'.'+String(Math.floor(n*100)%100).padStart(2,'0');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bar=()=>240/tracks[0].bpm,total=()=>bar()*recipe.bars;
function toast(s){$('status').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('status').textContent='',4500)}
function cues(r,list=tracks){
 if(!r)return [null,null];
 return placements(list,r)[0]?.rows.map(v=>v.at)??[null,null];
}
function stepData(){if(additionalSteps[recipe.id])return additionalSteps[recipe.id];
 const mid=recipe.bars/2,loop=recipe.id==='loop';
 if(recipe.id==='cut')return [
 [0,'Start the silent lead-in','B · PLAY / PAUSE','Launch B on A’s downbeat with B’s fader closed. Keep both LOW knobs at noon.',['bplay','bfader']],
 [2,'Check the kicks','B · HEADPHONE CUE','Monitor B in headphones. Count two more bars and correct any drift with the jog.',['bmonitor']],
 [4,'Cut to deck B','A + B · CHANNEL FADERS','On beat one, close A and open B together. Listen for a single clean kick.',['afader','bfader']]];
 return [
 [0,loop?'Loop A and launch B':'Launch the incoming deck',loop?'A · 4 BEAT / EXIT   +   B · PLAY':'B · PLAY / PAUSE',loop?'Engage A’s four-beat loop on the downbeat and start B. Begin opening B’s fader with its LOW fully down.':'Start B on beat one with its LOW fully down. Begin raising B’s channel fader to introduce the percussion.',loop?['aloop','bplay']:['bplay','blow']],
 [mid/2,'Build the percussion layer','B · CHANNEL FADER','Continue raising B until its hats sit alongside A. Reach your matched channel level one bar before the swap.',['bfader']],
 [mid,'Exchange the kicks','A + B · LOW EQ','On the downbeat, turn A’s LOW fully down and return B’s LOW to noon within one beat. Begin easing A’s fader down.',['alow','blow']],
 [recipe.bars-1,loop?'Release the loop':'Complete the handoff',loop?'A · 4 BEAT / EXIT':'A · CHANNEL FADER',loop?'With A’s fader now closed, press 4 BEAT / EXIT again. Leave B playing at its matched level.':'Finish closing A. Listen through the final bar with B carrying the full low end.',['afader',...(loop?['aloop']:[])]]];
}
function wave(t,d){
 const color=d?'#ff986c':'#c2f66b',max=Math.max(...t.peaks,.001),start=plan.cues[d]/t.duration*600,end=Math.min(600,start+(recipe.id==='loop'&&!d?1:recipe.bars)*240/t.bpm/t.duration*600);
 let w='';for(let i=0;i<240;i++){let h=Math.max(1,t.peaks[i]/max*44);w+=`<rect x="${i*2.5}" y="${28-h/2}" width="1.7" height="${h}" fill="${color}" opacity="${i*2.5>=start&&i*2.5<end?1:.64}"/>`}
 return `<svg class="wave" viewBox="0 0 600 56" preserveAspectRatio="none" role="img" aria-label="Track energy waveform with selected mix window"><rect x="${start}" width="${end-start}" height="56" fill="${color}" opacity=".10"/>${w}<path d="M ${start} 0 v56" stroke="${color}"/><path d="M ${start} 0 h8 l-8 8z" fill="${color}"/></svg>`;
}
function render(){
 plan={...recipe,cues:cues(recipe)};steps=stepData();active=-1;
 $('lessonName').textContent=recipe.name;$('level').textContent=recipe.level;
 $('decks').innerHTML=tracks.map((t,d)=>`<article class="deck ${d?'b':''}"><div class="deckhead"><div><span class="decktag">DECK ${d?'B':'A'}</span><span class="direction">${d?'Incoming':'Outgoing'}</span></div><button class="edit" data-grid="${d}" title="Edit beatgrid" aria-label="Edit deck ${d?'B':'A'} beatgrid">⚙</button></div><h3>${escape(t.name)}</h3>${wave(t,d)}<div class="deckfoot"><span><b>${t.bpm} BPM</b> · ${time(t.duration)}</span><button class="cuepick" data-cues="${d}" title="Audition and choose cue">CUE &nbsp;${stamp(plan.cues[d])} ⌄</button></div></article>`).join('');
 $('analysis').innerHTML=`<p>Load the same files into Serato. Set A to ${tracks[0].bpm} BPM and match B to it (${((tracks[0].bpm/tracks[1].bpm-1)*100).toFixed(2)}% tempo). Verify the kicks in headphones. Centre the crossfader and filters, disable Smart Fader, match channel gains and leave headroom.</p><p>Start A before ${stamp(plan.cues[0])}. Cue B at ${stamp(plan.cues[1])} with its channel closed. Start the lesson on A’s marked downbeat. ${['cut','bridge'].includes(recipe.id)?'Leave both LOW knobs at noon.':'Start with A’s LOW at noon and B’s LOW fully down.'}</p><p>The shaded waveform sections mark the source material used. The trainer scores four-bar boundaries using local energy and contrast, favouring later material on A and earlier material on B. Check phrase alignment by ear. The gear on each deck adjusts tempo and the grid anchor.</p><p>${tracks.some(t=>t.demo)?'The preloaded tracks are synthesized practice loops. Download the WAVs to rehearse the same cues in Serato. ':''}The demo plays locally at matched speed. Use Practice mix to connect the FLX4 to the browser, or follow the controller guide separately in Serato.</p>`;
 tracks.forEach((t,d)=>{if(t.demo){const b=document.createElement('button');b.className='button';b.dataset.wav=d;b.textContent='Download '+t.name+' · WAV';$('analysis').append(b)}});
 const chosen=tracks.map((t,d)=>choices(t,d,recipe).find(c=>c.at===plan.cues[d]));
 $('coachline').innerHTML='<div><span class="eyebrow">LISTEN FOR</span><p>'+coaching[recipe.id].listen+'</p></div><div><span class="eyebrow">SELECTED PASSAGES</span><p>'+chosen.map((v,d)=>(d?'B':'A')+' · Bar '+v.bar+' · '+v.label).join('<br>')+'</p></div>';
 $('seek').max=total();syncUI();
}
function syncUI(){
 const ix=steps.findLastIndex(s=>s[0]*bar()<=pos+.001);
 if(ix!==active){active=ix;const s=steps[ix];$('target').textContent=s[2];$('action').textContent=s[1];$('map').innerHTML=controller(s[4]);
 $('steps').innerHTML=steps.map((v,i)=>`<button class="step ${i===ix?'active':''}" data-step="${i}" aria-pressed="${i===ix}"><span class="num">${String(i+1).padStart(2,'0')}</span><span><span class="stepbar">BAR ${String(v[0]+1).padStart(2,'0')} · BEAT 1</span><strong>${v[1]}</strong>${i===ix?'<p>'+v[3]+'</p>':''}</span></button>`).join('')}
 $('seek').value=pos;$('clock').textContent=time(pos)+' / '+time(total());$('play').textContent=player?'Ⅱ  Pause demo':'▶  Play demo';
}
function stop(){request++;cancelAnimationFrame(referenceFrame);if(player){pos=Math.min(total(),Math.max(0,ctx.currentTime-origin));player.stop();player=null}syncUI()}
function tick(){if(!player)return;pos=Math.max(0,ctx.currentTime-origin);if(pos>=total()){stop();return}syncUI();referenceFrame=requestAnimationFrame(tick)}
async function play(){const token=++request;try{await ctx.resume();if(token!==request)return;if(pos>=total()-.01)pos=0;player=sound(ctx,tracks,plan,pos);origin=player.when-pos;tick()}catch(e){toast('Audio playback failed. '+e.message)}}
function seek(at){const resume=!!player;stop();pos=at;syncUI();if(resume&&pos<total())play()}
function dialog(title,html){stop();$('modalTitle').textContent=title;$('modalBody').innerHTML=html;if(!$('modal').open)$('modal').showModal()}
function library(){
 const suggested=recommend(tracks);
 dialog('Technique library',recipes.map((r,i)=>{const ok=cues(r).every(v=>v!==null);
 return '<article class="lessoncard"><span class="eyebrow">'+r.level+' · '+r.bars+' BARS</span><h3>'+r.name+'</h3><p>'+r.description+'</p><details><summary>Listening drill &amp; sources</summary><p>'+coaching[r.id].listen+'</p><p>'+coaching[r.id].repair+'</p><div class="refs">'+sourceLinks(coaching[r.id].refs)+'</div></details><button class="button" data-recipe="'+i+'" '+(ok?'':'disabled')+'>'+(ok?'Open lesson':'Longer passage required')+'</button> '+(suggested===i?'<span class="chip">Suggested for this pair</span>':'')+'</article>'}).join(''));
}
$('choose').onclick=$('library').onclick=library;$('studio').onclick=()=>window.scrollTo(0,0);$('close').onclick=()=>$('modal').close();
$('play').onclick=()=>player?stop():play();$('reset').onclick=()=>seek(0);$('seek').oninput=e=>seek(Number(e.target.value));
$('steps').onclick=e=>{const b=e.target.closest('[data-step]');if(b)seek(steps[Number(b.dataset.step)][0]*bar())};
$('decks').onclick=e=>{const picker=e.target.closest('[data-cues]');if(picker){pickCue(Number(picker.dataset.cues));return}const b=e.target.closest('[data-grid]');if(!b)return;const d=Number(b.dataset.grid),t=tracks[d];dialog('Deck '+(d?'B':'A')+' beatgrid',`<p>Enter the BPM from Serato and the time of a confirmed phrase downbeat. Cue selection starts at this anchor.</p><form id="grid"><div class="gridfields"><label>Tempo (BPM)<input name="tempo" type="number" step=".01" min="40" max="300" value="${t.bpm}" required></label><label>Downbeat (seconds)<input name="phase" type="number" min="0" max="${t.duration}" step=".001" value="${t.phase.toFixed(3)}" required></label></div><div class="gridtools"><button class="button" type="button" data-tempo=".5">Half BPM</button><button class="button" type="button" data-tempo="2">Double BPM</button><button class="button" type="button" data-nudge="-1">Earlier by 1 beat</button><button class="button" type="button" data-nudge="1">Later by 1 beat</button></div><div class="takebuttons"><button type="button" class="button" id="gridListen">Hear grid</button><button class="primary">Apply grid</button></div><p id="gridHint">Listen for the accented click on beat one. Compare four bars with the kick before applying.</p></form>`);
 setupGridPreview($('grid'),t);
 $('grid').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),next={...t,picks:{},bpm:Number(f.get('tempo')),phase:Number(f.get('phase'))};const proposed=[...tracks];proposed[d]=next;if(!cues(recipe,proposed).every(v=>v!==null)){toast('This grid leaves too little audio for the lesson. Choose an earlier anchor.');return}tracks[d]=next;pos=0;render();$('modal').close()}}
$('modalBody').onclick=e=>{const b=e.target.closest('[data-recipe]');if(b){recipe=recipes[Number(b.dataset.recipe)];pos=0;render();$('modal').close()}};
$('import').onclick=()=>{dialog('Import tracks','<p>Choose one or both audio files. Analysis runs on this computer. WAV and MP3 are supported in modern browsers.</p><form id="files">'+tracks.map((t,i)=>`<label class="upload"><strong>Deck ${i?'B · Incoming':'A · Outgoing'}</strong><small>Currently loaded · ${escape(t.name)}</small><input type="file" accept="audio/*,.wav,.mp3,.aiff,.flac" name="file${i}"></label>`).join('')+'<p role="status" id="loadmsg"></p><button class="primary" id="load">Analyze tracks</button></form>');
 $('files').onsubmit=async e=>{e.preventDefault();const form=e.target,files=[form.file0.files[0],form.file1.files[0]],msg=$('loadmsg');if(!files.some(Boolean)){msg.textContent='Choose at least one file.';return}
 const proposed=[...tracks];$('load').disabled=true;try{for(let i=0;i<2;i++){if(!files[i])continue;msg.textContent='Analyzing '+files[i].name+'…';const buf=await ctx.decodeAudioData(await files[i].arrayBuffer());proposed[i]=study(buf,files[i].name.replace(/\.[^.]+$/,''));proposed[i].file=files[i]}
 if(!form.isConnected||!$('modal').open)return;
 if(cues(recipe,proposed).includes(null))throw Error('This technique needs a longer passage. Choose longer tracks or select a shorter technique before importing.');
 tracks.splice(0,2,...proposed);pos=0;render();$('modal').close();toast('Tracks ready · '+recipe.name)}catch(err){msg.textContent='Import failed. '+err.message}finally{form.querySelector('button').disabled=false}}
};
render();
function downloadPractice(deck){
 const track=tracks[deck],audio=track.buffer.getChannelData(0),bytes=new ArrayBuffer(44+audio.length*2),view=new DataView(bytes);
 const tag=(offset,s)=>[...s].forEach((ch,i)=>view.setUint8(offset+i,ch.charCodeAt(0)));
 tag(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,track.buffer.sampleRate,true);view.setUint32(28,track.buffer.sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,audio.length*2,true);
 for(let i=0;i<audio.length;i++)view.setInt16(44+i*2,Math.max(-1,Math.min(1,audio[i]))*32767,true);
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));link.href=url;link.download=track.name+'.wav';link.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
}
$('analysis').onclick=e=>{const b=e.target.closest('[data-wav]');if(b)downloadPractice(Number(b.dataset.wav))};


const practice=practiceStudio({ctx,getSession:()=>({plan,tracks,steps}),dialog,toast,escape});
$('highway').onclick=practice.highway;$('practice').onclick=practice.open;$('journal').onclick=practice.stats;
$('research').onclick=()=>dialog('Research notebook','<p>These lessons adapt published DJ techniques to two-deck schranz practice. Bar counts, mixer curves and scoring targets are Phaseform exercises.</p>'+Object.entries(sources).map(([id,[publisher,title,url,note]])=>`<article class="lessoncard"><div class="eyebrow">${publisher.toUpperCase()}</div><h3>${title}</h3><p>${note}</p><div class="refs">${sourceLinks([id])}</div></article>`).join(''));
let audition=null,auditionToken=0;
function stopPreview(){auditionToken++;if(audition){try{audition.stop()}catch{}audition.disconnect();audition=null}}
$('modal').addEventListener('close',stopPreview);
function pickCue(d){
 const t=tracks[d],ranked=choices(t,d,recipe),sorted=[...ranked].sort((a,b)=>a.at-b.at);
 dialog('Choose deck '+(d?'B':'A')+' cue',`<p>Audition four-bar boundaries at original speed. Low-end estimates compare each passage to the stronger sections of this track. Confirm the first beat and the arrangement by ear.</p><label>Source passage<select id="passage">${sorted.map(v=>`<option value="${v.at}" ${v.at===plan.cues[d]?'selected':''}>Bar ${v.bar} · ${stamp(v.at)} · ${v.label}${v===ranked[0]?' · Suggested':''}</option>`).join('')}</select></label><div class="takebuttons"><button class="button" id="audition">Audition 2 bars</button><button id="applycue" class="primary">Use this cue</button></div>`);
 $('passage').onchange=stopPreview;
 $('audition').onclick=async()=>{stopPreview();const token=auditionToken;try{await ctx.resume();if(token!==auditionToken||!$('modal').open)return;
 const src=ctx.createBufferSource();src.buffer=t.buffer;const vol=ctx.createGain();vol.gain.value=.65;src.connect(vol).connect(ctx.destination);
 const at=Number($('passage').value);src.start(0,at,Math.min(t.duration-at,480/t.bpm));audition=src;
 }catch(e){toast('Preview failed. '+e.message)}};
 $('applycue').onclick=()=>{t.picks={...t.picks,[recipe.id]:Number($('passage').value)};pos=0;render();$('modal').close()};
}
function sessionDB(){
 return new Promise((resolve,reject)=>{const req=indexedDB.open('phaseform.sessions',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('sessions');
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
}
async function sessionIO(save){
 const db=await sessionDB();
 try{return await new Promise((resolve,reject)=>{
 const tx=db.transaction('sessions',save?'readwrite':'readonly'),store=tx.objectStore('sessions');
 const req=save?store.put({recipe:recipe.id,tracks:tracks.map(t=>({name:t.name,file:t.file,bpm:t.bpm,phase:t.phase,picks:t.picks}))},'current'):store.get('current');
 tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error||Error('Session storage unavailable'));tx.onerror=()=>reject(tx.error);
 })}finally{db.close()}
}
$('save').onclick=async()=>{try{await sessionIO(true);toast('Saved this pair, grids, cues and lesson on this browser.')}catch(e){toast('Save failed. '+e.message)}};
$('restore').onclick=async()=>{const b=$('restore');b.disabled=true;document.querySelector('main').inert=true;
 try{const data=await sessionIO(false);if(!data){toast('Save a session first.');return}
 const restored=await Promise.all(data.tracks.map(async(v,d)=>{const t=v.file?study(await ctx.decodeAudioData(await v.file.arrayBuffer()),v.name,v.bpm):synth(ctx,d);return {...t,...v,demo:!v.file}}));
 const selected=recipes.find(r=>r.id===data.recipe);if(!selected||cues(selected,restored).includes(null))throw Error('Saved cues are unavailable.');
 stop();tracks.splice(0,2,...restored);recipe=selected;pos=0;render();toast('Saved session loaded.')
 }catch(e){toast('Load failed. '+e.message)}finally{document.querySelector('main').inert=false;b.disabled=false}};
$('launchDrill').onclick=()=>{
 const beat=60/tracks[0].bpm,measure=4*beat;
 dialog('Downbeat drill',`<div class="eyebrow">PHRASE TIMING · DECK B</div><h3>Catch the fifth bar</h3><p>Listen to four bars of A and start B on the next one. Both decks use the current cues and matched tempo. Listen for two kick attacks if your launch lands wide.</p><div class="takemap">${controller(['bplay'])}</div><label><input type="checkbox" id="countHint"> Show bar counter</label><div class="beatread" id="drillRead" aria-live="polite">Ready</div><div class="takebuttons"><button class="primary" id="listenA">Start deck A</button><button class="button" id="launchB" disabled>Launch B · Space</button></div><p id="drillResult"></p><div class="refs">${sourceLinks(['phrase','hardware'])}</div>`);
 const listen=$('listenA'),launch=$('launchB'),hint=$('countHint'),read=$('drillRead'),result=$('drillResult');
 let voices=[],startAt=0,hit=false,frame=0,trial=0;
 function cleanup(){trial++;cancelAnimationFrame(frame);for(const s of voices){try{s.stop()}catch{}s.disconnect()}voices=[];listen.disabled=false;launch.disabled=true}
 $('modal').addEventListener('close',cleanup,{once:true});
 function voice(d,when,span){
  const t=tracks[d],node=ctx.createBufferSource(),gain=ctx.createGain();node.buffer=t.buffer;node.playbackRate.value=tracks[0].bpm/t.bpm;gain.gain.value=.45;
  const sourceBar=240/t.bpm;node.loop=true;node.loopStart=plan.cues[d];node.loopEnd=Math.min(t.duration,plan.cues[d]+sourceBar*(d?1:Math.min(4,Math.floor((t.duration-plan.cues[d])/sourceBar+1e-5))));
  node.connect(gain).connect(ctx.destination);node.start(when,plan.cues[d]);node.stop(when+span);voices.push(node);
 }
 listen.onclick=async()=>{
  cleanup();const token=trial;listen.disabled=true;
  try{await ctx.resume();if(token!==trial||!listen.isConnected||!$('modal').open)return;
  hit=false;result.textContent='';startAt=ctx.currentTime+.1;voice(0,startAt,measure*6);launch.disabled=false;launch.focus();
  function tick(){
   const elapsed=ctx.currentTime-startAt;
   if(elapsed>=6*measure){cleanup();read.textContent='Ready for another pass';if(!hit)result.textContent='No launch registered. Count four groups of four, then press Space.';return}
   read.textContent=hint.checked?'Bar '+Math.max(1,1+Math.floor(elapsed/measure))+' · Beat '+(Math.floor(Math.max(0,elapsed)/beat)%4+1):'Listen to deck A';frame=requestAnimationFrame(tick);
  }tick();
  }catch(e){cleanup();toast(e.message)}
 };
 launch.onclick=()=>{
  if(hit||launch.disabled)return;hit=true;launch.disabled=true;
  const at=ctx.currentTime,delta=(at-startAt-4*measure),ms=Math.round(Math.abs(delta)*1000);
  try{logAttempt({kind:"launch",date:Date.now(),ms:Math.round(delta*1000),lesson:"Downbeat drill",pair:tracks.map(t=>t.name).join(" → ")})}catch{toast("Practice log storage unavailable.")}
  voice(1,at,Math.min(2*measure,Math.max(.08,startAt+6*measure-at)));
  result.textContent=ms+' ms '+(delta<0?'early':'late')+' · '+Math.abs(delta/beat).toFixed(2)+' beats from the target. '+(Math.abs(delta)<beat*.2?'Repeat with the counter hidden.':'Say “one” on each bar and anticipate the fifth downbeat.');
 };
 $('modalBody').onkeydown=e=>{if(e.code==='Space'&&!e.repeat&&!launch.disabled){e.preventDefault();launch.click()}};
};

function setupGridPreview(form,track){
 const tempo=form.elements.tempo,phase=form.elements.phase,listen=$('gridListen'),hint=$('gridHint');
 let sounds=[],generation=0,running=false;
 function clear(){
  generation++;running=false;listen.textContent='Hear grid';
  for(const node of sounds){node.onended=null;try{node.stop()}catch{}node.disconnect()}
  sounds=[];
 }
 function update(){
  clear();
  const bpm=tempo.valueAsNumber,anchor=phase.valueAsNumber;
  for(const b of form.querySelectorAll('[data-tempo]')){
   const value=bpm*Number(b.dataset.tempo);b.disabled=!Number.isFinite(value)||value<40||value>300;
  }
  for(const b of form.querySelectorAll('[data-nudge]')){
   const value=anchor+Number(b.dataset.nudge)*60/bpm;b.disabled=!Number.isFinite(value)||value<0||value>=track.duration;
  }
 }
 form.addEventListener('input',update);
 form.addEventListener('click',e=>{
  if(e.target.dataset.tempo)tempo.value=Number((tempo.valueAsNumber*Number(e.target.dataset.tempo)).toFixed(2));
  else if(e.target.dataset.nudge)phase.value=(phase.valueAsNumber+Number(e.target.dataset.nudge)*60/tempo.valueAsNumber).toFixed(3);
  else return;
  update();
 });
 listen.onclick=async()=>{
  if(running){clear();return}
  if(!form.reportValidity())return;
  const beat=60/tempo.valueAsNumber,anchor=phase.valueAsNumber,duration=Math.min(16*beat,track.duration-anchor);
  if(duration<=0){hint.textContent='Choose an anchor before the end of the audio.';return}
  const token=++generation;running=true;listen.textContent='Stop grid';
  try{
   await ctx.resume();if(token!==generation||!form.isConnected||!$('modal').open)return;
   const start=ctx.currentTime+.05,source=ctx.createBufferSource(),gain=ctx.createGain();
   source.buffer=track.buffer;gain.gain.value=.62;source.connect(gain).connect(ctx.destination);
   sounds.push(source);source.onended=clear;source.start(start,anchor,duration);
   for(let i=0;i<16&&i*beat<duration;i++){
    const click=ctx.createOscillator(),level=ctx.createGain(),at=start+i*beat;
    click.frequency.value=i%4?850:1400;level.gain.setValueAtTime(i%4?.12:.2,at);
    level.gain.exponentialRampToValueAtTime(.001,at+.045);click.connect(level).connect(ctx.destination);
    sounds.push(click);click.start(at);click.stop(at+.05);
   }
  }catch(e){clear();hint.textContent='Grid preview failed. '+e.message}
 };
 $('modal').addEventListener('close',clear,{once:true});update();
}
$('compare').onclick=()=>{
 const pairs=placements(tracks,recipe),point=handoffBar(recipe),lead=Math.max(0,point-2);
 let playing=null,timer=0,generation=0;
 const rows=pairs.map((p,i)=>{
  const [a,b]=p.rows,loop=recipe.id==='loop';
  const lift=b.rise>.35?'B’s measured low end rises at the handoff.':b.rise<-.25?'B’s measured low end falls at the handoff.':'B’s measured low end stays fairly even at the handoff.';
  const reasons={
   trade:'Compare the final exchange here. The full reference also plays the earlier replies on bars five and nine.',
   cut:'Listen across the cut for a change in kick weight.',
   drop:b.rise>.35?'Count the eight-bar lead-in and check whether the rise sounds like a kick return.':'The analysis found no strong rise here. Check by ear for a musical accent on bar nine.',
   swap:'Listen through the exchange for either two competing kicks or a gap.',
   loop:'A repeats its first bar. Listen for a clean seam under B’s percussion.',
   filter:'Follow A’s kick thinning out as B takes over the low end.',
   bridge:'Check whether B’s drums have room underneath A during the overlap.'
  };
  return `<article class="lessoncard"><span class="eyebrow">${i?'ALTERNATIVE':'CURRENT PLACEMENT'}</span><h3>A bar ${a.bar} → B bar ${b.bar}</h3><p>Launch B at ${stamp(b.at)} as A reaches ${stamp(a.at)}. At the handoff, ${loop?'A is looping bar '+a.bar:'A reaches bar '+(a.bar+point)} and B reaches bar ${b.bar+point}.</p><p>${lift} ${reasons[recipe.id]}</p><div class="takebuttons"><button class="button" data-hear="${i}">Hear handoff</button>${i?'<button class="primary" data-use="1">Use this placement</button>':''}</div></article>`;
 });
 dialog(recipe.name+' · Compare handoffs',`<p>${coaching[recipe.id].listen} Each excerpt starts two bars before the handoff and uses the same mixer moves.</p>${rows.join('')}${pairs.length===1?'<p>This pair has one complete placement for the lesson.</p>':''}<p role="status" id="compareStatus"></p>`);
 const box=$('modalBody'),status=$('compareStatus');
 function silence(){
  generation++;clearTimeout(timer);if(playing){playing.stop();playing=null}
  for(const button of box.querySelectorAll('[data-hear]'))button.textContent='Hear handoff';
 }
 $('modal').addEventListener('close',silence,{once:true});
 for(const button of box.querySelectorAll('[data-hear]'))button.onclick=async()=>{
  const toggle=button.textContent==='Stop excerpt';silence();status.textContent='';if(toggle)return;
  const id=generation;try{await ctx.resume();if(id!==generation||!button.isConnected||!$('modal').open)return;
   const p=pairs[Number(button.dataset.hear)],duration=(Math.min(recipe.bars,point+2)-lead)*bar();
   playing=sound(ctx,tracks,{...recipe,cues:p.rows.map(row=>row.at)},lead*bar(),{duration});
   button.textContent='Stop excerpt';status.textContent='Playing from lesson bar '+(lead+1)+' · handoff on bar '+(point+1);
   timer=setTimeout(()=>{silence();status.textContent='Excerpt complete.'},(duration+.08)*1000);
  }catch(e){silence();status.textContent='Preview failed. '+e.message}
 };
 const use=box.querySelector('[data-use]');if(use)use.onclick=()=>{
  silence();pairs[1].rows.forEach((row,d)=>{tracks[d].picks={...tracks[d].picks,[recipe.id]:row.at}});
  pos=0;render();$('modal').close();toast('Placement updated for '+recipe.name);
 };
};
$('reference').onclick=()=>{
 const selected={...plan,cues:[...plan.cues]},pair=[...tracks],rate=pair[0].bpm/pair[1].bpm;
 dialog('Generate reference mix',`<h3>${selected.name}</h3><p>${escape(pair[0].name)} from ${stamp(selected.cues[0])} → ${escape(pair[1].name)} from ${stamp(selected.cues[1])}. The render follows the lesson’s ${selected.bars} bars of fader, filter and EQ movements at ${pair[0].bpm} BPM.</p><label><input id="lockPitch" type="checkbox" checked> Preserve B’s pitch while matching tempo</label><p>B tempo adjustment · ${((rate-1)*100).toFixed(2)}%. Key lock uses Rubber Band through local FFmpeg. With key lock off, pitch follows playback speed.</p><button class="primary" id="generate">Render mix</button><p role="status" id="renderState"></p><div id="renderResult"></div>`);
 let url=null,cancel=null;
 function clear(){const player=$('renderResult')?.querySelector('audio');if(player)player.pause();if(url){URL.revokeObjectURL(url);url=null}}
 $('modal').addEventListener('close',()=>{cancel?.abort();clear()},{once:true});
 const button=$('generate'),lock=$('lockPitch'),status=$('renderState'),result=$('renderResult');
 lock.onchange=()=>{clear();result.replaceChildren();status.textContent=''};
 button.onclick=async()=>{
  clear();cancel=new AbortController();button.disabled=true;lock.disabled=true;result.replaceChildren();status.textContent='Rendering the transition…';
  try{
   const {renderReference,waveBlob}=await import('./reference.js');
   const {buffer,trim}=await renderReference(pair,selected,lock.checked,cancel.signal);
   if(!button.isConnected||!$('modal').open)return;
   url=URL.createObjectURL(waveBlob(buffer));const audio=document.createElement('audio'),download=document.createElement('a');
   audio.controls=true;audio.src=url;audio.style.width='100%';download.textContent='Download stereo WAV';download.href=url;download.className='button';download.download=selected.name+' - '+pair[0].name+' to '+pair[1].name+'.wav';
   result.append(audio,download);status.textContent='Ready · 48 kHz stereo · '+buffer.duration.toFixed(1)+' s · B trim '+trim.toFixed(1)+' dB';
  }catch(e){if(!cancel.signal.aborted)status.textContent=e.message}finally{button.disabled=false;lock.disabled=false}
 };
};
