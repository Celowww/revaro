// Display sizes are shared by the inline loader and the release checker.
// The master stays at native resolution. Never enlarge a small original to 4K.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const assets = fileURLToPath(new URL('../atelier/assets/',import.meta.url));
export const webSizes = [1280,1600,1920,2560,3200];
export const avifSizes = [800,...webSizes,3840];
export function dimensions(buf) {
  assert.equal(buf.readUInt16BE(0),0xffd8);
  let i=2;
  while(i<buf.length-8) {
    const type=buf[i+1];
    if([0xc0,0xc1,0xc2,0xc3].includes(type))return [buf.readUInt16BE(i+7),buf.readUInt16BE(i+5)];
    if(type===0xda || type===0xd9)break;
    i+=2+buf.readUInt16BE(i+2);
  }
  throw Error('Invalid JPEG size');
}
export const master = key=>resolve(assets,'frames',key+'.jpg');
export const sizeOf = key=>dimensions(readFileSync(master(key)));
export function variants(fleet) {
  const keys=[];
  for(const {id,opened} of fleet.levels)
    keys.push(id,id+'-off',opened || id+'-open',id+'-closer',id+'-closer-off');
  for(const [id,car] of Object.entries(fleet.garage)) {
    const poses=new Set(['front','front-off','light','light-off','rear','open','int',car.rearAction,...Object.keys(fleet.shortcuts[id])]);
    for(const pose of poses)if(!['panorama','cabin'].includes(pose)) keys.push(id+'-'+pose);
  }
  return keys;
}
export function plan(fleet){
  const narrow=variants(fleet).filter(key=>sizeOf(key)[0]<3840);
  return {
    levels:fleet.levels.map(({id,bays,opened})=>[id,bays,opened || id+'-open']),
    views:Object.fromEntries(Object.keys(fleet.garage).map(id=>[id,[...new Set([...fleet.views,...Object.keys(fleet.shortcuts[id])])]])),
    compact:narrow,webSizes,avifSizes,
  };
}
function inspect(file,ext) {
  const b=readFileSync(file);
  if(ext==='avif'){
    assert.equal(b.toString('ascii',4,12),'ftypavif',file);
    const i=b.indexOf('ispe');
    assert(i>0,file);
    return [b.readUInt32BE(i+8),b.readUInt32BE(i+12)];
  }
  assert.equal(b.toString('ascii',8,12),'WEBP',file);
  switch(b.toString('ascii',12,16)){
    case 'VP8 ':return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
    case 'VP8X':return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1];
    default:throw Error('Use cwebp to create screen images');
  }
}
let sharp;
export async function screen(key,prepare) {
  const source=master(key),[width,height]=sizeOf(key);
  assert(width>=1600&&width<=3840&&Math.abs(width*9/16-height)<=1,key+' must be a landscape 16:9 master');
  const bytes=statSync(source).size;
  let count=0;
  for (const [ext,sizes] of [['webp',webSizes],['avif',avifSizes]]) {
    for(const w of sizes) {
      if(w>width)continue;
      const file=resolve(assets,'screen',String(w),key+'.'+ext);
      if(prepare&&!existsSync(file)){
        mkdirSync(dirname(file),{recursive:true});
        if(ext==='webp')execFileSync('cwebp',['-quiet','-resize',String(w),String(w*9/16),'-sharp_yuv','-q','90','-m','5',source,'-o',file]);
        else {
          sharp ??= createRequire(import.meta.url)('sharp');
          sharp.concurrency(2);
          await sharp(source).resize(w,w*9/16,{fit:'fill'}).avif({quality:65,effort:5}).toFile(file);
        }
      }
      assert.deepEqual(inspect(file,ext),[w,w*9/16],file);
      assert(statSync(file).size<bytes,file+' larger than master');
      count++;
    }
  }
  return count;
}
