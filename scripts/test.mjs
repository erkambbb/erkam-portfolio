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
