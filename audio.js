import {additionalRecipes} from './curriculum.js';
export const recipes=[
 {id:'cut',name:'Downbeat cut',level:'Foundation',bars:5,description:'Count a four-bar lead-in and exchange channels on the next downbeat. A short overlap suits two dense kick patterns.'},
 {id:'swap',name:'Phrase bass swap',level:'Intermediate',bars:16,description:'Layer incoming percussion, exchange the low end halfway through a 16-bar phrase, then fade the outgoing track.'},
 {id:'loop',name:'Loop-assisted blend',level:'Advanced',bars:8,description:'Hold a clean four-beat loop on deck A while deck B develops. Swap kicks and close the looped channel before releasing it.'}
];
recipes.push(...additionalRecipes);
export function study(buffer,name,known){
 const x=buffer.getChannelData(0),sr=buffer.sampleRate,hop=Math.round(sr/100),n=Math.ceil(x.length/hop);
 const energy=new Float32Array(n),on=new Float32Array(n),bass=new Float32Array(n),peaks=[];
 let lp=0,last=0;
 for(let i=0;i<n;i++){
  let sum=0,low=0;
  for(let j=i*hop;j<Math.min(x.length,(i+1)*hop);j+=4){const s=x[j];lp+=Math.min(1,3200/sr)*(s-lp);sum+=s*s;low+=lp*lp}
  energy[i]=Math.sqrt(sum/(hop/4));const v=Math.sqrt(low/(hop/4));bass[i]=v;on[i]=Math.max(0,v-last);last=v;
 }
 const hz=sr/hop;
 if(!known && !energy.some(v=>v>.0001))throw Error('This file has no measurable audio. Choose an audible track.');
 let bpm=known||150,phase=0,best=-1;
 if(!known){
  for(let tempo=125;tempo<=190;tempo+=.25){
   const period=hz*60/tempo;let score=0;
   for(let k=1;k<=4;k++){const lag=k*period,l=Math.floor(lag),f=lag-l;
    for(let j=l+1;j<n;j+=2)score+=on[j]*(on[j-l]*(1-f)+on[j-l-1]*f)/k}
   if(score>best){best=score;bpm=tempo}
  }
  // Resolve the short-lag estimate against widely spaced kicks to reduce drift across long blends.
  let refined=bpm,longBest=-1;
  for(let i=-30;i<=30;i++){
   const candidate=bpm+i*.025;let score=0;
   for(const beats of [8,16,32]){
    const lag=hz*60/candidate*beats,l=Math.floor(lag),f=lag-l;
    for(let j=l+1;j<n;j+=3)score+=on[j]*(on[j-l]*(1-f)+on[j-l-1]*f);
   }
   if(score>longBest){longBest=score;refined=candidate}
  }
  if(longBest>0)bpm=Math.round(refined*100)/100;
  const beat=60/bpm,bins=new Float64Array(64);
  for(let j=0;j<n;j++)bins[Math.floor((j/hz/beat%1)*64)%64]+=on[j];
  let p=bins.indexOf(Math.max(...bins))/64*beat;
  // Compare the energy change at each possible first beat of a bar.
  let strongest=-1;
  for(let b=0;b<4;b++){let score=0;for(let t=p+b*beat;t<buffer.duration;t+=4*beat){
   let i=Math.round(t*hz);if(i>10&&i+10<n)score+=Math.abs(energy[i+10]-energy[i-10])
  }if(score>strongest){strongest=score;phase=p+b*beat}}
 }
 for(let k=0;k<240;k++){const a=Math.floor(k*n/240),z=Math.max(a+1,Math.floor((k+1)*n/240));let s=0,m=0;for(let j=a;j<z;j++){s+=energy[j];m=Math.max(m,energy[j])}peaks.push(.6*m+.4*s/(z-a))}
 return {buffer,name,bpm,phase,energy,bass,hz,peaks,duration:buffer.duration,demo:!!known};
}
export function synth(ctx,deck){
 const bpm=deck?155:152,beat=60/bpm,sr=22050;
 const buf=ctx.createBuffer(1,Math.ceil(beat*4*64*sr),sr),x=buf.getChannelData(0);
 let seed=567+deck,prev=0;
 for(let i=0;i<x.length;i++){
  const t=i/sr,b=t/beat,bar=Math.floor(b/4),q=(b%1)*beat,h=(b*2%1)*beat/2;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=seed/2147483648-1;
  const dense=bar>=8&&bar<48,breakdown=bar>=32&&bar<36;
  const kick=breakdown?0:Math.tanh(3*Math.sin(6.283*(q*(deck?51:47)+2.4*(1-Math.exp(-q*42))))*Math.exp(-q*12));
  const hat=(noise-prev)*Math.exp(-h*(Math.floor(b*2)%2?34:90))*(dense?.18:.09);
  const clap=Math.floor(b)%2?noise*Math.exp(-q*23)*.22:0;
  const stab=dense?(Math.sin(6.283*t*(deck?147:110))+.4*Math.sin(6.283*t*(deck?294:220)))*Math.exp(-((b*4)%1)*4)*.14:0;
  x[i]=.59*kick+hat+clap+stab;prev=noise;
 }
 return study(buf,deck?'Furnace Signal':'Iron Sequence',bpm);
}
function average(track, data, at, span){
 const start=Math.max(0,Math.round(at*track.hz)),end=Math.min(data.length,Math.round((at+span)*track.hz));
 let sum=0;
 for(let i=start;i<end;i++)sum+=data[i];
 return sum/Math.max(1,end-start);
}
export function segments(t){
 if(t.segmentCache?.phase===t.phase && t.segmentCache.bpm===t.bpm)return t.segmentCache.rows;
 const span=4*240/t.bpm,rows=[];
 for(let i=0;t.phase+i*span<t.duration;i++){
  const at=t.phase+i*span;
  rows.push({at,bar:1+i*4,energy:average(t,t.energy,at,span),bass:average(t,t.bass,at,span)});
 }
 const scale=rows.map(r=>r.bass).sort((a,b)=>a-b)[Math.floor(rows.length*.75)]||.001;
 for(const r of rows){r.weight=r.bass/scale;r.label=r.weight<.65?'Light low end':r.weight>1.04?'Heavy low end':'Steady low end'}
 t.segmentCache={phase:t.phase,bpm:t.bpm,rows};return rows;
}
export function choices(t,d,r){
 const rows=segments(t),bar=240/t.bpm,span=(!d&&r.id==='loop'?1:r.bars)*bar;
 return rows.filter(row=>row.at+span<=t.duration+.00001).map((row,i)=>{
  const preference=d?1-row.at/t.duration:row.at/t.duration;
  const end=rows[Math.min(rows.length-1,i+Math.floor((span/bar-1)/4))];
  const change=Math.abs(row.weight-(rows[i-1]?.weight??row.weight));
  let fit=Math.min(row.weight,end.weight,1.2);
  if(!d && r.id==='bridge')fit=1.5-Math.min(1.5,row.weight);
  if(!d && r.id==='loop')fit=Math.min(1.2,row.weight)-Math.abs(row.weight-(rows[i+1]?.weight??row.weight))*.25;
  if(d && r.id==='cut')fit=Math.min(1.2,end.weight)+Math.max(0,end.weight-row.weight)*.35;
  const score=fit+preference*.24+Math.min(change,.8)*.09+(i%4===0?.06:0);
  return {...row,score};
 }).sort((a,b)=>b.score-a.score);
}
export function recommend(tracks){
 const candidates=recipes.map(r=>tracks.map((t,d)=>choices(t,d,r)[0]));
 const valid=i=>candidates[i].every(Boolean);
 if(valid(4)&&candidates[4][0].weight<.65&&candidates[4][1].weight>.8)return 4;
 if(valid(2)&&!valid(1))return 2;
 if(valid(3)&&candidates[3].every(c=>c.weight>1.08))return 3;
 if(valid(0)&&Math.abs(tracks[0].bpm/tracks[1].bpm-1)>.06)return 0;
 return valid(1)?1:candidates.findIndex(pair=>pair.every(Boolean));
}
export function mixShape(id,bars){
 const end=bars;
 if(id==='cut')return {a:[[0,.82],[end-1,.82],[end-.97,0]],b:[[0,0],[end-1,0],[end-.97,.82]],al:[[0,0]],bl:[[0,0]]};
 if(id==='bridge')return {a:[[0,.82],[4,.82],[7,0]],b:[[0,0],[4,.82]],al:[[0,0]],bl:[[0,0]]};
 if(id==='filter')return {a:[[0,.82],[4,.82],[7,0]],b:[[0,0],[4,.82]],al:[[0,0]],bl:[[0,-30],[4,-30],[4.22,0]],hp:[[0,0],[2,0],[4,.72],[7,.72],[7.22,0]]};
 const mid=end/2;
 return {a:[[0,.82],[mid,.82],[end-1,0]],b:[[0,0],[mid-1,.82]],al:[[0,0],[mid,0],[mid+.22,-30]],bl:[[0,-30],[mid,-30],[mid+.22,0]]};
}
export function interpolate(points,x){for(let i=1;i<points.length;i++){const [b,v]=points[i],[a,u]=points[i-1];if(x<=b)return u+(v-u)*(x-a)/(b-a)}return points.at(-1)[1]}

export const limits={a:[0,.82],b:[0,.82],al:[-30,0],bl:[-30,0],hp:[0,1]};
export function initialState(plan){
 const shape=mixShape(plan.id,plan.bars);
 return Object.fromEntries(Object.keys(limits).map(k=>[k,shape[k]?.[0][1]??0]));
}
export function sound(ctx,tracks,plan,offset,options={}){
 const when=options.when??ctx.currentTime+.04,bar=240/tracks[0].bpm;
 const nodes=[],params={},out=ctx.createDynamicsCompressor();out.connect(ctx.destination);
 const shape=mixShape(plan.id,plan.bars);
 const nativeValue=(key,val)=>key==='hp'?20*Math.pow(120,val):val;
 function set(key,value,at=ctx.currentTime){
  params[key].setTargetAtTime(nativeValue(key,value),Math.max(when,at),.008);
 }
 for(let d=0;d<2;d++){
  const src=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),gain=ctx.createGain(),track=tracks[d];
  src.buffer=track.buffer;src.playbackRate.value=tracks[0].bpm/track.bpm;
  eq.type='lowshelf';eq.frequency.value=190;src.connect(eq);
  if(!d){const hp=ctx.createBiquadFilter();hp.type='highpass';hp.Q.value=.7;eq.connect(hp).connect(gain);params.hp=hp.frequency}
  else eq.connect(gain);
  gain.connect(out);params[d?'b':'a']=gain.gain;params[d?'bl':'al']=eq.gain;
  const looping=!d&&plan.id==='loop',start=plan.cues[d],local=offset*src.playbackRate.value;
  if(looping){src.loop=true;src.loopStart=start;src.loopEnd=start+bar}
  src.start(when,start+(looping?local%bar:local));src.stop(when+plan.bars*bar-offset);nodes.push(src);
 }
 for(const [key,param] of Object.entries(params)){
  const points=shape[key]??[[0,0]];
  param.setValueAtTime(nativeValue(key,interpolate(points,offset/bar)),when);
  if(!options.manual)for(const [at,val] of points)if(at*bar>offset){
   const method=key==='hp'?'exponentialRampToValueAtTime':'linearRampToValueAtTime';
   param[method](nativeValue(key,val),when+at*bar-offset);
  }
 }
 return {when,set,stop(){for(const s of nodes){try{s.stop()}catch{}s.disconnect()}out.disconnect()}};
}
