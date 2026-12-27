import assert from 'node:assert/strict';
import { Arms } from '../src/gfx/arms.js';
import { STEER, TILT } from '../tools/model/dims.mjs';
import { NODES } from '../tools/model/list.mjs';
const arms=new Arms({...NODES,steer:STEER,steerTilt:TILT});
const at=({R,t},p)=>t.map((v,i)=>v+R[i*3]*p[0]+R[3*i+1]*p[1]+R[3*i+2]*p[2]);
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const dst=new Float32Array(128);
let previous, maxStep=0;
for(let i=-195;i<=195;i++){
  const a=i*.01;
  arms.write(a,dst);
  assert(dst.every(Number.isFinite));
  const [G,P,F]=arms.solve(a);
  assert(gap(at(G,arms.G),at(P,arms.G))<1e-6);
  const w=at(P,arms.W);
  assert(gap(w,at(F,arms.W))<1e-6);
  if(previous)maxStep=Math.max(maxStep,gap(w,previous));
  previous=w;
}
assert(maxStep<.004);
console.log('391 wheel angles passed. Max wrist travel per .01 radian', (maxStep*1000).toFixed(2), 'mm');
