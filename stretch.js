import {spawn} from 'node:child_process';
import {access,readdir} from 'node:fs/promises';
import path from 'node:path';

// WinGet may have installed FFmpeg before the shell inherited its updated PATH.
async function executable(){
 if(process.env.FFMPEG_PATH)return process.env.FFMPEG_PATH;
 if(process.platform==='win32'&&process.env.LOCALAPPDATA){
  const pkg=path.join(process.env.LOCALAPPDATA,'Microsoft','WinGet','Packages','Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe');
  try{
   for(const folder of (await readdir(pkg)).sort().reverse()){
    const candidate=path.join(pkg,folder,'bin','ffmpeg.exe');
    try{await access(candidate);return candidate}catch{}
   }
  }catch{}
 }
 return 'ffmpeg';
}
let busy=false;
export async function stretchPassage(req,res,url){
 const sampleRate=Number(url.searchParams.get('sr')),rate=Number(url.searchParams.get('rate'));
 const size=Number(req.headers['content-length']);
 if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/octet-stream'){
  res.writeHead(403).end();return;
 }
 if(!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>192000||!Number.isFinite(rate)||rate<.25||rate>4||!Number.isInteger(size)||size<=0||size%8||size>80*1024*1024||size/rate>100*1024*1024){
  res.writeHead(400).end('Unsupported audio length or tempo ratio.');return;
 }
 if(busy){res.writeHead(409).end('Another key-lock render is running.');return}
 busy=true;
 let child,timer;
 try{
  const binary=await executable();
  const result=await new Promise((resolve,reject)=>{
   child=spawn(binary,['-v','error','-nostdin','-f','f32le','-ar',String(sampleRate),'-ac','2','-i','pipe:0','-af','rubberband=tempo='+rate+':pitch=1','-f','f32le','-c:a','pcm_f32le','pipe:1'],{shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});
   const chunks=[];let length=0;
   child.stdout.on('data',chunk=>{length+=chunk.length;if(length>105*1024*1024)child.kill();else chunks.push(chunk)});
   child.stderr.resume();
   child.stdin.on('error',()=>{});
   req.pipe(child.stdin);req.on('aborted',()=>child.kill());
   res.on('close',()=>{if(!res.writableEnded)child.kill()});
   child.once('error',reject);child.once('close',code=>code===0&&length?resolve(Buffer.concat(chunks)):reject(Error('No rendered audio')));
   timer=setTimeout(()=>child.kill(),90000);
  });
  res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store'}).end(result);
 }catch{if(!res.destroyed)res.writeHead(503).end('Key lock requires FFmpeg with the rubberband filter. Install it on PATH or set FFMPEG_PATH, or render with pitch following tempo.')}
 finally{clearTimeout(timer);busy=false}
}

