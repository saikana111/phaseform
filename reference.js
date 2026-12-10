import {sound} from './audio.js';

// Estimate active passage level from short stereo RMS windows; a long breakdown
// should not cause the incoming deck to be boosted on its return.
function activeLevel(track,start,duration){
 const buf=track.buffer,sr=buf.sampleRate,channels=Array.from({length:Math.min(2,buf.numberOfChannels)},(_,i)=>buf.getChannelData(i));
 const end=Math.min(buf.length,Math.round((start+duration)*sr)),hop=Math.round(sr*.2),windows=[];
 for(let first=Math.round(start*sr);first<end;first+=hop){
  let energy=0,count=0;
  for(const x of channels)for(let i=first;i<Math.min(end,first+hop);i+=4){energy+=x[i]*x[i];count++}
  if(count&&energy/count>.000001)windows.push(energy/count);
 }
 windows.sort((a,b)=>a-b);return windows[Math.floor(windows.length*.75)]??0;
}
async function lockedPassage(track,cue,seconds,rate,signal,context){
 const src=track.buffer,sr=src.sampleRate,pre=Math.min(1,cue),start=Math.round((cue-pre)*sr);
 // Context on either side lets the stretcher establish its transient analysis.
 const frames=Math.ceil((pre+seconds*rate+1)*sr),input=new Float32Array(frames*2);
 for(let ch=0;ch<2;ch++){
  const data=src.getChannelData(Math.min(ch,src.numberOfChannels-1));
  for(let i=0;i<Math.min(frames,data.length-start);i++)input[i*2+ch]=data[start+i];
 }
 const response=await fetch('/stretch?sr='+sr+'&rate='+rate,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:input,signal});
 if(!response.ok)throw Error((await response.text())||'Local key-lock render failed.');
 const data=new Float32Array(await response.arrayBuffer()),skip=Math.round(pre*sr/rate),length=Math.ceil(seconds*sr);
 if(data.length/2<skip+length)throw Error('The stretched passage ended before the handoff.');
 const buf=context.createBuffer(2,length,sr);
 for(let ch=0;ch<2;ch++){const dest=buf.getChannelData(ch);for(let i=0;i<length;i++)dest[i]=data[(i+skip)*2+ch]}
 return buf;
}
export async function renderReference(tracks,plan,keyLock,signal){
 const [a,b]=tracks,seconds=plan.bars*240/a.bpm,rate=a.bpm/b.bpm,sr=48000;
 const ctx=new OfflineAudioContext(2,Math.ceil(seconds*sr),sr),pair=[a,b],cues=[...plan.cues];
 const levels=[activeLevel(a,cues[0],plan.id==='loop'?240/a.bpm:seconds),activeLevel(b,cues[1],seconds*rate)];
 const trim=levels.every(v=>v>0)?Math.max(-6,Math.min(6,10*Math.log10(levels[0]/levels[1]))):0;
 if(keyLock&&Math.abs(1-rate)>.000001){
  const buffer=await lockedPassage(b,cues[1],seconds,rate,signal,ctx);
  pair[1]={...b,buffer,bpm:a.bpm};cues[1]=0;
 }
 signal.throwIfAborted();
 sound(ctx,pair,{...plan,cues},0,{when:0,incomingTrim:10**(trim/20)});
 const buffer=await ctx.startRendering();signal.throwIfAborted();
 return {buffer,trim};
}
export function waveBlob(buffer){
 const channels=buffer.numberOfChannels,frames=buffer.length,bytes=new ArrayBuffer(44+frames*channels*2),view=new DataView(bytes);
 const tag=(at,s)=>[...s].forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)));
 tag(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,buffer.sampleRate,true);view.setUint32(28,buffer.sampleRate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,bytes.byteLength-44,true);
 const data=Array.from({length:channels},(_,ch)=>buffer.getChannelData(ch));let peak=0;
 for(const x of data)for(const value of x)peak=Math.max(peak,Math.abs(value));
 const gain=Math.min(1,.98/(peak||1));
 for(let i=0;i<frames;i++)for(let ch=0;ch<channels;ch++)view.setInt16(44+2*(i*channels+ch),Math.round(data[ch][i]*gain*32767),true);
 return new Blob([bytes],{type:'audio/wav'});
}
