// Tiny static server for the demo copy (run.sh starts it). node serve.js <dir> <port>
const http=require('http'),fs=require('fs'),path=require('path');
const [dir,port]=[process.argv[2],+process.argv[3]||8765];
const T={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.csv':'text/csv'};
http.createServer((q,s)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';
 const f=path.join(dir,path.normalize(p));if(!f.startsWith(dir)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end('not found');}
 s.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);}).listen(port,'127.0.0.1');
