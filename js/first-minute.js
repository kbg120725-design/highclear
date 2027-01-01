// The first minute of play: no reading. The world stops when the shuttle arrives and only the control to touch is lit.
const SHOTS = {
  clear: { word: '높이 멀리!' },
  drop: { word: '살짝 톡!' },
  smash: { word: '세게 쾅!' },
};
const KEYS = { clear: 'G', drop: 'H', smash: 'F', jump: 'Space', serve: 'H' };
// stop: the world waits for the press. Otherwise it only slows down a little.
const STEPS = [
  { move: { x: -1.7, z: 3.3 } }, { move: { x: 1.5, z: 2.1 } },
  { shot: 'clear', stop: true }, { shot: 'clear' },
  { shot: 'drop', stop: true }, { shot: 'drop' },
  { shot: 'smash', stop: true }, { shot: 'smash' },
  { side: -1.7, stop: true }, { side: 1.7 }, { side: -1.7 },
];
// Progress badges: icon and how many steps belong to it.
const PARTS = [['🏃', 2], ['☁️', 2], ['🍃', 2], ['🔥', 2], ['🏸', 3]];
const HAND = '<svg viewBox="0 0 58 74" fill="#fff" stroke="#0b1730" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M19 9a6.5 6.5 0 0 1 13 0v22c1-3 10-3 11 2 2-3 10-1 10 5v15c0 12-7 19-19 19-10 0-15-4-20-13L4 43c-3-6 4-10 8-6l7 8z"/><path d="M32 31v9M43 34v8" fill="none"/></svg>';
const PRAISE = ['좋아요!', '나이스!', '완벽해요!', '최고예요!'];

export function createFirstMinute({ state, player, shuttle, ring, machine, aim, reach, timeToContact, sound, confetti, physics, onDone, onPlay, onHome }) {
  const root = document.createElement('div');
  root.id = 'firstMinute';
  root.hidden = true;
  root.innerHTML = `<ol class="fm-steps" aria-label="배우기 진행"></ol><button type="button" class="fm-skip">건너뛰기</button>
    <div class="fm-word" role="status"></div><div class="fm-light"></div><div class="fm-hand" aria-hidden="true">${HAND}<kbd></kbd></div>
    <div class="fm-end" hidden><span>🏆</span><strong>준비 끝!</strong><p class="fm-gift"></p><button type="button" class="fm-play">첫 경기 하기</button><button type="button" class="fm-home">홈으로</button></div>`;
  document.body.append(root);
  const el = (name) => root.querySelector('.fm-' + name);
  const hasKeys = matchMedia('(hover:hover) and (pointer:fine)').matches;
  el('steps').innerHTML = PARTS.map(([icon]) => `<li>${icon}</li>`).join('');

  const me = { active: false };
  let at = 0, timer = 0, misses = 0, won = false, shown = '';

  const step = () => STEPS[at];
  const controls = () => step().move ? ['joy'] : step().shot ? [step().shot] : ['joy', 'clear', 'drop', 'smash'];
  const say = (word, good) => {
    el('word').textContent = word;
    el('word').classList.toggle('good', Boolean(good));
    el('word').classList.remove('pop'); void el('word').offsetWidth; el('word').classList.add('pop');
  };
  // Hand, spotlight and word move to one control; null puts them away.
  function point(target, word = '', drag = '') {
    const id = target + word + drag;
    if (id === shown) return;
    shown = id;
    root.classList.toggle('pointing', Boolean(target));
    root.classList.toggle('fm-move', target === 'joy'); // keep the court bright: that is where to look
    if (word) say(word);
    if (!target) return;
    const node = target === 'joy' ? document.getElementById('joyZone') : document.querySelector(`#rightActionPad [data-act="${target}"]`);
    const box = node.getBoundingClientRect(), size = Math.max(box.width, box.height) + 18;
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    Object.assign(el('light').style, { width: size + 'px', height: size + 'px', left: x - size / 2 + 'px', top: y - size / 2 + 'px' });
    Object.assign(el('hand').style, { left: x + 'px', top: y + 'px' });
    el('hand').dataset.drag = drag;
    el('hand').classList.toggle('above', (!drag || drag === 'hold' || drag === 'long') && !hasKeys && y + 88 > innerHeight); // no room below the lowest buttons
    root.querySelector('kbd').textContent = !hasKeys ? '' : target === 'joy' ? { left: '←', right: '→', up: '↑ →', top: '↑' }[drag] || '← →' : drag === 'hold' ? { clear: 'R', drop: 'E' }[target] : drag === 'long' ? 'G' : KEYS[target];
  }
  function enter() {
    misses = 0; won = false; timer = 0.5;
    shuttle.inPlay = false; shuttle.y = -5; shuttle.vx = shuttle.vy = shuttle.vz = 0; state.shuttleTrail = [];
    for (const name of ['joy', 'clear', 'drop', 'smash', 'jump']) document.body.classList.toggle('fm-no-' + name, !controls().includes(name));
    let first = 0;
    PARTS.forEach(([, count], i) => {
      const badge = el('steps').children[i], inside = at - first;
      badge.className = inside >= count ? 'done' : inside >= 0 ? 'now' : '';
      badge.style.setProperty('--part', `${Math.max(0, inside) / count * 100}%`);
      first += count;
    });
    ring.visible = Boolean(step().move);
    if (step().move) {
      ring.position.set(step().move.x, 0.025, step().move.z);
      point('joy', '원으로 가요!', step().move.x < player.x ? 'left' : 'up');
    } else { point(null); say(''); if (step().shot) { player.x = 0; player.z = 3.2; player.vx = player.vz = 0; } }
  }
  function succeed() {
    if (won) return;
    won = true; timer = step().move ? 0.55 : 1.25; ring.visible = false;
    point(null); say(PRAISE[at % PRAISE.length], true); sound.playScore(true);
  }
  function feed() {
    const fromX = machine.group.position.x, fromZ = machine.group.position.z + 0.35;
    const x = step().side ?? 0.32, z = 2.95;
    const v = aim(fromX, fromZ, x, z, 1.32, 'normal');
    Object.assign(shuttle, { x: fromX, y: 1.32, z: fromZ, vx: v.vx, vz: v.vz, vy: 8.9, inPlay: true, lastHitter: 2, hitLockTimer: 0.06, isSmash: false, isChanceBall: false, shotStyle: 'clear', hitGrade: 'good' });
    machine.recoil = 1;
    state.rallyCount = 1; state.shuttleTrail = [];
    sound.playMachineFeed();
  }
  me.start = (playLabel = '첫 경기 하기') => {
    el('play').textContent = playLabel;
    me.uncue();
    me.active = true; at = 0; root.hidden = false; el('end').hidden = true; shown = '';
    document.body.classList.add('fm');
    player.x = 0; player.z = 3.2; player.y = 0; player.vx = player.vz = 0;
    state.phase = 'rally';
    enter();
  };
  me.stop = () => {
    me.uncue();
    if (!me.active) return;
    me.active = false; root.hidden = true; ring.visible = false; shuttle.inPlay = false;
    state.phase = 'menu'; // a room only lets in someone who is not playing
    document.body.classList.remove('fm', ...['joy', 'clear', 'drop', 'smash', 'jump'].map((n) => 'fm-no-' + n));
  };
  me.allows = (act) => !me.active || (!won && el('end').hidden && controls().includes(act));
  // How fast the world runs this frame.
  me.scale = () => {
    if (!me.active || won || !shuttle.inPlay || shuttle.lastHitter !== 2 || step().move) return 1;
    const pressed = Boolean(player.swingBufferAct), { dist3D, hittable } = reach(player);
    const easy = step().stop || misses > 1;
    if (step().side !== undefined) { // walk under it first, then hit
      const away = Math.abs(shuttle.x - player.x) > 0.95 && shuttle.z > -1.5 && !hittable;
      if (away) { point('joy', '공 밑으로!', step().side < 0 ? 'left' : 'right'); return easy ? 0.16 : 0.75; }
      point(shuttle.z > 0 ? 'clear' : null, shuttle.z > 0 ? '이제 쳐요!' : '');
    }
    if (pressed) return 1;
    const now = hittable && (dist3D < 0.34 || timeToContact(player) < 0.02);
    if (step().shot && (now || dist3D < 2.1)) point(step().shot, SHOTS[step().shot].word);
    if (now && easy) return 0;
    return dist3D < 2.1 ? (easy ? 0.4 : 0.7) : 1;
  };
  me.step = (dt, now) => {
    state.needHomeReturn = false;
    if (!el('end').hidden) return;
    if (shuttle.inPlay) physics(dt);
    if (won) {
      timer -= dt;
      if (timer > 0) return;
      if (++at < STEPS.length) return enter();
      shuttle.inPlay = false; say(''); el('gift').textContent = onDone(); el('end').hidden = false; confetti(60); sound.playWin();
      return;
    }
    if (step().move) {
      ring.scale.setScalar(1 + Math.sin(now * 0.009) * 0.16);
      if (Math.hypot(player.x - step().move.x, player.z - step().move.z) < 0.7) succeed();
    } else if (!shuttle.inPlay) {
      timer -= dt;
      if (timer <= 0) feed();
    } else if (shuttle.lastHitter === 1) succeed();
  };
  // The shuttle came down. Nothing to lose: another one is on its way.
  me.landed = () => {
    shuttle.inPlay = false;
    if (won) return;
    misses++; timer = 0.5; point(null); say('한 번 더!');
  };
  addEventListener('resize', () => { shown = ''; if (me.active && step()?.move && !won) point('joy', '원으로 가요!', step().move.x < player.x ? 'left' : 'up'); });
  // The same hand and words for the lessons: no dimming, no progress badges. Words fade by themselves.
  let fade = 0;
  me.cue = (target, word = '', drag = '', good = false) => {
    if (me.active) return;
    root.hidden = false; root.classList.add('fm-cue');
    point(target, '', drag);
    if (!word || (word === el('word').textContent && el('word').classList.contains('show'))) return;
    say(word, good); el('word').classList.add('show');
    clearTimeout(fade); fade = setTimeout(() => el('word').classList.remove('show'), good ? 1000 : 2400);
  };
  me.uncue = () => { clearTimeout(fade); root.classList.remove('fm-cue', 'pointing', 'fm-move'); el('word').classList.remove('show'); shown = ''; if (!me.active) root.hidden = true; };
  const leave = (next) => () => { me.stop(); next(); };
  el('skip').onclick = leave(onHome); el('home').onclick = leave(onHome); el('play').onclick = leave(onPlay);
  return me;
}
