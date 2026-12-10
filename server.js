import {stretchPassage} from './stretch.js';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
const files = {'/':['index.html','text/html'],'/style.css':['style.css','text/css'],'/app.js':['app.js','text/javascript'],'/audio.js':['audio.js','text/javascript'],'/controller.js':['controller.js','text/javascript']};
for(const name of ['curriculum','practice','reference']) files['/'+name+'.js']=[name+'.js','text/javascript'];
const server=http.createServer(async(req,res)=>{
  if(req.url.split('?')[0]==='/stretch'){await stretchPassage(req,res,new URL(req.url,'http://localhost'));return}
  const file=files[req.url.split('?')[0]];
  if(!Array.isArray(file)){res.writeHead(404).end();return}
  try{const data=await readFile(new URL(file[0],import.meta.url));res.writeHead(200,{'Content-Type':file[1]+'; charset=utf-8','Cache-Control':'no-store'}).end(data)}
  catch{res.writeHead(500).end('File unavailable')}
});
server.listen(Number(process.env.PORT || 4173),'127.0.0.1',()=>console.log('Phaseform running on '+server.address().port));

