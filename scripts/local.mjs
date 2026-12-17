import {createServer} from 'node:http';
import './build.mjs';
const {default:worker} = await import('../dist/server/index.js');
const port = 4183;
const country = process.env.PREVIEW_COUNTRY;
const url = 'http://127.0.0.1:'+port;
createServer(async (req,res)=>{
  const headers = new Headers();
  if (country) headers.set('CF-IPCountry',country.toUpperCase());
  if (req.headers['if-none-match']) headers.set('If-None-Match',req.headers['if-none-match']);
  const response = await worker.fetch(new Request(url+req.url,{method:req.method,headers}));
  res.writeHead(response.status,Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port,'127.0.0.1',()=>console.log('Local: '+url+'/'));
