import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const runtime=[
  ['fast-png','8.0.0'],['fflate','0.8.3'],['iobuffer','6.0.1'],['geotiff','3.0.5'],['@petamoriken/float16','3.9.3'],['lerc','3.0.0'],['pako','2.2.0'],['parse-headers','2.0.6'],['quick-lru','6.1.2'],['web-worker','1.5.0'],['xml-utils','1.10.2'],['zstddec','0.2.0'],['proj4','2.23.0'],['mgrs','1.0.0'],['wkt-parser','1.9.0'],['three','0.187.0'],
];
const root=process.cwd(),targets=[join(root,'THIRD_PARTY_LICENSES'),join(root,'dist','THIRD_PARTY_LICENSES')];
await mkdir(join(root,'dist'),{recursive:true});
await copyFile(join(root,'LICENSE'),join(root,'dist','LICENSE'))
for(const target of targets)await mkdir(target,{recursive:true});
const table=[];
for(const [name,version] of runtime){
  const pkg=join(root,'node_modules',...name.split('/'));
  const manifest=JSON.parse(await readFile(join(pkg,'package.json'),'utf8'));
  if(manifest.version!==version||!manifest.license)throw new Error(`License metadata mismatch for ${name}.`);
  const dirs=targets.map(target=>join(target,`${name.replaceAll('/','__')}@${version}`));
  for(const dir of dirs)await mkdir(dir,{recursive:true});
  const files=(await readdir(pkg)).filter(f=>/^(license|licence|notice|copying)(\.|$)/i.test(f));
  if(files.length){for(const file of files)for(const dir of dirs)await copyFile(join(pkg,file),join(dir,file));}
  else if(name==='lerc'){
    for(const dir of dirs){await copyFile(join(root,'node_modules','web-worker','LICENSE'),join(dir,'LICENSE-APACHE-2.0.txt'));await writeFile(join(dir,'PACKAGE_NOTICE.txt'),'Package: lerc 3.0.0\nSPDX: Apache-2.0\nCopyright attribution declared by upstream package metadata: Esri and contributors.\nUpstream: https://github.com/Esri/lerc\nThe package tarball does not include a separate license file. The Apache-2.0 license text is included here from another installed Apache-2.0 dependency.\n');}
  }else if(name==='parse-headers'){
    for(const dir of dirs)await writeFile(join(dir,'PACKAGE_NOTICE.txt'),'Package: parse-headers 2.0.6\nSPDX: MIT\nAuthor declared by upstream package metadata: David Björklund <david.bjorklund@gmail.com>\nUpstream: https://github.com/kesla/parse-headers\nThe package tarball does not include a separate license text file.\n');
  }else throw new Error(`No license file found for ${name}.`);
  table.push(`| ${name} | ${version} | ${manifest.license} |`);
}
const text=`# Third-party runtime notices\n\nGeoForge bundles or loads the following runtime packages. Their license text or package notice is stored beside this file, grouped by package and version. GeoForge-owned code is licensed under MIT; this does not change third-party terms.\n\n| Package | Version | SPDX license declared upstream |\n|---|---:|---|\n${table.join('\n')}\n\nThe build does not fetch runtime resources from a CDN. Package metadata and local license files were checked against the pinned package versions.\n`;
await writeFile(join(root,'dist','THIRD_PARTY_NOTICES.md'),text);
console.log(`Copied runtime license texts/notices for ${runtime.length} packages into dist.`);
