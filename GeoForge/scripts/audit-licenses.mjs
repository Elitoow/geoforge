import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const lock=JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'));
const rows=Object.entries(lock.packages).filter(([path,p])=>path&&p.version).map(([path,p])=>({path,name:path.slice(path.lastIndexOf('node_modules/')+13),version:p.version,license:p.license??'',dev:!!p.dev,optional:!!p.optional}));
if(rows.some(r=>!r.license))throw new Error('A locked dependency has no license declaration.');
const quote=v=>`"${String(v).replaceAll('"','""')}"`;
const csv=['package_path,name,version,license,development_dependency,optional',...rows.map(r=>[r.path,r.name,r.version,r.license,r.dev,r.optional].map(quote).join(','))].join('\r\n')+'\r\n';
await mkdir(join(root,'reports'),{recursive:true});
await writeFile(join(root,'reports','dependency-license-inventory.csv'),csv);
console.log(`Recorded SPDX package metadata for ${rows.length} locked dependency instances.`);
