import {mkdir,copyFile,readdir} from 'node:fs/promises';
const target=new URL('../android/app/src/main/assets/',import.meta.url);
await mkdir(target,{recursive:true});
for(const file of await readdir(new URL('../web/',import.meta.url)))await copyFile(new URL('../web/'+file,import.meta.url),new URL(file,target));
console.log('Android UI assets synced.');
