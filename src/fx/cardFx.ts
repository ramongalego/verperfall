// The prototype's card effects: twelve small vector animations in a 480 x 212 space, unchanged.
// Every newer card borrows the closest one (effects.json, "vectors") and colours it by its own element.
// A painted sprite sheet for the hit replaces these automatically: see paintedHit in vfx.ts.
import { EFFECTS, TIMING } from '../art/settings.ts';
import type { Element } from '../core/types.ts';
import { calm } from '../settings.ts';

type P = [number, number];

let holdUntil = 0;
/** Freezes effects for a moment on heavy hits. */
export const hitStop = (ms: number) => { holdUntil = Math.max(holdUntil, performance.now() + ms); };
export const held = (now: number) => now < holdUntil;

/** `place` moves the effect when the enemy is not in its usual spot. */
export function playCardFx(arena: HTMLElement, id: string, element: Element, place = '') {
  if (calm() || id === 'grit') return;
  const effect = EFFECTS.vectors[id] ?? element;
  const c = document.createElement('canvas');
  c.width = 1440; c.height = 636; c.className = 'fx'; c.style.transform = place; c.setAttribute('aria-hidden', 'true');
  arena.append(c);
  const g = c.getContext('2d')!;
  g.scale(3, 3);
  let last = performance.now(), ms = 0;
  const tick = (now: number) => {
    if (!held(now)) ms += Math.max(0, now - last);
    last = now;
    if (ms >= TIMING.effect || !c.isConnected) { c.remove(); return; }
    // The drawings below connect at 320 and end at 700, so other timings are stretched to fit.
    frame(g, effect, element, ms < TIMING.hit ? (ms / TIMING.hit) * 320 : 320 + ((ms - TIMING.hit) / (TIMING.effect - TIMING.hit)) * 380);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function frame(g: CanvasRenderingContext2D, id: number, element: number, ms: number) {
 g.clearRect(0,0,480,212);
 const [dark,mid,light,white]=EFFECTS.inks[element]!,{sin,cos,PI,round}=Math,cl=(x: number)=>Math.max(0,Math.min(1,x)),ease=(x: number)=>1-(1-cl(x))**2;
 const hit=ms-320,t=cl(ms/320),p=cl(hit/370),u=ease(t),fade=cl((700-ms)/240);
 const random=(i: number)=>{let v=sin(i*346+id*13+6)*25211;return v-Math.floor(v)};
 function path(points: P[]){g.beginPath();points.forEach(([x,y])=>g.lineTo(round(x),round(y)))}
 function fill(col: string,...points: P[]){path(points);g.closePath();g.fillStyle=col;g.fill()}
 function stroke(col: string,w: number,pts: P[]){path(pts);g.strokeStyle=col;g.lineWidth=w;g.lineJoin='bevel';g.stroke()}
 function line(pts: P[],w: number){stroke(dark,w+2,pts);stroke(mid,w+1,pts);stroke(light,w,pts);stroke(white,Math.max(1,w*.44),pts)}
 function arc(x: number,y: number,rx: number,ry: number,start: number,len: number,w: number,rot=0){
  function band(size: number,col: string,shift: number){const a: P[]=[],b: P[]=[];
   for(let i=0;i<=26;i++){let k=i/26,q=start+len*k,l=sin(PI*k)*size;
    for(let j of [0,1]){let r=shift+j*l,dx=(rx-r)*cos(q),dy=(ry-r*.75)*sin(q);
     (j?b:a).push([x+dx*cos(rot)-dy*sin(rot),y+dx*sin(rot)+dy*cos(rot)])}}
   fill(col,...a,...b.reverse())}
  band(w+2,dark,-1);band(w,mid,0);band(w*.68,light,.4);band(w*.28,white,.9)
 }
 function disc(x: number,y: number,r: number,col: string){if(r<=0)return;g.beginPath();g.arc(round(x),round(y),r,0,PI*2);g.fillStyle=col;g.fill()}
 function shard(x: number,y: number,dx: number,dy: number,w: number){
  let a=Math.atan2(dy,dx),v=sin(a)*w,h=cos(a)*w;
  let tip: P=[x+dx,y+dy],A: P=[x+dx*.24+v,y+dy*.24-h],B: P=[x+dx*.24-v,y+dy*.24+h],base: P=[x,y],m: P=[x+dx*.35,y+dy*.35];
  fill(mid,base,A,tip,B);fill(light,A,m,tip);fill(dark,B,base,m);stroke(white,1.6,[base,A,tip]);stroke(light,1,[tip,B])
 }
 function bolt(x: number,y: number,X: number,Y: number,seed: number,w: number){
  let pts: P[]=[[x,y]];for(let j=1;j<10;j++){let r=j/10,off=(random(seed+Math.floor(ms/63)*31+j)-.5)*15;pts.push([x+(X-x)*r+off,y+(Y-y)*r-off*.4])}
  pts.push([X,Y]);line(pts,w)
 }
 function sparks(x: number,y: number,n: number,rad: number,age: number,fall=0){
  if(age<=0||age>=1)return;
  for(let i=0;i<n;i++){let a=random(i)*PI*2,r=rad*(.35+.65*random(i+39))*ease(age),X=x+r*cos(a),Y=y+r*sin(a)+fall*age*age,l=(1-age)*(random(i+77)*9+2);
   stroke([white,light,mid][i%3]!,1+random(i+50)*2*(1-age),[[X,Y],[X-l*cos(a),Y-l*sin(a)]])}
 }
 function fire(x: number,y: number,r: number,q: number){
  for(let j=0;j<4;j++){
   let s=r*(1-j*.21),X=x+j*.8;
   fill([dark,mid,light,white][j]!,[X+s,y],[X+s*.3,y-s],[X-s*1.7,y-s*.6],[X-s*1.2,y-s*.24],[X-s*3,y+sin(q)*s],[X-s,y+s*.68],[X+.3*s,y+s]);
   disc(X,y,s*.88,[dark,mid,light,white][j]!)}
 }
 g.save();g.globalAlpha=fade;
 if(id===0){
  let x=288+69*t+22*p,y=160-29*sin(t*1.65)+22*p;
  arc(x-18,y+9,39,30,-2.9,4.15,19,-.25);
  arc(x-20,y+14,30,25,-2.5,3.5,10,-.25);
  for(let i=0;i<13;i++){let v=i/12*2.3-2.4,X=x-18+39*cos(v),Y=y+6+30*sin(v);disc(X,Y,3+random(i)*3,light);disc(X+1,Y-2,3,white)}
  sparks(x+6,y-14,18,27,t*.75,14)
 }else if(id===1){
  let x=245+116*t+30*p;
  for(let i=0;i<11;i++){let y=i*6-30;fire(x-y*y*.035,126+y,6+5*sin(i*.31),ms*.04+i)}
  arc(x-40,126,52,41,-1.44,2.88,17)
 }else if(id===2||id===5){
  for(let i=0;i<5;i++){
   let k=cl((ms-i*38)/180),x=132+i*7,y=164,h=(id===2?64:52)*(1-.12*Math.abs(2-i))*ease(k)*(1-p*p);
   if(k===0)continue;
   if(id===2)shard(x,y,5+i*2,-h,7);
   else{let top=y-h;fill(dark,[x-5,y],[x-3,top+5],[x+5,top],[x+8,top+9],[x+6,y]);fill(mid,[x-4,y],[x-2,top+6],[x+4,top+2],[x+2,y]);fill(light,[x-2,top+6],[x+4,top+2],[x+2,top+19]);stroke(white,1,[[x-3,top+5],[x+5,top]])}
   sparks(x,158,5,19,k*.8,5)
  }
  if(hit>-95)for(let j=-1;j<=1;j++)shard(350+j*10,163,6*j,-(35+15*Number(j===0))*ease((hit+95)/130)*(1-p),7)
 }else if(id===3){
  for(let j=0;j<3;j++){let k=cl((ms-95-j*55)/154);if(!k||hit>100+j*35)continue;
   let x=298+j*14;bolt(x,63,x+58*k,63+83*k,j*10,3);
   if(k>.8)bolt(x+30,107,x+18,140,j*6,1)}
 }else if(id===4){
  for(let i=0;i<4;i++){let a=ms*.013+i*1.3;arc(347+15*t,150-i*12,20+i*6,9,a,4.9,7,-.21)}
  for(let i=0;i<14;i++){let a=ms*.013+i;let x=359+38*cos(a),y=159-((ms*.13+i*16)%70)+8*sin(a);shard(x,y,6*sin(a),-4,2)}
 }else if(id===6||id===9){
  let r=(9+36*u)*(1+.09*p);
  g.globalAlpha=.18*fade;disc(110,128,r,mid);g.globalAlpha=fade;
  arc(110,128,r,r,-.2,6.29,4);arc(110,128,r-2,r-2,2.8,3.4,6);
  for(let j=0;j<6;j++){let a=ms*.004+j*PI/3;
   if(id===6){disc(110+cos(a)*r,128+sin(a)*r,3,light);disc(111+cos(a)*r,127+sin(a)*r,1.5,white)}
   else bolt(110+cos(a)*r,128+sin(a)*r,110+cos(a+1)*r,128+sin(a+1)*r,j,1)}
  if(id===9&&ms>140&&hit<90)bolt(330,54,358,54+80*ease((ms-140)/200),1,4);
  if(id===6)arc(358,153,38*u,10,ms*.013,5.9,7);
 }else if(id===7){
  for(let i=-1;i<=1;i++){let k=cl((ms-35*(i+1))/284),x=271+92*k*k+24*p,y=127+i*(37-29*k)+9*sin(i*3+k*6);
   fire(x,y,9*(1-p),i+ms*.02)}
 }else if(id===8){
  let x=286+76*t*t+19*p,y=60+68*t*t+17*p;
  for(let j of [-1,1])shard(x-53+j*12,y-49-j*12,26,23,4);
  shard(x-55,y-49,58,52,10)
 }else if(id===10){
  for(let j of [-1,1]){let k=cl((ms-(j+1)*48)/296);if(!k)continue;
   arc(269+68*k+47*p,128+j*(18-19*k),35,54,-1.55,3.1,10,j*.89)}
 }else if(id===11){
  for(let i=0;i<6;i++){let a=i*1.047,l=(28+22*random(i))*u,x=356,y=158;
   line([[x,y],[x+l*.45*cos(a+.3),y+l*.24*sin(a+.3)],[x+l*cos(a),y+l*.5*sin(a)]],3)}
  for(let i=0;i<9;i++){let k=cl((ms-120-i*16)/340);if(k>0)shard(356+(random(i)-.5)*(34+66*k),161-sin(k*PI)*(24+random(i+8)*34),6,-10,5)}
 }
 if(hit>=0){
  sparks(358,130,26,53,p,18);
  if(hit<125){let r=1-hit/125;for(let i=0;i<8;i++){let a=i*PI/4+.2;shard(358,130,cos(a)*r*(i%2?19:34),sin(a)*r*(i%2?19:34),4*r)}disc(358,130,10*r,white)}
 }
 g.restore()
}
