import { pipeline, env } from '@huggingface/transformers';
import fs from 'fs';
const R=new URL('../', import.meta.url).pathname;
const data=JSON.parse(fs.readFileSync(R+'data.json')), how=JSON.parse(fs.readFileSync(R+'howto.json')), kits=JSON.parse(fs.readFileSync(R+'kits.json')).kits;
const CAT={'Cables & More':'cables','Photo & Video':'photo and video','Shop & Tools':'tools','Soft Tech':'sewing and fabric','Virtual Reality':'virtual reality'};
const items=data.kinds.filter(k=>k.x!==0);
const text=k=>{const gs=(how.items[k.n]||[]).map(id=>how.guides[id]?.what||'').join(' ');
  return [k.n, k.t, CAT[k.c]||k.c, k.g?('Good for '+k.g):'', k.d||'', gs].filter(Boolean).join('. ').replace(/\s+/g,' ').slice(0,600)};
const ktext=x=>[x.name, x.why||'', x.parts.map(p=>p.role).join(', ')].join('. ');
const fe=await pipeline('feature-extraction','Xenova/all-MiniLM-L6-v2',{dtype:'q8'});
async function emb(t){const o=await fe(t,{pooling:'mean',normalize:true});return Array.from(o.data)}
const pack=v=>{const m=Math.max(...v.map(Math.abs));const q=Int8Array.from(v.map(x=>Math.round(x/m*127)));return [Buffer.from(q.buffer).toString('base64'),+(m/127).toFixed(7)]};
const out={model:'Xenova/all-MiniLM-L6-v2',dtype:'q8',dim:384,items:{},kits:{}};
for(const k of items){out.items[k.h]=pack(await emb(text(k)))}
for(const x of kits){out.kits[x.id]=pack(await emb(ktext(x)))}
fs.writeFileSync(R+'meaning.json',JSON.stringify(out));
console.log(items.length,kits.length,fs.statSync(R+'meaning.json').size);
