const g=game;
g.stop=1;g.S.mode='race';g.S.talk='text';g.begin();g.run(9);g.step(.06);g.draw();
log(g.state,g.race.state,document.getElementById('gain').textContent);
for(const response of [0,1]){
 g.S.response=response;g.input.reset();
 window.dispatchEvent(new MouseEvent('mousemove',{clientX:innerWidth/2+550,movementX:550}));
 log('response',response,g.input.tgt);
}
g.input.reset();g.input.ml=1;g.run(.5);g.step(.06);g.draw();
log('gas',document.getElementById('pedalthr').style.transform);
await gpu();await shot('v10');
g.input.locked=true;g.input.reset();
for(let i=0;i<55;i++)window.dispatchEvent(new MouseEvent('mousemove',{movementX:10}));
log('batched',g.input.tgt);
const me=g.race.me,car=g.race.cars.find(c=>c!==me);
car.x=me.x-2.4*Math.cos(me.psi);car.z=me.z+2.4*Math.sin(me.psi);
g.ui.tm.num=0;g.step(0);g.draw();log('right',document.getElementById('side1').textContent);
