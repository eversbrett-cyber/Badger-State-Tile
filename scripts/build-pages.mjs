import {mkdir, readdir, copyFile, writeFile, rm} from 'node:fs/promises';
await rm('public',{recursive:true,force:true});await mkdir('public',{recursive:true});
for(const entry of await readdir('.',{withFileTypes:true})){
  if(!entry.isFile())continue;
  if(/^(?:site\.js|style\.css|robots\.txt|sitemap\.xml)$/i.test(entry.name)||/\.(?:html|webp|mp4|svg|png|jpe?g|ico|woff2)$/i.test(entry.name))await copyFile(entry.name,'public/'+entry.name);
}
await writeFile('public/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
