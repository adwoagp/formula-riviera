import assert from 'node:assert/strict';
import { proximity } from '../src/ui/instruments.js';
const me={x:0,z:0,psi:0};
assert.deepEqual(proximity(me,[me,{x:3,z:-10},{x:-2,z:3}]),[1,2]);
assert.deepEqual(proximity(me,[{x:2,z:-6},{x:2,z:-2},{x:-2,z:0,out:true}]),[2,0]);
me.psi=Math.PI/2;
assert.deepEqual(proximity(me,[{x:1,z:2},{x:-14,z:-3}]),[0,2]);
console.log('Proximity passed');
