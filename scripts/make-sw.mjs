import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const paths = [];
async function collect(dir) {
  for(const entry of await readdir(dir,{withFileTypes:true})) {
    const path=join(dir,entry.name);
    if(entry.isDirectory())await collect(path);else if(entry.name !== 'sw.js')paths.push(path.replace(/^dist\//,''));
  }
}
await collect('dist'); paths.sort();
const hash=createHash('sha256');
for(const path of paths)hash.update(await readFile(join('dist',path)));
const version=hash.digest('hex').slice(0,12);
await writeFile('dist/sw.js', `const prefix = 'greenfootjs:' + self.registration.scope + ':';
const cacheName = prefix + '${version}';
const files = ${JSON.stringify(['./',...paths.map(p=>'./'+p)])};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names=>Promise.all(names.filter(name=>name.startsWith(prefix)&&name!==cacheName).map(name=>caches.delete(name)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if(event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if(!url.href.startsWith(self.registration.scope)) return;
  if(event.request.mode === 'navigate') {
    event.respondWith(caches.open(cacheName).then(cache=>cache.match('./index.html')).then(response=>response || fetch(event.request)));
    return;
  }
  event.respondWith(caches.open(cacheName).then(cache=>cache.match(event.request)).then(response=>response || fetch(event.request)));
});
`);
