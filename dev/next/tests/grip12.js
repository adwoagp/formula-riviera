const g=game;
g.stop=1;
log('Initial graphics',g.S.gfx,g.post.w,g.post.h);
if(g.S.gfx!==3||g.post.w!==2544||g.post.h!==1176)throw Error('Ultra default');
document.getElementById('sw').children[1].click();
g.S.mode='free';g.S.talk='off';g.S.wx='dry';g.S.view=0;
await g.pick(g.TRACKS.find(t=>t.id==='bahrain'));
g.begin();g.view=0;g.auto=.96;g.run(38);
const key=g.hero.set.bind(g.hero);
let turn=0;
g.hero.set=(p,c,dt,st)=>key(p,c,dt,{...st,hand:turn,buzz:0});
for(const [id,a] of [['grip',.18],['left',-.91],['right',.95],['centre',0]]){
  turn=a;
  for(let i=0;i<22;i++){g.step(1/60);g.draw();if(i%6===0)await gpu()}
  await gpu();log(id,g.hero.a);await shot('v12-'+id);
}
