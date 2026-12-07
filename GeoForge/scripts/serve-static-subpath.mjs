import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root=resolve('dist'),prefix='/geoforge/',port=4281;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
  let pathname;
  try{pathname=decodeURIComponent(new URL(req.url??'/',`http://127.0.0.1:${port}`).pathname);}catch{res.writeHead(400);res.end();return;}
  if(!pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
  const relative=pathname.slice(prefix.length)||'index.html';
  const target=resolve(root,relative);
  if(target!==root&&!target.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  try{
    const info=await stat(target);const file=info.isDirectory()?resolve(target,'index.html'):target;
    const body=await readFile(file);res.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream','content-length':body.length,'cache-control':'no-store'});res.end(req.method==='HEAD'?undefined:body);
  }catch{res.writeHead(404);res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log(`Static subpath QA server: http://127.0.0.1:${port}${prefix}`));
