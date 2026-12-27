// No changes to render size or scheduler. Count completed race frames after warmup.
const g=game;g.stop=1;
if(g.S.gfx!==3 || g.post.w!==2544 || g.post.h!==1176)throw Error('Ultra default');
const bench=async(id,mode,wx,start,seconds)=>{
  g.stop=1;g.S.mode=mode;g.S.talk='off';g.S.wx=wx;g.S.view=0;
  if(g.T.id!==id)await g.pick(g.TRACKS.find(t=>t.id===id));
  g.begin();g.view=0;g.auto=.96;g.run(start);g.stop=0;
  await sleep(3000);
  const times=[],post=g.post,render=post.render;
  post.render=function(...args){times.push(performance.now());return render.apply(this,args)};
  const t=performance.now(),n=post.n;
  await sleep(seconds*1000);
  g.stop=1;await gpu();
  const duration=(performance.now()-t)/1000;
  post.render=render;
  const dt=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
  const fps=(post.n-n)/duration;
  log({id,mode,wx,cars:g.race.cars.length,size:[post.w,post.h],frames:post.n-n,duration:+duration.toFixed(3),fps:+fps.toFixed(2),p95ms:+dt[Math.floor(dt.length*.95)].toFixed(1),worst:dt.slice(-4),over25ms:dt.filter(d=>d>25).length,state:g.state});
};
await bench('redbullring','free','dry',2,15);
await bench('bahrain','free','dry',30,15);
await bench('bahrain','race','dry',6,15);
await bench('bahrain','race','heavy',6,15);await shot('rain12');
