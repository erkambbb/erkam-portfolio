import {mkdir, readFile, readdir, writeFile, copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {extname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../',import.meta.url));
const types = {
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp':'image/webp', '.bin':'application/octet-stream', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2'
};

// Keep copy in one place. Only simple text elements carry a data-en attribute.
function english(html) {
  const swap = (str) => str.replaceAll('"','&quot;');
  const result = html.replace('<html lang="tr">','<html lang="en" data-language="en">')
    .replace(/data-en="([^"]+)"(.*?)>([^<]+)</g, (_,en,rest,tr) =>
      'data-tr="'+swap(tr)+'" data-en="'+en+'"'+rest+'>'+en+'<')
    .replace(/aria-label="([^"]+)" data-label="([^"]+)"/g, (_,tr,en) =>
      'aria-label="'+en+'" data-tr="'+tr+'" data-label="'+en+'"')
    .replace('lang="tr" aria-pressed="true"','lang="tr" aria-pressed="false"')
    .replace('lang="en" aria-pressed="false"','lang="en" aria-pressed="true"')
    .replace(/<title>([^<]+)<\/title>/,(_,tr)=>'<title data-tr="'+tr+'">Erkam Bilal Bal — Designer and Software Developer</title>')
    .replace(/<meta name="description" content="([^"]+)">/,(_,tr)=>'<meta name="description" data-tr="'+tr+'" content="Web design, software and UAV projects by Erkam Bilal Bal. Explore FilmLocate, ZekPen’s, ÇiPOS and the Kovan ground control station.">');
  assert.equal(result.match(/data-tr=/g).length, html.match(/data-(en|label)=/g).length+2);
  return result;
}
const html = await readFile(join(root,'public/index.html'),'utf8');
const pages = {'':html, tr:html.replace('<html lang="tr">','<html lang="tr" data-language="tr">'), en:english(html)};
const files = {};
async function collect(dir) {
  const entries = await readdir(join(root,'public',dir),{withFileTypes:true});
  for (const entry of entries.sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    if (entry.name.startsWith('.') || entry.name === 'index.html') continue;
    const path = dir + entry.name;
    if (entry.isDirectory()) await collect(path+'/');
    else {
      const mime = types[extname(path)];
      assert(mime && entry.isFile(), 'Unsupported asset '+path);
      const bytes = await readFile(join(root,'public',path));
      const etag = '"'+createHash('sha256').update(bytes).digest('hex').slice(0,20)+'"';
      files['/'+path] = {mime,etag,content:bytes.toString('base64')};
    }
  }
}
await collect('');
const code = await readFile(join(root,'worker/index.js'),'utf8');
const moduleSource = 'const pages='+JSON.stringify(pages)+';\nconst files='+JSON.stringify(files)+';\n'+code;
await mkdir(join(root,'dist/server'),{recursive:true});
await mkdir(join(root,'dist/.openai'),{recursive:true});
await writeFile(join(root,'dist/server/index.js'),moduleSource);
await copyFile(join(root,'.openai/hosting.json'),join(root,'dist/.openai/hosting.json'));
console.log('Built TR/EN pages and '+Object.keys(files).length+' local resources.');
