const g=game;
g.stop=1;g.S.talk='off';
function select(k,v){
 const el=document.querySelector('.seg[data-k="'+k+'"] button[data-v="'+v+'"]');
 el.click();
 if(el.getAttribute('aria-pressed')!=='true')throw Error(k+' selection');
}
for(const [gfx,w,h] of [[0,1278,590],[1,1621,749],[2,1908,882],[3,2544,1176]]){
 select('gfx',gfx);
 const label=document.getElementById('renderSize').textContent;
 log(gfx,label,g.post.w,g.post.h);
 if(g.post.w!==w||g.post.h!==h)throw Error('size');
 g.step(.016);g.draw();await gpu();
}
for(const [motion,v] of [[2,.4],[1,.12],[0,0]]){
 select('motion',motion);if(g.post.shutter.value!==v)throw Error('shutter');
}
g.S.mode='race';g.S.wx='heavy';g.begin();g.auto=.94;g.run(9);
for(let i=0;i<25;i++){g.step(1/60);g.draw();if(i%5===0)await gpu();}
await gpu();log('Ultra',g.state,g.race.w.rain);await shot('ultra11');
