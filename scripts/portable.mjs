import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {extname} from 'node:path';
const types = {'.webp':'image/webp','.bin':'application/octet-stream','.png':'image/png','.jpeg':'image/jpeg','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const read = path=>readFile('public/'+path,'utf8');
let html=await read('index.html');
const css=await read('style.css');
const script=await read('scene.js')+'\n'+await read('site.js');
const licenses=await Promise.all(['caveat','jakarta'].map(label=>read('assets/fonts/'+label+'-OFL.txt')));
html=html.replace(/\s*<link rel="preload"[^>]+>/g,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+css+'\n</style>')
  .replace('<script defer src="site.js"></script>','')
  .replace('<script defer src="scene.js"></script>','')
  .replace('</body>',()=>'<script>\n'+script+'\n</script>\n</body>');
for (const path of new Set(html.match(/assets\/[a-z0-9.\/-]+\.(?:svg|woff2|jpg|jpeg|png|webp|bin)/g))) {
  const binary=await readFile('public/'+path);
  html=html.replaceAll(path,'data:'+types[extname(path)]+';base64,'+binary.toString('base64'));
}
html=html.replace('</head>',()=>'<script type="text/plain" id="font-licenses">'+licenses.join('\n\n')+'</script>\n</head>');
await mkdir('outputs',{recursive:true});
await writeFile('outputs/Erkam-Bilal-Bal.html',html);
