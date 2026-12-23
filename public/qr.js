'use strict';
/* HelloStranger QR: small original QR encoder (byte mode, ECC level M,
   versions 1-6) written for MD ATIKUL ISLAM's own apps. Runs fully in the
   browser — no external QR API, no user data leaves the page. */
/* Minimal QR encoder (byte mode, ECC level M, versions 1-6) — written for this app */
const QRCodeGen=(function(){
 const EXP=new Array(512),LOG=new Array(256);let v=1;
 for(let i=0;i<255;i++){EXP[i]=v;LOG[v]=i;v<<=1;if(v&0x100)v^=0x11d}
 for(let i=255;i<512;i++)EXP[i]=EXP[i-255];
 const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0;
 function rsGen(n){let p=[1];for(let i=0;i<n;i++){const q=new Array(p.length+1).fill(0);
  for(let j=0;j<p.length;j++){q[j]^=mul(p[j],EXP[i]);q[j+1]^=p[j]}p=q}return p}
 function rsEc(data,ecLen){const gen=rsGen(ecLen),res=new Array(ecLen).fill(0);
  for(const b of data){const f=b^res.shift();res.push(0);
   for(let i=0;i<ecLen;i++)res[i]^=mul(gen[ecLen-1-i],f)}return res}
 /* version: [ecPerBlock, [[blockCount,dataPerBlock],...], alignmentCenters, remainderBits] */
 const SPEC={1:[10,[[1,16]],[],0],2:[16,[[1,28]],[6,18],7],3:[26,[[1,44]],[6,22],7],
  4:[18,[[2,32]],[6,26],7],5:[24,[[2,43]],[6,30],7],6:[16,[[4,27]],[6,34],7]};
 function encode(text){
  const bytes=[...new TextEncoder().encode(text)];
  let ver=0,dataCw=0;
  for(let vv=1;vv<=6;vv++){const dc=SPEC[vv][1].reduce((s,g)=>s+g[0]*g[1],0);
   if(4+8+bytes.length*8<=dc*8){ver=vv;dataCw=dc;break}}
  if(!ver)return null;
  const bits=[];const push=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push((val>>>i)&1)};
  push(0x4,4);push(bytes.length,8);bytes.forEach(b=>push(b,8));
  const cap=dataCw*8;
  for(let i=0;i<4&&bits.length<cap;i++)bits.push(0);
  while(bits.length%8)bits.push(0);
  const pads=[0xec,0x11];let pi=0;
  while(bits.length<cap){push(pads[pi++%2],8)}
  const data=[];for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];data.push(b)}
  const [ecLen,groups,align,rem]=SPEC[ver];
  const blocks=[];let pos=0;
  for(const [count,per] of groups)for(let i=0;i<count;i++){
   const d=data.slice(pos,pos+per);pos+=per;blocks.push({d,e:rsEc(d,ecLen)})}
  const final=[];
  const maxD=Math.max(...blocks.map(b=>b.d.length));
  for(let i=0;i<maxD;i++)for(const b of blocks)if(i<b.d.length)final.push(b.d[i]);
  for(let i=0;i<ecLen;i++)for(const b of blocks)final.push(b.e[i]);
  const fb=[];final.forEach(b=>{for(let i=7;i>=0;i--)fb.push((b>>>i)&1)});
  for(let i=0;i<rem;i++)fb.push(0);
  const size=17+4*ver;
  const m=Array.from({length:size},()=>new Array(size).fill(null));
  const set=(x,y,val)=>{if(x>=0&&x<size&&y>=0&&y<size)m[y][x]=val};
  function finder(cx,cy){for(let dy=-1;dy<=7;dy++)for(let dx=-1;dx<=7;dx++){
   const x=cx+dx,y=cy+dy;if(x<0||x>=size||y<0||y>=size)continue;
   const inF=dx>=0&&dx<=6&&dy>=0&&dy<=6;
   set(x,y,inF&&(dx===0||dx===6||dy===0||dy===6||(dx>=2&&dx<=4&&dy>=2&&dy<=4)));}}
  finder(0,0);finder(size-7,0);finder(0,size-7);
  for(let i=8;i<size-8;i++){set(i,6,i%2===0);set(6,i,i%2===0)}
  for(const cy of align)for(const cx of align){
   if((cx<=8&&cy<=8)||(cx>=size-9&&cy<=8)||(cx<=8&&cy>=size-9))continue;
   for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
    set(cx+dx,cy+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}
  /* reserve format cells */
  for(let i=0;i<9;i++){if(m[8][i]===null)m[8][i]=false;if(m[i][8]===null)m[i][8]=false}
  for(let i=0;i<8;i++){m[8][size-1-i]=false;m[size-1-i][8]=false}
  set(8,size-8,true); /* dark module */
  /* data placement, mask 0: (x+y)%2==0 */
  let bi=0,up=true;
  for(let col=size-1;col>0;col-=2){
   if(col===6)col=5;
   for(let i=0;i<size;i++){
    const y=up?size-1-i:i;
    for(const x of [col,col-1]){
     if(m[y][x]===null){
      let bit=bi<fb.length?fb[bi++]:0;
      if((x+y)%2===0)bit^=1;
      m[y][x]=bit===1;
     }}}
   up=!up;}
  /* format info: ECC M (00), mask 0 */
  let fmtData=(0<<3)|0,d=fmtData<<10;
  for(let i=14;i>=10;i--)if((d>>>i)&1)d^=0x537<<(i-10);
  const fmt=((fmtData<<10)|d)^0x5412;
  for(let i=0;i<15;i++){const mod=((fmt>>>i)&1)===1;
   if(i<6)set(8,i,mod);else if(i<8)set(8,i+1,mod);else set(8,size-15+i,mod);
   if(i<8)set(size-1-i,8,mod);else if(i===8)set(7,8,mod);else set(14-i,8,mod);}
  set(8,size-8,true);
  return m;
 }
 return {encode};
})();

/* Draw a QR code for `text` onto a canvas. Returns true on success. */
function drawQR(canvas, text, px) {
  if (!canvas || typeof QRCodeGen === 'undefined') return false;
  const m = QRCodeGen.encode(text);
  if (!m) return false;
  const n = m.length, quiet = 3;
  const scale = Math.max(2, Math.floor((px || 220) / (n + quiet * 2)));
  canvas.width = canvas.height = (n + quiet * 2) * scale;
  const x = canvas.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, canvas.width, canvas.height);
  x.fillStyle = '#1c1206';
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++)
    if (m[j][i]) x.fillRect((i + quiet) * scale, (j + quiet) * scale, scale, scale);
  return true;
}
