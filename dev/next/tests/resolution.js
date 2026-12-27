const g=game;
g.stop=1;g.S.mode='free';g.S.talk='off';g.S.wx='dry';g.S.view=1;g.S.car=2;g.begin();g.view=1;g.auto=.96;
g.run(2);
const display=()=>[g.post.w,g.post.h,g.info.scale,Math.round(1/g.info.frame),g.post.shutter.value,g.post.sharp.value];
const v=g.S.motion===undefined?'10':'11';
g.stop=0;
for(let i=0;i<6;i++){await sleep(2000);log('size, scale, fps, blur, sharpness',display())}
g.stop=1;
const m=g.race.me,T=g.T,s=T.L*.13;
m.reset(s,T.samp(T.line,s),85);m.dist=s;g.eye.cut=1;g.post.reset.value=1;
for(let i=0;i<26;i++){g.step(1/60);g.draw();if(i%5===0)await gpu()}
await gpu();log('speed',m.vx*3.6);await shot('race'+v);
