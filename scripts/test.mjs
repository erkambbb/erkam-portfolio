import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './build.mjs';
const {default:worker} = await import('../dist/server/index.js');
const request = (path,init) => new Request('https://example.org'+path,init);
for (const [country,lang] of [['TR','tr'],['DE','en'],['US','en'],['JP','en'],['XX',null],[null,null]]) {
  test('First visit from '+country, async () => {
    const req = request('/',{headers:{'Accept-Language':lang==='en'?'tr':'en'}});
    req.cf = {country};
    const response = await worker.fetch(req);
    assert.equal(response.headers.get('Content-Language'),lang);
    assert.equal(response.headers.get('Cache-Control'),'private, no-store');
    const html = await response.text();
    assert.ok(html.includes(lang ? 'data-language="'+lang+'"' : '<html lang="tr">'));
    assert.ok(html.includes(lang === 'en' ? '>Selected work<' : '>Seçili projeler<'));
    assert.ok(html.includes(lang === 'en' ? '>Designer and software developer<' : '>Tasarımcı ve yazılım geliştirici<'));
    assert.doesNotMatch(html,/linkedin|tel:|\/pos\//i);
  });
}
test('Header fallback, resource integrity and navigation', async () => {
  const response = await worker.fetch(request('/index.html',{headers:{'CF-IPCountry':'CA'}}));
  const html = await response.text();
  assert.equal(response.headers.get('Content-Language'),'en');
  const css = await (await worker.fetch(request('/style.css'))).text();
  const paths = [...html.matchAll(/(?:href|src)="([^"]+)"/g),...css.matchAll(/url\((assets[^)]+)\)/g)].map(m=>m[1]);
  for (const file of new Set(paths)) {
    if (file.startsWith('#')) assert.ok(html.includes('id="'+file.slice(1)+'"'),file);
    else if (!file.includes(':')) {
      const response = await worker.fetch(request('/'+file));
      assert.equal(response.status,200,file);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile('public/'+file));
      const cached = request('/'+file,{headers:{'If-None-Match':response.headers.get('ETag')}});
      assert.equal((await worker.fetch(cached)).status,304);
    }
  }
});
test('Server keeps source and build files private',async()=>{
  for (const path of ['/worker/index.js','/package.json','/.openai/hosting.json','/scripts/local.mjs']) {
    assert.equal((await worker.fetch(request(path))).status,404);
  }
  assert.equal((await worker.fetch(request('/',{method:'POST'}))).status,405);
});

test('Hangar mesh, live monitors and station labels stay in sync',async()=>{
  const {gunzipSync}=await import('node:zlib');
  const response=await worker.fetch(request('/assets/hangar.bin'));
  assert.equal(response.headers.get('content-type'),'application/octet-stream');
  const bytes=gunzipSync(Buffer.from(await response.arrayBuffer()));
  const count=bytes.readUInt32LE(0);
  const start=4+count*18;
  assert.ok(count>0&&start<bytes.length);
  assert.equal((bytes.length-start)%12,0);
  const groups=new Set(),screens=new Set();
  for(let k=4;k<start;k+=18){
    groups.add(bytes[k+12]);
    if(bytes[k+13]>=10)screens.add(bytes[k+13]);
  }
  assert.deepEqual(groups,new Set([0,1,2,3,4,5]));
  assert.deepEqual(screens,new Set([10,11,12,13]));
  for(let k=start;k<bytes.length;k+=4)assert.ok(bytes.readUInt32LE(k)<count);
  const html=await (await worker.fetch(request('/'))).text();
  const targets=[...html.matchAll(/<a href="([^"]+)"[^>]*data-id="(\d)"/g)].map(m=>[Number(m[2]),m[1]]);
  assert.equal(targets.length,10);
  assert.deepEqual(targets.slice(0,5),targets.slice(5));
  assert.deepEqual(targets.slice(0,5).map(t=>t[0]),[2,3,4,5,1]);
  assert.equal(new Map(targets).get(5),'assets/cipos.png');
  assert.equal((await worker.fetch(request('/model/Hangar-01.blend'))).status,404);
});
