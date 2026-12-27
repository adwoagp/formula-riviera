import { BOX } from '../sim/contact.js';

// Project rivals onto the player's local axes, even across the start line.
export function proximity(me, cars) {
  let left = 0, right = 0;
  const s = Math.sin(me.psi), c = Math.cos(me.psi);
  for (const car of cars) {
    if (car === me || car.out || car.pit || car.done) continue;
    const x = car.x - me.x, z = car.z - me.z;
    const side = z*s - x*c, ahead = x*s + z*c;
    if (Math.abs(side) < .85 || Math.abs(side) > 5 || ahead > BOX.f + BOX.r || ahead < -12) continue;
    const level = ahead >= -BOX.f - BOX.r ? 2 : 1;
    if (side < 0) left = Math.max(level, left);
    else right = Math.max(level, right);
  }
  return [left, right];
}

export function instruments(race, settings) {
  const me = race.me;
  const sides = settings.spotter && !me.pit && !me.out && !me.done && race.state === 'race'
    ? proximity(me, race.cars) : [0, 0];
  for (let i = 0; i < 2; i++) {
    const el = document.getElementById('side' + i);
    const label = ['', 'Behind', 'Alongside'][sides[i]];
    if (el.textContent !== label) el.textContent = label;
    el.classList.toggle('overlap', sides[i] === 2);
  }
  const pedals = document.getElementById('pedalTrace');
  pedals.hidden = !settings.telemetry;
  if (settings.telemetry) {
    for (const key of ['thr','brk']) {
      const amount = Math.min(1, Math.max(0, me.uN?.[key] || 0));
      document.getElementById('pedal'+key).style.transform = 'scaleX('+amount.toFixed(2)+')';
    }
  }
}
