const rect=(x,y,w,h,fill,stroke='#474b47',r=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
const circle=(x,y,r,fill,stroke='#515550')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`;
const label=(x,y,s,size=5,fill='#bbbfba',anchor='middle')=>`<text x="${x}" y="${y}" fill="${fill}" font-family="Arial,sans-serif" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
export function controller(active){
 const lime='#c2f66b',amber='#ff986c',metal='url(#metal)',black='#151716';
 let s=rect(9,10,682,260,'#0a0b0a','#393c38',15)+rect(10,6,680,257,'url(#body)','#555951',14);
 function highlight(x,y,w,h,id){return active.includes(id)?`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#c2f66b" fill-opacity=".14" stroke="${lime}" stroke-width="2"/>`:''}
 for(let d=0;d<2;d++){
  const x=d?460:20,c=x+100,k=d?'b':'a',accent=d?amber:lime;
  s+=label(x+3,24,'DECK '+(d?'B':'A'),7,accent,'start');
  for(let i=0;i<3;i++){const xx=x+67+i*22;s+=rect(xx,24,15,8,black,'#676652')+label(xx+7,20,['IN','OUT','4 BEAT'][i],4.7)}
  s+=highlight(x+106,13,25,23,k+'loop');
  s+=circle(c,102,62,'#101210','#676b63')+circle(c,102,58,'url(#jog)','#91948a');
  for(let i=0;i<54;i++){s+=`<path transform="rotate(${i*360/54} ${c} 102)" d="M ${c} 46 l 0 3" stroke="#8b8e85" stroke-width="1.8"/>`}
  s+=circle(c,102,49,'url(#disc)','#464a43')+circle(c,102,39,'none','#3b4039')+circle(c,102,35,'none','#353932')+circle(c,102,19,'#292c28','#434740')+label(c,104,'Pioneer DJ',5.7,'#a6aba0');
  s+=label(x+198,68,'TEMPO')+rect(x+196,75,4,72,'#0c0d0c')+rect(x+191,105,14,8,metal);
  for(let i=0;i<4;i++){let xx=x+60+i*32;s+=label(xx+12,176,['HOT CUE','PAD FX1','BEAT JUMP','SAMPLER'][i],4.2)+rect(xx+3,179,17,6,black)}
  for(let j=0;j<2;j++)for(let i=0;i<4;i++)s+=rect(x+58+i*31,192+j*24,26,18,'#383b37','#666b62',3);
  for(const [y,id,txt,col] of [[199,'cue','CUE','#daac70'],[232,'play','▶Ⅱ','#9bb99a']]){s+=circle(x+23,y,12,'#222521',col)+label(x+23,y+2,txt,6,col)+highlight(x+7,y-16,32,32,k+id)}
 }
 s+=rect(242,13,213,240,'#212420','#373a35',4)+label(350,28,'DDJ-FLX4',10,'#d7dad3');
 for(let d=0;d<2;d++){
  const x=d?382:318,k=d?'b':'a';
  for(let i=0;i<5;i++){const y=46+i*24;s+=label(x+14,y+2,['TRIM','HI','MID','LOW','CFX'][i],4.7,'#afb5a9','start')+circle(x,y,8,metal)+rect(x-.7,y-8,1.4,5,'#d2d6cd','none')+(i===3?highlight(x-12,y-12,25,24,k+'low'):i===4?highlight(x-12,y-12,25,24,k+'filter'):'')}
  s+=rect(x-8,157,16,7,black,'#9f8963')+label(x,162,'CUE',4.5)+highlight(x-12,153,24,18,k+'monitor')+rect(x-2,174,4,50,'#0a0b09')+rect(x-8,185,16,8,metal)+highlight(x-13,170,26,57,k+'fader');
 }
 for(let j=0;j<10;j++)for(let d=0;d<2;d++)s+=rect(345+d*6,153-j*4,4,2,j<6?'#83905b':'#534f40','none',0);
 s+=rect(311,239,77,3,'#080908')+rect(345,233,9,14,metal)+label(350,256,'CROSSFADER',4.7);
 for(let j=0;j<5;j++){s+=circle(262,57+j*31,7,metal)+label(262,70+j*31,['LEVEL','MIX','LEVEL','CUE','MIC'][j],4.5);s+=rect(423,50+j*30,18,9,black)+label(432,46+j*30,['FX SELECT','BEAT','LEVEL','ON/OFF','SMART FX'][j],4.4)}
 return `<svg viewBox="0 0 700 278" role="img" aria-label="DDJ-FLX4 top view. Highlighted controls: ${active.join(', ')}"><defs><linearGradient id="body" x2="0" y2="1"><stop stop-color="#363935"/><stop offset="1" stop-color="#222421"/></linearGradient><linearGradient id="metal" x2=".3" y2="1"><stop stop-color="#747970"/><stop offset=".4" stop-color="#393d37"/><stop offset="1" stop-color="#141613"/></linearGradient><radialGradient id="jog"><stop offset=".76" stop-color="#434740"/><stop offset=".9" stop-color="#666a62"/><stop offset="1" stop-color="#272a26"/></radialGradient><linearGradient id="disc" x2="1" y2="1"><stop stop-color="#555950"/><stop offset=".35" stop-color="#2c302a"/><stop offset=".68" stop-color="#1c1e1b"/><stop offset="1" stop-color="#484d44"/></linearGradient></defs>${s}</svg>`;
}


