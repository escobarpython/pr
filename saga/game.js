'use strict';
/* =====================================================================
   SAGA DA CALCULADORA — um jogo separado, feito com os sprites desenhados à mão
   ===================================================================== */

const W = 960, H = 540, GY = 410;            // tela lógica e altura do chão
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');

function fit() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
}
addEventListener('resize', fit); fit();

/* ---------- imagens ---------- */

const NAMES = ['tom-idle','tom-w1','tom-w2','tom-w3','tomu-idle','tomu-w1','tomu-w2','tomu-w3','tom-arm',
  'giant-head','giant-body','giant-hand','giant-photo','bat','bat-hit','heart-0','heart-1','star','hatman',
  'knife','knife-small','rock','portal-ring','sign','cave-arch','pit','pillar','plat-1','plat-2','plat-3',
  'tuft-1','tuft-2','orb','shaft-l','shaft-r','shaft-plant','man-1','man-2','head-photo','bench','umbrella',
  'slot','cloud-1','cloud-2','cloud-m','cloud-s','rain','tree-big','tree-small','tree-a','tree-b','bg-1',
  'flower-1','flower-2','flower-3','flower-4','cairn','arrow-right'];
const ONEX = new Set(['giant-photo', 'head-photo', 'rain', 'cloud-1', 'cloud-2', 'flower-1', 'flower-2', 'flower-3', 'flower-4']);   // o resto foi salvo em 2x
const IMG = {};

const nat = n => { const i = IMG[n], f = ONEX.has(n) ? 1 : 2; return [i.naturalWidth / f, i.naturalHeight / f]; };

function spr(n, x, y, o = {}) {
  const i = IMG[n]; if (!i) return null;
  const [w0, h0] = nat(n);
  let h = o.h !== undefined ? o.h : h0 * (o.s || 1), w = h * w0 / h0;
  if (o.w) { w = o.w; h = w * h0 / w0; }
  ctx.save();
  ctx.globalAlpha = o.a ?? 1;
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale(o.flip ? -1 : 1, o.flipY ? -1 : 1);
  ctx.drawImage(i, -w * (o.ax ?? 0.5), -h * (o.ay ?? 1), w, h);
  ctx.restore();
  return { w, h };
}

/* ---------- entrada ---------- */

const MAP = {
  ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
  ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump', ArrowDown: 'down', s: 'down', S: 'down',
  e: 'talk', E: 'talk', Enter: 'talk', q: 'dash', Q: 'dash', Shift: 'dash',
  j: 'knife', J: 'knife', z: 'knife', Z: 'knife', k: 'magic', K: 'magic', x: 'magic', X: 'magic',
  l: 'rock', L: 'rock', c: 'rock', C: 'rock', h: 'head', H: 'head', v: 'head', V: 'head',
};
const down = {}, edge = {};
const press = k => { if (!down[k]) edge[k] = true; down[k] = true; };
const release = k => { down[k] = false; };
addEventListener('keydown', e => { const k = MAP[e.key]; if (k) { e.preventDefault(); if (!e.repeat) press(k); } });
addEventListener('keyup', e => { const k = MAP[e.key]; if (k) release(k); });
addEventListener('blur', () => { for (const k in down) down[k] = false; });
const hit = k => edge[k];
const held = k => down[k];

document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(k); });
  const up = () => release(k);
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
});

let pointer = null;   // toque/clique em coordenadas lógicas
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  pointer = { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  edge.talk = true;
});

/* ---------- estado global ---------- */

const G = { hp: 3, knife: false, rocks: 0, head: false, under: false, shake: 0, toasts: [], over: false, t: 0, has: { magic: false, knife: false, rock: false, head: false }, pop: {}, wob: {}, thanked: false };
const tom = { x: 0, y: GY, vx: 0, vy: 0, face: 1, onGround: true, anim: 0, inv: 0, arm: 0, sc: 1, rot: 0, hidden: false, alpha: 1, dash: 0, dashCd: 0, dashDir: 1, trail: [] };
let scene = null, cam = 0, fade = { a: 0, dir: 0, cb: null };
let lift = 0;                         // 0..1: a cena sobe quando a caixa de diálogo abre
const LIFT = 96;
function ui(fn) { ctx.save(); ctx.translate(0, lift * LIFT); fn(); ctx.restore(); }
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);
const shake = v => { G.shake = Math.max(G.shake, v); };
const sfx = (n, a) => { if (typeof Snd !== 'undefined') Snd.fx(n, a); };
const toast = (text, t = 2.8) => { G.toasts.push({ text, t, max: t }); sfx('toast'); };
const bark = (text, t = 2.6) => { if (G.toasts.length < 2) toast(text, t); };   // fala solta, sem empilhar demais

/* itens ficam em segredo até serem desbloqueados */
function refreshTouch() {
  document.querySelectorAll('#touch button').forEach(b => {
    const k = b.dataset.k;
    if (k in G.has) b.style.display = G.has[k] ? '' : 'none';
  });
}
function unlock(k) { if (!G.has[k]) { G.has[k] = true; G.pop[k] = G.t; refreshTouch(); } }
function controlsLine() {
  return '← →  andar     ↑  pular     Q  dash     E  falar' + (G.has.magic ? '     K  mão' : '') + (G.has.knife ? '     J  faca' : '') + (G.has.rock ? '     L  pedra' : '') + (G.has.head ? '     H  cabeça' : '');
}
const noise = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
const noiseAt = i => noise(i * 7.3 + 1.7);

function goScene(next, cb) {
  if (fade.dir) return;
  fade = { a: 0, dir: 1, cb: () => { if (cb) cb(); scene = next; next.enter(); fade.dir = -1; } };
}

/* ---------- explosões: os desenhos pontudos viram efeito de impacto ---------- */

const fxs = [];
function burst(x, y, s = 1, kind = 'tuft-1') { fxs.push({ x, y, s, kind, t: 0, rot: rand(-0.5, 0.5) }); }
function updateFx(dt) { for (const f of fxs) f.t += dt; for (let i = fxs.length - 1; i >= 0; i--) if (fxs[i].t > 0.42) fxs.splice(i, 1); }
function drawFx() {
  for (const f of fxs) {
    const p = f.t / 0.42;
    spr(f.kind, f.x - cam, f.y, { h: 70 * f.s * (0.55 + p * 0.9), ay: 0.5, rot: f.rot, a: 1 - p * p });
  }
}

/* ---------- diálogo: caixa embaixo, sempre com opções ---------- */

/* árvore de diálogo: { id: [fala, [[opção, destino, evento?], ...], evento?] }   (destino null = encerrar) */
const FONT = s => `${s}px "EB Garamond", Georgia, serif`;
const dlg = { active: false, tree: null, who: '', t: '', opts: [], shown: 0, sel: 0, rects: [], onEnd: null };

function talk(tree, who, start = 'a', onEnd = null, sid = null) {
  dlg.tree = tree; dlg.who = who; dlg.sid = sid; dlg.onEnd = onEnd; dlg.active = true; node(start);
}
function node(id) {
  if (id === null || id === undefined) { dlg.active = false; const f = dlg.onEnd; dlg.onEnd = null; if (f) f(); return; }
  const n = dlg.tree[id];
  dlg.t = n[0]; dlg.opts = n[1] && n[1].length ? n[1] : [['(continuar)', null]]; dlg.shown = 0; dlg.sel = 0; dlg.rects = [];
  fire(n[2]);
}
function fire(ev) {
  if (!ev) return;
  for (const e of [].concat(ev)) {
    if (e === 'wobble') { G.wob[dlg.sid] = G.t + 0.7; sfx('shake'); }              // o objeto que está falando treme
    else if (e === 'thanks') G.thanked = true;
    else if (scene.onEv) scene.onEv(e);
  }
}
function updateDialog(dt) {
  if (!dlg.active) return;
  const done = dlg.shown >= dlg.t.length, before = Math.floor(dlg.shown);
  dlg.shown = Math.min(dlg.t.length, dlg.shown + dt * 55);
  const now = Math.floor(dlg.shown);
  if (now > before && now % 2 === 0 && /\S/.test(dlg.t[now - 1] || '')) sfx('blip', dlg.sid || dlg.who);
  if (!done) { if (hit('talk') || hit('jump')) dlg.shown = dlg.t.length; return; }
  if (hit('jump')) { dlg.sel = (dlg.sel + dlg.opts.length - 1) % dlg.opts.length; sfx('move'); }
  if (hit('down')) { dlg.sel = (dlg.sel + 1) % dlg.opts.length; sfx('move'); }
  let pick = -1;
  if (pointer) dlg.rects.forEach((r, k) => { if (pointer.x > r.x && pointer.x < r.x + r.w && pointer.y > r.y && pointer.y < r.y + r.h) pick = k; });
  else if (hit('talk')) pick = dlg.sel;
  if (pick >= 0) {
    const [, to, ev] = dlg.opts[pick]; sfx('select');
    fire(ev);
    node(to);
  }
}

function wrap(text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  lines.push(cur);
  return lines;
}

function chalkBox(x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,0.93)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  for (let s = 0; s < 4; s++) {
    const [ax, ay] = pts[s], [bx, by] = pts[s + 1], n = 14;
    for (let i = 0; i <= n; i++) {
      const t = i / n, px = ax + (bx - ax) * t + (noise(s * 31 + i) - 0.5) * 3, py = ay + (by - ay) * t + (noise(s * 17 + i + 5) - 0.5) * 3;
      (s === 0 && i === 0) ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
}

function drawDialog() { if (dlg.active) ui(drawDialogBox); }
function drawDialogBox() {
  const px = 36, pw = W - 72, py = 336, ph = 190;
  chalkBox(px, py, pw, ph);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = 'italic 21px "EB Garamond", Georgia, serif'; ctx.fillStyle = '#8a867c';
  ctx.fillText(dlg.who, px + 28, py + 36);
  ctx.font = FONT(27); ctx.fillStyle = '#fff';
  const lines = wrap(dlg.t.slice(0, Math.floor(dlg.shown)), pw - 70);
  const full = wrap(dlg.t, pw - 70).length;
  lines.forEach((l, i) => ctx.fillText(l, px + 28, py + 74 + i * 33));
  if (dlg.shown < dlg.t.length) return;
  const top = py + 74 + full * 33 + 4, gap = Math.min(33, (py + ph - 14 - top) / dlg.opts.length);
  ctx.font = FONT(24); dlg.rects = [];
  dlg.opts.forEach(([t], k) => {
    const y = top + k * gap + 20;
    ctx.fillStyle = k === dlg.sel ? '#fff' : '#8a867c';
    ctx.fillText((k === dlg.sel ? '›  ' : '    ') + t, px + 38, y);
    dlg.rects.push({ x: px + 20, y: y - 22, w: pw - 60, h: gap });
  });
}

/* ---------- bocas: abrem e fecham enquanto o texto aparece ---------- */
const typing = () => dlg.active && dlg.shown < dlg.t.length;
const speaking = id => dlg.active && dlg.sid === id;

function mouth(x, y, size) {
  const open = typing() ? 0.5 + 0.5 * Math.sin(G.t * 17) : 0.08;
  const w = size, h = size * (0.2 + 0.6 * open);
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#000'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); ctx.fill(); ctx.stroke();
  if (open > 0.4) { ctx.beginPath(); ctx.ellipse(0, h * 0.2, w * 0.24, h * 0.2, 0, 0, Math.PI); ctx.stroke(); }   // a língua
  ctx.restore();
}

/* a cabeça do Guadalupe flutua perto de Tom e dá pra conversar com ela (H) */
function drawCompanion() {
  if (!G.head) return;
  const x = tom.x - cam - tom.face * 50, y = tom.y - 150 + Math.sin(G.t * 3) * 6;
  spr('head-photo', x, y, { h: 56, ay: 0.5, rot: Math.sin(G.t * 2) * 0.12, a: 0.95 });
  if (speaking('head')) mouth(x, y + 11, 17);
}
function headTip(root) {
  if (G.hp <= 1) return 'low';
  if (root === 'v') return 'void';
  if (root === 'x') { const b = scenes.boss; return b.calc ? 'boss3' : b.hp <= BOSS.p2 ? 'boss2' : 'boss1'; }
  const c = scenes.cave;
  if (c.lock) return 'bats';
  if ([4000, 7450].some(x => Math.abs(tom.x - x) < 700) && G.hp < 3) return 'bench';
  if (tom.x < 1300) return 'start';
  return Math.random() < 0.5 ? 'random' : 'bats';
}
function headKey(root) {
  if (hit('head') && G.head && !dlg.active) {
    const tip = HEAD_TIPS[headTip(root)], opts = [['valeu.', null]];
    if (root === 'x') opts.push(['me joga nele!', null, 'throwHead']);
    talk({ a: [tip, opts] }, 'Cabeça do Guadalupe', 'a', null, 'head'); return true;
  }
  return false;
}

/* ---------- desenho de terreno à mão ---------- */

function chalkLine(x0, x1, yf, o = {}) {
  ctx.save();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = o.w || 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = o.a ?? 0.92;
  ctx.beginPath();
  const start = Math.floor(x0 / 24) * 24;
  for (let x = start; x <= x1 + 24; x += 24) {
    const y = yf(x) + (noise(x / 24) - 0.5) * 3.5;
    x === start ? ctx.moveTo(x - cam, y) : ctx.lineTo(x - cam, y);
  }
  ctx.stroke(); ctx.restore();
}

function mountains(parallax, alpha = 0.5) {
  const w = 1100, [w0, h0] = nat('bg-1'), h = w * h0 / w0, top = GY - 0.9 * h;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, top + h * 0.74); ctx.clip();
  const off = -((cam * parallax) % w);
  for (let k = 0; k < 3; k++) spr('bg-1', off + k * w, top + h, { w, ax: 0, a: alpha });
  ctx.restore();
}

function clouds(t, n = 4, alpha = 0.5) {
  const names = ['cloud-1', 'cloud-2', 'cloud-m', 'cloud-s'];
  for (let k = 0; k < n; k++) {
    const sp = 6 + k * 3, w = 170 + (k % 3) * 60, x = ((t * sp + k * 330 - cam * 0.08) % (W + 500)) - 250;
    spr(names[k % 4], x, 60 + (k % 3) * 38, { w, ay: 0, a: alpha });
  }
}

const rainDrops = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: rand(0.15, 0.24), v: rand(520, 760) }));
function rain(dt, alpha = 0.4, endY = GY + 40) {
  for (const d of rainDrops) {
    d.x -= 0.66 * d.v * dt; d.y += 0.75 * d.v * dt;
    if (d.y > endY || d.x < -20) { d.x = rand(0, W + 200); d.y = rand(-80, 40); }
    spr('rain', d.x, d.y, { s: d.s, a: alpha * (0.5 + d.s), ay: 0.5 });
  }
}

/* ---------- Tom ---------- */

const TOM_K = 0.67, TOMU_K = 1.13;
const SPEED = 235, JUMP = 650, GRAV = 1950, DASH_SPEED = 780;

function tomSprite() {
  const pre = G.under ? 'tomu-' : 'tom-';
  let n = pre + 'idle';
  if (!tom.onGround) n = pre + 'w2';
  else if (Math.abs(tom.vx) > 20) n = pre + 'w' + (1 + (Math.floor(tom.anim) % 3));
  return { n, k: G.under ? TOMU_K : TOM_K };
}
const tomFlip = () => tom.face < 0;      // os desenhos olham para a direita

function drawTom(sx = tom.x - cam, sy = tom.y) {
  if (tom.hidden) return;
  const { n, k } = tomSprite(), h = nat(n)[1] * k * tom.sc;
  for (const g of tom.trail) spr(n, g.x - cam, g.y, { h, flip: g.flip, a: g.t * 1.6 });
  if (tom.inv > 0 && tom.dash <= 0 && Math.floor(tom.inv * 14) % 2) return;
  spr(n, sx, sy, { h, flip: tomFlip(), rot: tom.rot, a: tom.alpha });
  if (speaking('tom')) mouth(sx, sy - h * 0.52, 20);
  if (tom.arm > 0) spr('tom-arm', sx + tom.face * 40 * tom.sc, sy - 74 * tom.sc, { h: 30, flip: tom.face < 0, a: Math.min(1, tom.arm * 8) });
}

/* movimento: groundAt(x), plataformas opcionais, dash com Q */
function moveTom(dt, o) {
  const canMove = o.canMove !== false;
  const dir = canMove ? (held('right') ? 1 : 0) - (held('left') ? 1 : 0) : 0;
  if (dir) tom.face = dir;
  tom.dashCd -= dt;
  if (canMove && hit('dash') && tom.dashCd <= 0 && tom.dash <= 0) { tom.dash = 0.18; tom.dashCd = 0.7; tom.dashDir = dir || tom.face; tom.vy = 0; shake(2); sfx('dash'); }
  const prevY = tom.y;
  if (tom.dash > 0) {
    tom.dash -= dt; tom.vx = tom.dashDir * DASH_SPEED; tom.vy = 0;
    tom.trail.push({ x: tom.x, y: tom.y, flip: tomFlip(), t: 0.3 });
  } else {
    tom.vx = dir * SPEED;
    if (canMove && hit('jump') && tom.onGround) { tom.vy = -JUMP; tom.onGround = false; sfx('jump'); }
    tom.vy += GRAV * dt;
  }
  tom.y += tom.vy * dt; tom.x += tom.vx * dt;
  tom.x = clamp(tom.x, o.minX, o.maxX);
  for (const g of tom.trail) g.t -= dt;
  tom.trail = tom.trail.filter(g => g.t > 0);
  const floor = o.groundAt(tom.x);
  tom.onGround = false; tom.standing = null;
  if (tom.y >= floor) { tom.y = floor; tom.vy = 0; tom.onGround = true; }
  else if (o.plats && tom.vy >= 0) {
    for (const p of o.plats) if (tom.x > p.x0 && tom.x < p.x1 && prevY <= p.y + 2 && tom.y >= p.y) { tom.y = p.y; tom.vy = 0; tom.onGround = true; tom.standing = p; }
  }
  if (tom.onGround && dir) tom.anim += dt * 9; else if (!dir) tom.anim = 0;
  if (tom.inv > 0) tom.inv -= dt;
  if (tom.arm > 0) tom.arm -= dt;
}

function hurtTom(n = 1) {
  if (tom.inv > 0 || tom.dash > 0 || G.over) return;     // durante o dash ninguém encosta
  G.hp -= n; tom.inv = 1.3; shake(8); sfx('hurt');
  if (G.hp <= 0) { G.hp = 0; G.over = true; }
}

/* ---------- ataques de Tom ---------- */

const shots = [];
const cd = { knife: 0, magic: 0 };

function attacks(dt, o = {}) {
  cd.knife -= dt; cd.magic -= dt;
  const sx = tom.x, sy = tom.y - 72 * (G.under ? 1 : 0.9);
  if (G.has.magic && (held('magic') || hit('magic')) && cd.magic <= 0) {
    cd.magic = 0.32; tom.arm = 0.22; sfx('magic');
    shots.push({ k: 'star', x: sx + tom.face * 34, y: sy, vx: tom.face * 560, vy: 0, rot: 0, life: 1.4, dmg: 1, r: 26 });
  }
  if (hit('knife') && G.knife && !shots.some(s => s.k === 'knife') && cd.knife <= 0) {
    cd.knife = 0.2; sfx('knife');
    shots.push({ k: 'knife', x: sx + tom.face * 20, y: sy + 6, vx: tom.face * 640, vy: 0, rot: 0, life: 3, dmg: 1, r: 26, out: 0, back: false });
  }
  if (hit('rock') && G.rocks > 0) {
    sfx('throw'); G.rocks--; shots.push({ k: 'rock', x: sx, y: sy, vx: tom.face * 420, vy: -300, rot: 0, life: 3, dmg: 2, r: 26, g: 1100 });
  }
}

function updateShots(dt, targets, gy) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.life -= dt; s.rot += (s.k === 'knife' ? 18 : s.k === 'star' ? 6 : 8) * dt * Math.sign(s.vx || 1);
    if (s.k === 'knife') {
      if (!s.back) { s.x += s.vx * dt; s.out += Math.abs(s.vx) * dt; if (s.out > 380) { s.back = true; s.ids = null; } }
      else {
        const dx = tom.x - s.x, dy = tom.y - 70 - s.y, d = Math.hypot(dx, dy) || 1;
        s.x += dx / d * 760 * dt; s.y += dy / d * 760 * dt;
        if (d < 30) { shots.splice(i, 1); continue; }
      }
    } else {
      if (s.g) s.vy += s.g * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.g && s.y > gy(s.x) - 10) { if (s.k === 'rock') { shots.splice(i, 1); continue; } s.y = gy(s.x) - 10; s.vy *= -0.3; s.vx *= 0.6; }
    }
    if (s.life <= 0 || s.x < cam - 80 || s.x > cam + W + 80) { shots.splice(i, 1); continue; }
    for (const t of targets()) {
      if (t.dead) continue;
      if (Math.hypot(t.x - s.x, t.y - s.y) < t.r + s.r) {
        if (s.k === 'knife') {
          s.ids = s.ids || new Set();
          const gid = typeof t.id === 'string' && t.id[0] === 'b' ? 'boss' : t.id;
          if (s.ids.has(gid)) continue; s.ids.add(gid); t.hit(s.dmg, s);
        } else { t.hit(s.dmg, s); shots.splice(i, 1); break; }
      }
    }
  }
}

function drawShots() {
  for (const s of shots) {
    const x = s.x - cam;
    if (s.k === 'star') spr('star', x, s.y, { h: 46, rot: s.rot, ay: 0.5 });
    else if (s.k === 'knife') spr('knife', x, s.y, { h: 64, rot: s.rot, ay: 0.5 });
    else if (s.k === 'rock') spr('rock', x, s.y, { h: 44, rot: s.rot, ay: 0.5 });
    else if (s.k === 'head') spr('head-photo', x, s.y, { h: 96, rot: s.rot, ay: 0.5 });
    else if (s.k === 'digit' || s.k === 'eq') {
      ctx.font = FONT(s.k === 'eq' ? 74 : 40); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.strokeText(s.text, x, s.y); ctx.fillStyle = '#fff'; ctx.fillText(s.text, x, s.y);
    }
  }
}

/* ---------- HUD ---------- */

function hud(boss) { ui(() => hudBody(boss)); }
function hudBody(boss) {
  for (let i = 0; i < 3; i++) spr(i < G.hp ? 'heart-0' : 'heart-1', 200 + i * 46, 56, { h: 38 });
  if (dlg.active) return;
  const items = [];
  if (G.has.magic) items.push({ id: 'magic', k: 'K', draw: (x, y) => spr('star', x, y, { h: 38, ay: 0.5 }), on: true });
  if (G.has.knife) items.push({ id: 'knife', k: 'J', draw: (x, y) => spr('knife-small', x, y, { h: 44, ay: 0.5, rot: 0.7 }), on: G.knife });
  if (G.has.rock) items.push({ id: 'rock', k: 'L', draw: (x, y) => { spr('rock', x, y, { h: 32, ay: 0.5 }); if (G.rocks) { ctx.font = FONT(18); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillText('×' + G.rocks, x + 30, y + 26); } }, on: G.rocks > 0 });
  if (G.has.head && G.head) items.push({ id: 'head', k: 'H', draw: (x, y) => spr('head-photo', x, y, { h: 46, ay: 0.5 }), on: true });
  const n = items.length;
  items.forEach((it, i) => {
    const x = W / 2 + (i - (n - 1) / 2) * 78, y = H - 10;
    const p = G.pop[it.id] !== undefined ? clamp((G.t - G.pop[it.id]) / 0.5, 0, 1) : 1;
    const sc = p < 1 ? ease(p) + Math.sin(p * Math.PI) * 0.3 : 1;
    ctx.save(); ctx.translate(x, y - 30); ctx.scale(sc, sc); ctx.translate(-x, -(y - 30));
    spr('slot', x, y, { h: 60, a: it.on ? 1 : 0.45 });
    ctx.globalAlpha = it.on ? 1 : 0.28; it.draw(x, y - 30); ctx.globalAlpha = 1;
    ctx.font = FONT(14); ctx.fillStyle = '#8a867c'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(it.k, x, y - 64);
    ctx.restore();
  });
  if (n) { ctx.font = FONT(15); ctx.textAlign = 'left'; ctx.fillStyle = tom.dashCd <= 0 ? '#e8e4da' : '#8a867c'; ctx.fillText('Q  dash', W / 2 + (n / 2) * 78 + 10, H - 28); }
}

function drawToasts(dt, y0 = 96) {
  G.toasts = G.toasts.filter(t => (t.t -= dt) > 0);
  ui(() => G.toasts.forEach((t, i) => {
    ctx.globalAlpha = Math.min(1, t.t * 2, (t.max - t.t) * 4);
    ctx.font = FONT(24); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(t.text, W / 2, y0 + i * 30); ctx.globalAlpha = 1;
  }));
}

function hint(text, x, y) {
  ctx.font = FONT(20); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const w = ctx.measureText(text).width + 22;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(x - w / 2, y - 24, w, 32);
  ctx.fillText(text, x, y);
}

/* =====================================================================
   DIÁLOGOS
   ===================================================================== */
/* =====================================================================
   CENAS
   ===================================================================== */

const scenes = {};

function nearTalker(list) {
  let best = null;
  for (const t of list) if (Math.abs(tom.x - t.x) < (t.range || 105)) best = t;
  return best;
}
function drawTalkers(list, gAt) {
  for (const t of list) {
    const say = speaking(t.id), bob = say && typing() ? Math.sin(G.t * 22) * 3 : 0;
    const near = !dlg.active && Math.abs(tom.x - t.x) < (t.range || 105);
    const hop = near ? Math.abs(Math.sin(G.t * 5)) * 4 : 0;       // o objeto dá pulinhos quando você chega perto
    const gy = gAt(t.x) + (t.dy ?? 6) - bob - hop;
    const wx = G.wob[t.id] > G.t ? Math.sin(G.t * 60) * 5 : 0;
    if (!t.noDraw) spr(t.n, t.x - cam + wx, gy, { h: t.h, flip: t.flip });
    if (say && !t.noDraw) mouth(t.x - cam, gy - t.h * (t.mouthY ?? 0.45), clamp(t.h * 0.24, 16, 40));
  }
}

/* ---------- título ---------- */
scenes.title = {
  enter() { G.under = false; tom.x = 480; tom.y = GY; tom.hidden = false; tom.face = 1; tom.alpha = 1; tom.trail = []; cam = 0; this.t = 0; },
  update(dt) { this.t += dt; if (hit('talk') || hit('jump') || pointer) { pointer = null; if (!fade.dir) sfx('start'); goScene(scenes.surface); } },
  draw() {
    clouds(this.t, 3, 0.25);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = FONT(78); ctx.fillText('SAGA DA CALCULADORA', W / 2, 215);
    chalkLine(cam, cam + W, () => GY + 2);
    tom.anim = this.t * 6; tom.vx = 60; tom.onGround = true; tom.face = 1;
    drawTom(W / 2, GY);
    ctx.font = FONT(22); ctx.fillStyle = '#8a867c'; ctx.textBaseline = 'alphabetic';
    if (Math.floor(this.t * 1.6) % 2 === 0) ctx.fillText('aperte pra começar. ou não. a conta é sua.', W / 2, 500);
  },
};

/* ---------- superfície: do portal até a caverna ---------- */
const SURF = { len: 6800, portalX: 260, manX: 5900, archX: 6330, pitX: 6490 };
const surfTalkers = [
  { id: 'portal', x: SURF.portalX, h: 290, range: 130, tree: D.portal, name: 'O Portal', noDraw: true },
  { id: 'sign', n: 'sign', x: 1250, h: 190, tree: D.sign, name: 'Placa' },
  { id: 'tree1', n: 'tree-big', x: 1900, h: 250, tree: D.tree1, name: 'Árvore Grande' },
  { id: 'flowers', n: 'flower-2', x: 2650, h: 110, tree: D.flowers, name: 'Flores' },
  { id: 'tree2', n: 'tree-a', x: 3400, h: 200, tree: D.tree2, name: 'Árvore Velha' },
  { id: 'rock', n: 'rock', x: 4350, h: 66, tree: D.rock, name: 'Pedra', gives: true },
  { id: 'flowers2', n: 'flower-3', x: 5100, h: 120, tree: D.flowers2, name: 'Flores' },
  { id: 'man', x: SURF.manX, h: 160, range: 190, tree: D.man, name: 'Homem Sentado', noDraw: true },
];

scenes.surface = {
  enter() {
    G.under = false; G.hp = 3; cam = 0; shots.length = 0; fxs.length = 0;
    Object.assign(tom, { x: SURF.portalX, y: GY, vx: 0, vy: 0, face: 1, onGround: true, hidden: false, sc: 1, rot: 0, inv: 0, alpha: 0, dash: 0, trail: [] });
    for (const t of surfTalkers) t.got = false;
    this.t = 0; this.state = 'emerge'; this.manDone = false; this.jumpT = 0; this.manPose = 0; this.autoTalked = false; this.cur = null; this.near = null;
    this.decor = []; let x = 520, i = 0;
    const kinds = [['tree-big', 230], ['flower-1', 86], ['tree-a', 170], ['rock', 40], ['tree-small', 190], ['flower-4', 96], ['tree-b', 130], ['rock', 54], ['flower-3', 100]];
    while (x < SURF.manX - 420) {
      const [n, h] = kinds[i % kinds.length];
      if (!surfTalkers.some(t => Math.abs(t.x - x) < 240)) this.decor.push({ n, h, x });
      x += 180 + noiseAt(i) * 230; i++;
    }
  },
  onEv(ev) {
    if (ev === 'twitch') { shake(6); this.manPose = 1; G.wob.man = G.t + 0.7; }
    if (ev === 'manDone') { this.manDone = true; toast('entre na caverna'); }
    if (ev === 'rock' && this.cur && !this.cur.got) { this.cur.got = true; G.rocks = Math.min(5, G.rocks + 1); unlock('rock'); toast('pegou pedras  ·  L arremessa'); sfx('pickup'); }
  },
  update(dt) {
    this.t += dt; G.t += dt;
    if (this.state === 'emerge') {
      tom.alpha = clamp(this.t / 1.1, 0, 1); tom.x = SURF.portalX + 70 * ease(clamp((this.t - 1) / 1, 0, 1));
      if (this.t >= 2) { tom.alpha = 1; this.state = 'walk'; toast('o portal fechou. só abre pra um lado.', 3.2); }
    } else if (this.state === 'walk') {
      const talking = dlg.active;
      moveTom(dt, { canMove: !talking, minX: 60, maxX: this.manDone ? SURF.len - 200 : SURF.manX + 90, groundAt: () => GY });
      this.near = talking ? null : nearTalker(surfTalkers);
      if (!talking && this.near && hit('talk')) { this.cur = this.near; talk(this.near.tree, this.near.name, this.near.gives && this.near.got ? 'e' : 'a', null, this.near.id); }
      if (!talking && !this.autoTalked && tom.x > SURF.manX - 300) { this.autoTalked = true; this.cur = surfTalkers.find(t => t.id === 'man'); tom.vx = 0; talk(D.man, 'Homem Sentado', 'a', null, 'man'); }
      if (this.manDone && !dlg.active && Math.abs(tom.x - SURF.pitX) < 60) {
        this.nearPit = true;
        if (hit('down')) { this.state = 'jump'; this.jumpT = 0; tom.vx = 0; sfx('whoosh'); }
      } else this.nearPit = false;
    } else if (this.state === 'jump') {
      this.jumpT += dt;
      tom.x += (SURF.pitX - tom.x) * Math.min(1, dt * 6);
      tom.vy += GRAV * dt * 0.7; if (this.jumpT < 0.05) tom.vy = -520; tom.y += tom.vy * dt; tom.onGround = false; tom.rot += dt * 5;
      if (this.jumpT > 1.0 && !fade.dir) goScene(scenes.fall);
    }
    updateDialog(dt); updateFx(dt);
    const target = clamp(tom.x - W * 0.42, 0, SURF.len - W);
    cam += (target - cam) * Math.min(1, dt * 4);
  },
  draw() {
    clouds(this.t, 4, 0.35); mountains(0.25, 0.4); rain(0.016, 0.24);
    spr('portal-ring', W * 0.8 - cam * 0.03, 150, { h: 120, ay: 0.5, a: 0.4 });     // o planeta, lá no céu
    for (const d of this.decor) if (d.x - cam > -300 && d.x - cam < W + 300) spr(d.n, d.x - cam, GY + 6, { h: d.h, a: 0.9 });
    chalkLine(cam, cam + W, () => GY + 2);
    drawTalkers(surfTalkers, () => GY);
    spr('pillar', SURF.portalX - cam, GY + 16, { h: 300, a: 0.9 });                 // o portal: o cilindro de onde Tom sai
    if (speaking('portal')) mouth(SURF.portalX - cam, GY - 150, 38);
    spr('cave-arch', SURF.archX - cam, GY + 4, { h: 290 });
    spr('pit', SURF.pitX - cam, GY + 8, { w: 120, ay: 0.5 });
    spr('bench', SURF.manX - cam, GY + 12, { w: 270 });
    const wob = this.manPose ? Math.sin(G.t * 40) * 2 : 0;
    spr(this.state === 'jump' || this.manPose ? 'man-2' : 'man-1', SURF.manX - cam - 30 + wob, GY + 6, { h: 140 });
    if (speaking('man')) mouth(SURF.manX - cam - 43 + wob, GY - 82, 24);
    drawTom();
    if (this.state === 'walk' && !this.manDone && tom.x < 700 && this.t > 3) spr('arrow-right', W - 70, GY - 90, { w: 60 + Math.sin(this.t * 6) * 6, ay: 0.5, a: 0.8 });
    if (this.near && !dlg.active && this.state === 'walk') hint('E', this.near.x - cam, GY - this.near.h - 24);
    if (this.nearPit && this.state === 'walk') hint('↓  pular', SURF.pitX - cam, GY - 120);
    if (this.state !== 'emerge') hud(false);
    drawFx();
    if (this.state !== 'emerge' && this.t < 12) { ctx.font = FONT(17); ctx.fillStyle = '#8a867c'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(controlsLine(), W / 2, 64); }
    drawToasts(1 / 60);
    drawDialog();
  },
};

/* ---------- a queda ---------- */
scenes.fall = {
  enter() {
    this.t = 0; this.debris = []; this.off = 0; this.flash = 0; this.thought = 0;
    tom.x = 480; G.under = false; tom.hidden = false; tom.rot = 0; tom.sc = 1; tom.vx = 0; tom.y = 300; tom.alpha = 1; tom.face = 1; tom.trail = []; cam = 0;
  },
  update(dt) {
    this.t += dt; this.off += 540 * dt;
    const d = dlg.active ? 0 : (held('right') ? 1 : 0) - (held('left') ? 1 : 0);
    tom.x = clamp(tom.x + d * 260 * dt, 300, 660); tom.rot = Math.sin(this.t * 1.7) * 0.35 + d * 0.15;
    if (Math.random() < dt * 2.4) this.debris.push({ n: ['rock', 'shaft-plant', 'bat-hit', 'star', 'tuft-1', 'rock'][Math.floor(Math.random() * 6)], x: rand(250, 710), y: H + 80, r: rand(0, 6), v: rand(0.8, 1.35), h: rand(40, 80) });
    for (const o of this.debris) { o.y -= 540 * o.v * dt; o.r += dt; }
    this.debris = this.debris.filter(o => o.y > -120);
    const th = fallThoughts[this.thought];
    if (th && this.t >= th.t && !dlg.active) { this.thought++; talk(th.tree, th.who, 'a', null, 'tom'); }
    updateDialog(dt);
    if (this.t > 24 && !dlg.active) this.flash = clamp((this.t - 24) / 0.9, 0, 1);
    if (this.t > 25 && !dlg.active && !fade.dir) { G.under = true; goScene(scenes.cave); }
  },
  draw() {
    const o = this.off;
    for (let k = -1; k < 3; k++) {
      const y = ((k * 384 - (o % 384)) * (540 / 384));
      spr('shaft-l', 180, y + 540, { h: 540, ay: 1, a: 0.8 });
      spr('shaft-r', 780, y + 540, { h: 540, ay: 1, a: 0.8 });
    }
    for (const d of this.debris) spr(d.n, d.x, d.y, { h: d.h, rot: d.r, ay: 0.5, a: 0.8 });
    drawTom(tom.x, tom.y + Math.sin(this.t * 4) * 6);
    ctx.font = FONT(20); ctx.fillStyle = '#8a867c'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    if (!dlg.active) ctx.fillText(`queda: ${Math.floor(this.t * 38)} m`, W / 2, H - 22);
    drawDialog();
    if (this.flash) { ctx.fillStyle = `rgba(255,255,255,${this.flash})`; ctx.fillRect(0, 0, W, H); }
  },
};

/* ---------- a caverna ---------- */
const CAVE = { len: 10900, exitX: 10500 };
const caveTalkers = [
  { id: 'flor1', n: 'flower-1', x: 700, h: 100, tree: D.caveFlower, name: 'Flor' },
  { id: 'pedra1', n: 'rock', x: 1200, h: 70, tree: D.rock, name: 'Pedra', gives: true },
  { id: 'pilar1', n: 'pillar', x: 2850, h: 330, range: 140, tree: D.pillar, name: 'Pilar' },
  { id: 'hat1', n: 'hatman', mouthY: 0.74, x: 3250, h: 178, tree: D.hat1, name: 'Homem do Chapéu' },
  { id: 'banco1', n: 'bench', x: 4000, h: 90, dy: 8, tree: D.bench, name: 'Banco' },
  { id: 'guarda', n: 'umbrella', x: 4500, h: 120, tree: D.umbrella, name: 'Guarda-chuva', dy: 4 },
  { id: 'flor2', n: 'flower-4', x: 6000, h: 110, tree: D.caveFlower, name: 'Flor' },
  { id: 'hat2', n: 'hatman', mouthY: 0.74, x: 6500, h: 178, tree: D.hat2, name: 'Homem do Chapéu' },
  { id: 'pedra2', n: 'rock', x: 7050, h: 76, tree: D.rock, name: 'Pedra', gives: true },
  { id: 'banco2', n: 'bench', x: 7450, h: 90, dy: 8, tree: D.bench, name: 'Banco' },
  { id: 'pilar2', n: 'pillar', x: 9350, h: 330, range: 140, tree: D.pillar, name: 'Pilar' },
  { id: 'flor3', n: 'flower-2', x: 9850, h: 110, tree: D.caveFlower, name: 'Flor' },
];
const pickupsDef = [
  { id: 'knife', n: 'knife', x: 520, h: 62, rot: -1.35, msg: 'achou uma faca  ·  J joga e ela volta' },
  { id: 'rock', n: 'rock', x: 1000, h: 38, rot: 0, msg: 'pedra  ·  L arremessa' },
  { id: 'rock', n: 'rock', x: 1080, h: 38, rot: 0.4, msg: 'pedra  ·  L arremessa' },
  { id: 'head', n: 'head-photo', x: 3560, h: 74, rot: 0.25, msg: 'achou a cabeça do guadalupe' },
  { id: 'rock', n: 'rock', x: 5300, h: 38, rot: 0.2, msg: 'pedra  ·  L arremessa' },
  { id: 'rock', n: 'rock', x: 8700, h: 38, rot: -0.3, msg: 'pedra  ·  L arremessa' },
];
const wavesDef = [
  { trigger: 1750, l: 1300, r: 2400, n: 3 },
  { trigger: 4950, l: 4600, r: 5650, n: 5 },
  { trigger: 8000, l: 7700, r: 8700, n: 8 },
];
const caveGround = () => GY;

scenes.cave = {
  enter() {
    G.under = true; G.hp = 3; cam = 0; shots.length = 0; fxs.length = 0; this.t = 0;
    Object.assign(tom, { x: 220, y: 0, vy: 0, vx: 0, face: 1, onGround: false, hidden: false, sc: 1, rot: 0, inv: 1, alpha: 1, dash: 0, trail: [] });
    this.bats = []; this.cp = 220; this.lock = null; this.cur = null; this.near = null;
    if (!G.has.magic) { unlock('magic'); toast('sua mão acordou. aperte K.', 3.4); }
    this.waves = wavesDef.map(w => ({ ...w, started: false, done: false, spawned: 0, t: 0 }));
    this.picks = pickupsDef.map(p => ({ ...p, got: (p.id === 'knife' && G.knife) || (p.id === 'head' && G.head) }));
    for (const t of caveTalkers) t.got = false;
  },
  onEv(ev) {
    if (ev === 'rest') { sfx('heal'); G.hp = 3; this.cp = tom.x; toast('progresso salvo'); }
    if (ev === 'getHead' && !G.head) { sfx('pickup'); G.head = true; unlock('head'); const h = this.picks.find(p => p.id === 'head'); if (h) h.got = true; toast('aperte H pra pedir dica', 3.2); }
    if (ev === 'rock' && this.cur && !this.cur.got) { this.cur.got = true; G.rocks = Math.min(5, G.rocks + 1); unlock('rock'); toast('pegou pedras  ·  L arremessa'); sfx('pickup'); }
  },
  targets() {
    return this.bats.filter(b => !b.dead).map(b => ({
      id: b, x: b.x, y: b.y, r: 42, dead: b.dead,
      hit: d => { b.hp -= d; if (b.hp <= 0) { b.dead = true; sfx('batDie'); b.vy = -160; b.vx = tom.face * 120; burst(b.x, b.y, 1.1); shake(3); } },
    }));
  },
  update(dt) {
    this.t += dt; G.t += dt;
    if (G.over) { if (hit('talk')) this.respawn(); return; }
    const talking = dlg.active;
    moveTom(dt, { canMove: !talking, minX: this.lock ? this.lock.l + 50 : 60, maxX: this.lock ? this.lock.r - 50 : CAVE.len - 60, groundAt: caveGround });
    if (!talking && !headKey('c')) attacks(dt);
    updateShots(dt, () => this.targets(), caveGround);
    updateFx(dt);
    this.near = talking ? null : nearTalker(caveTalkers);
    if (this.near && hit('talk')) { this.cur = this.near; talk(this.near.tree, this.near.name, this.near.gives && this.near.got ? 'e' : 'a', null, this.near.id); }
    updateDialog(dt);
    for (const p of this.picks) if (!p.got && !p.met && Math.abs(tom.x - p.x) < 55 && tom.y > GY - 70) {
      if (p.id === 'head') { if (!talking && !dlg.active) { p.met = true; toast(p.msg, 2.4); talk(D.headMeet, 'Cabeça do Guadalupe', 'a', null, 'head'); } continue; }
      p.got = true; toast(p.msg, 3.2); sfx('pickup');
      if (p.id === 'knife') { G.knife = true; unlock('knife'); } else if (p.id === 'rock') { G.rocks = Math.min(5, G.rocks + 1); unlock('rock'); } else if (p.id === 'head') { G.head = true; unlock('head'); }
    }
    for (const w of this.waves) {
      if (!w.started && !w.done && tom.x > w.trigger) { w.started = true; this.lock = { l: w.l, r: w.r }; toast(['morcegos!', 'mais morcegos!', 'MUITOS MORCEGOS.'][this.waves.indexOf(w)] || 'morcegos!'); }
      if (w.started && !w.done) {
        w.t += dt;
        if (w.spawned < w.n && w.t > 0.6 + w.spawned * 0.85) { w.spawned++; this.bats.push({ x: cam + (Math.random() < 0.5 ? -60 : W + 60), y: rand(70, 230), vx: 0, vy: 0, hp: 1, ph: rand(0, 6), dead: false, life: 0 }); }
        if (w.spawned >= w.n && this.bats.every(b => b.dead)) { w.done = true; this.lock = null; this.cp = w.r - 40; toast('a caverna ficou quieta.', 2.4); }
      }
    }
    for (const b of this.bats) {
      b.life += dt;
      if (b.dead) { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; continue; }
      const dx = tom.x - b.x, dy = tom.y - 80 - b.y, d = Math.hypot(dx, dy) || 1, sp = 150 + Math.sin(b.life * 3 + b.ph) * 40;
      b.vx += (dx / d * sp - b.vx) * dt * 2.2; b.vy += (dy / d * sp + Math.sin(b.life * 7 + b.ph) * 90 - b.vy) * dt * 2.2;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (d < 52) hurtTom();
    }
    this.bats = this.bats.filter(b => !(b.dead && b.y > GY + 100));
    if (tom.x > CAVE.exitX && !fade.dir) { tom.vx = 0; goScene(scenes.void); }
    const view = this.lock ? (this.lock.l + this.lock.r) / 2 - W / 2 : tom.x - W * 0.42;
    cam += (clamp(view, 0, CAVE.len - W) - cam) * Math.min(1, dt * 4);
  },
  respawn() {
    G.over = false; G.hp = 3; tom.x = this.cp; tom.y = 0; tom.inv = 1.5; shots.length = 0; this.bats = []; this.lock = null; dlg.active = false;
    for (const w of this.waves) if (w.started && !w.done) { w.started = false; w.spawned = 0; w.t = 0; }
  },
  draw() {
    chalkLine(cam, cam + W, x => 62 + Math.sin(x / 90) * 18 + noise(Math.floor(x / 48)) * 30, { w: 3, a: 0.5 });
    for (const px of [900, 2300, 3700, 5800, 7300, 8500, 9900]) spr('pillar', px - cam, GY + 16, { h: 420, a: 0.3 });
    chalkLine(cam, cam + W, caveGround);
    const rocks = [300, 780, 1500, 2050, 2600, 3100, 3800, 4250, 4800, 5450, 6250, 6800, 7250, 7900, 8350, 9100, 9600, 10200];
    rocks.forEach((x, i) => spr('rock', x - cam, GY + 6, { h: 28 + (i % 4) * 9, a: 0.8, flip: i % 2 }));
    drawTalkers(caveTalkers, caveGround);
    for (const p of this.picks) if (!p.got) {
      const bob = Math.sin(this.t * 3 + p.x) * 3;
      spr(p.n, p.x - cam, GY - 6 + bob, { h: p.h, rot: p.rot, ay: 0.5 });
      ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.2 * Math.sin(this.t * 4)})`; ctx.fillRect(p.x - cam - 2, GY - 100 + bob, 4, 4);
    }
    for (const b of this.bats) {
      const flap = 1 + Math.sin(b.life * 18) * 0.08;
      if (b.dead) spr('bat-hit', b.x - cam, b.y, { h: 70, ay: 0.5, rot: b.life * 6 });
      else spr('bat', b.x - cam, b.y, { h: 92 * flap, ay: 0.5, flip: b.vx > 0 });
    }
    drawTom(); drawCompanion(); drawShots(); drawFx();
    if (this.near && !dlg.active) hint('E', this.near.x - cam, GY - this.near.h - 24);
    hud(false); drawToasts(1 / 60);
    drawDialog();
    if (G.over) overGame();
  },
};

function overGame() { ui(overBody); }
function overBody() {
  ctx.fillStyle = 'rgba(0,0,0,0.78)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = FONT(64); ctx.fillText('Tom caiu.', W / 2, H / 2 - 20);
  ctx.font = FONT(22); ctx.fillStyle = '#8a867c'; ctx.fillText('Enter ou toque para tentar de novo', W / 2, H / 2 + 38);
}

/* ---------- o gigante ---------- */

// medidas do desenho do gigante (corpo e cabeça separados): unidades originais, origem do corpo
const GI = { w: 363, h: 363, bodyY: 161, headX: 28, headCx: 148, headCy: 101 };

function drawGiant(cx, bottom, h, o = {}) {
  const k = h / GI.h, left = cx - GI.w * k / 2, top = bottom - h;
  const sx = o.shake ? Math.sin(G.t * 60) * o.shake : 0, al = o.alpha ?? 1;
  ctx.save(); ctx.translate(sx, 0);
  spr('giant-body', left, top + GI.bodyY * k, { s: k, ax: 0, ay: 0, a: al });
  const hc = { x: left + GI.headCx * k, y: top + GI.headCy * k };
  if (o.face === 'drawn') {
    spr('giant-head', left + GI.headX * k, top, { s: k, ax: 0, ay: 0, a: al });
    if (speaking('giant')) mouth(left + (GI.headX + 132) * k, top + 162 * k, 62 * k);
  }
  if (o.face === 'photo') {
    const fh = 232 * k * (o.pop ?? 1);
    spr('giant-photo', hc.x, hc.y, { h: fh, ay: 0.5, a: al });
    if (speaking('giant') && (o.pop ?? 1) > 0.9) mouth(hc.x, hc.y + fh * 0.2, fh * 0.27);   // a boca da foto vira um buraco que fala
  }
  ctx.restore();
  return hc;
}

/* lugar sem fim: só o chão, Tom e o gigante, que cresce a cada passo */
scenes.void = {
  headRoot: 'v',
  enter() {
    G.under = true; cam = 0; shots.length = 0; fxs.length = 0; this.t = 0; this.dist = 0; this.started = false;
    this.face = 'drawn'; this.pop = 0; this.said = 0; this.flyHead = null; this.grab = null; this.shk = 0; this.hc = null;
    Object.assign(tom, { x: 300, y: GY, vx: 0, vy: 0, face: 1, onGround: true, hidden: false, sc: 1, rot: 0, inv: 0, alpha: 1, dash: 0, trail: [] });
  },
  onEv(ev) {
    if (ev === 'face') {
      if (this.face !== 'drawn') return;                         // o rosto só cai uma vez
      sfx('face');
      const hc = this.hc || { x: 680, y: 190 };
      this.flyHead = { x: hc.x + cam, y: hc.y, vx: -260, vy: -520, rot: 0, vr: -7 }; this.face = 'none'; shake(14);
      dlg.who = 'Gilgomte';                                   // ao revelar o rosto, ele ganha nome
      setTimeout(() => { this.face = 'photo'; this.pop = 0; }, 900);
    }
    if (ev === 'shake') { this.shk = 3; shake(6); sfx('shake'); }
    if (ev === 'shakeBig') { this.shk = 6; shake(16); sfx('slam'); }
    if (ev === 'grab') { this.grab = { t: 0 }; sfx('grab'); }
  },
  update(dt) {
    this.t += dt; G.t += dt; this.shk = Math.max(0, this.shk - dt * 2);
    const walking = !this.started && !this.grab && !dlg.active;
    const px = tom.x;
    headKey('v');
    moveTom(dt, { canMove: walking, minX: cam + 40, maxX: 1e9, groundAt: () => GY });
    if (walking) this.dist += Math.max(0, tom.x - px);
    for (const [d, t] of [[700, 'o chão continua.'], [1400, 'tem alguém crescendo lá na frente.'], [2100, 'ele não para de crescer.']])
      if (this.dist > d && this.said < d) { this.said = d; toast(t, 2.6); }
    if (!this.started && this.dist > 2700 && !dlg.active) { this.started = true; tom.vx = 0; talk(D.giant, 'O Gigante', 'a', null, 'giant'); }
    updateDialog(dt); updateFx(dt);
    cam += (tom.x - W * 0.3 - cam) * Math.min(1, dt * 5);
    if (this.flyHead) {
      const f = this.flyHead; f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
      if (f.y > GY - 20) { f.y = GY - 20; f.vy *= -0.35; f.vx *= 0.6; f.vr *= 0.5; }
    }
    if (this.face === 'photo') this.pop = Math.min(1, this.pop + dt * 3);
    if (this.grab) {                                           // a mão aberta sobe do chão, de cabeça pra baixo, e puxa Tom pra baixo
      const g = this.grab; g.t += dt;
      if (g.t < 0.9) { g.top0 = tom.y - 150; g.ty = (H + 40) + (g.top0 - (H + 40)) * ease(g.t / 0.9); }
      else { g.ty = g.top0 + 760 * ease(clamp((g.t - 1.0) / 0.9, 0, 1)); tom.y = g.ty + 150; tom.rot = Math.sin(g.t * 14) * 0.3; }
      if (g.t > 2.1 && !fade.dir) { shake(10); goScene(scenes.boss); }
    }
  },
  draw() {
    chalkLine(cam, cam + W, () => GY + 2);
    const p = clamp((this.dist - 400) / 2300, 0, 1);
    if (this.dist > 150) {
      const gh = 60 + 480 * ease(p), bottom = GY + (H + 30 - GY) * ease(p);
      this.hc = drawGiant(W - 200, bottom, gh, { face: this.face, pop: this.pop, shake: this.shk, alpha: clamp((this.dist - 150) / 500, 0, 1) });
    }
    if (this.flyHead) spr('giant-head', this.flyHead.x - cam, this.flyHead.y, { h: 150, ay: 0.5, rot: this.flyHead.rot });
    drawTom(); drawCompanion(); drawFx();
    if (this.grab && this.grab.ty !== undefined) spr('giant-hand', tom.x - cam, this.grab.ty, { h: 280, rot: Math.PI, ay: 1 });
    if (!this.started && this.dist < 600 && this.t > 1.5) spr('arrow-right', W - 70, GY - 90, { w: 60 + Math.sin(this.t * 6) * 6, ay: 0.5, a: 0.8 });
    hud(false); drawToasts(1 / 60); drawDialog();
  },
};

/* ---------- a luta ---------- */
const ARENA = { gy: 442, plats: [{ x0: 110, x1: 260, y: 350 }, { x0: 300, x1: 450, y: 272 }, { x0: 480, x1: 610, y: 350 }] };
const BOSS = { x: 730, hpMax: 34, p2: 20, p3: 8 };
const CALC_ROWS = [[190, ['2', '5', '9', '7']], [272, ['+', '−', '×', '÷']], [352, ['3', '4', '8', '=']]];
const CALC_X = [150, 270, 390, 510];
const nums = [];
const popText = (x, y, text, s = 1) => nums.push({ x, y, text, t: 0, s });
const compute = (a, op, b) => op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : Math.round(a / b);
const pickOne = a => a[Math.floor(Math.random() * a.length)];

scenes.boss = {
  headRoot: 'x',
  enter() {
    G.under = true; G.hp = 3; cam = 0; shots.length = 0; fxs.length = 0; nums.length = 0; this.t = 0; G.over = false;
    Object.assign(tom, { x: 150, y: ARENA.gy, vx: 0, vy: 0, face: 1, onGround: true, hidden: false, sc: 1, rot: 0, inv: 1, alpha: 1, dash: 0, trail: [] });
    if (G.rocks < 2) { G.rocks = 2; unlock('rock'); }
    this.hp = BOSS.hpMax; this.flash = 0; this.white = 0; this.atk = null; this.next = 2; this.orbs = []; this.rocks = []; this.pick = []; this.punches = [];
    this.phase = 1; this.state = 'fight'; this.endT = 0; this.talked = false; this.calc = false; this.btns = []; this.m1 = false; this.m2 = false;
    this.barkT = 7; this.near7 = 0; toast(BARKS.start, 2.6); this.hitstop = 0; this.grabbed = 0; this.pullT = 0; this.pullX = 0; this.lastStand = null; this.expr = { a: null, op: null, b: null, last: '' };
  },
  onEv(ev) {
    if (ev === 'umbrellaUp') toast('o guarda-chuva subiu.', 3);
    if (ev === 'throwHead' && G.head) {
      sfx('throw'); G.head = false; shots.push({ k: 'head', x: tom.x, y: tom.y - 72, vx: tom.face * 520, vy: -260, rot: 0, life: 3, dmg: 8, r: 46, g: 900 }); shake(5);
      toast('a cabeça foi arremessada!', 2);
    }
  },
  plats() { return this.calc ? this.btns.filter(b => b.broken <= 0) : ARENA.plats; },
  targets() {
    const alive = this.state === 'fight';
    const arr = [
      { id: 'b1', x: BOSS.x - 40, y: 220, r: 150, dead: !alive, hit: (d, s) => this.damage(d, s) },
      { id: 'b2', x: BOSS.x - 30, y: 400, r: 140, dead: !alive, hit: (d, s) => this.damage(d, s) },
    ];
    for (const o of this.orbs) arr.push({ id: o, x: o.x, y: o.y, r: 34, hit: () => { o.dead = true; burst(o.x, o.y, 1.1); } });
    return arr;
  },
  damage(d, s) {
    sfx('bossHit');
    if (s && s.k === 'head') { const l = this.hp <= BOSS.p2 ? BARKS.head2 : BARKS.head1; toast(l[0], 2.4); toast(l[1], 2.8); }
    if (s && s.k === 'eq') bark(BARKS.eq);
    this.hp -= d; this.flash = 0.18; shake(d > 3 ? 12 : 3); this.hitstop = d >= 3 ? 0.1 : 0.05;
    popText(s ? s.x : BOSS.x - 90, s ? s.y - 30 : 200, '-' + d, d > 3 ? 1.6 : 1);
    if (s) burst(s.x, s.y, d > 3 ? 2.2 : 1, d > 3 ? 'tuft-2' : 'tuft-1');
    if (this.hp <= 0 && this.state === 'fight') { this.hp = 0; this.state = 'down'; this.endT = 0; this.atk = null; this.orbs = []; this.rocks = []; this.punches = []; shake(18); }
  },

  /* a calculadora: pisar num botão aperta ele */
  makeBtns() {
    this.btns = [];
    CALC_ROWS.forEach(([y, labels]) => labels.forEach((label, i) => this.btns.push({ label, cx: CALC_X[i], x0: CALC_X[i] - 50, x1: CALC_X[i] + 50, y, broken: 0, warn: 0, press: 0 })));
  },
  press(b) {
    const e = this.expr, L = b.label; b.press = 0.25;
    if (L === '7') bark(BARKS.step7);
    if (/\d/.test(L)) {
      if (e.op === null) { e.a = +L; e.b = null; } else e.b = +L;
      e.last = '';
      sfx('digit', L); shots.push({ k: 'digit', text: L, x: tom.x + 30, y: tom.y - 100, vx: 560, vy: 0, rot: 0, life: 2, dmg: 1, r: 28 });
    } else if (L === '=') {
      if (e.a !== null && e.op && e.b !== null) {
        const r = compute(e.a, e.op, e.b), dmg = clamp(Math.round(Math.abs(r) / 2), 2, 8);
        e.last = `${e.a} ${e.op} ${e.b} = ${r}`;
        shots.push({ k: 'eq', text: String(r), x: tom.x + 40, y: tom.y - 100, vx: 740, vy: 0, rot: 0, life: 2, dmg, r: 58 });
        popText(tom.x, tom.y - 150, '= ' + r, 1.5); shake(6); sfx('eq');
      } else { e.last = 'ERRO'; sfx('error'); popText(tom.x, tom.y - 140, 'ERRO', 1); }
      e.a = null; e.op = null; e.b = null;
    } else if (e.a !== null) { e.op = L; }
    else popText(tom.x, tom.y - 140, 'número primeiro', 0.9);
  },
  exprText() {
    const e = this.expr;
    if (e.a === null && !e.op && e.last) return e.last;
    return `${e.a ?? ''} ${e.op ?? ''} ${e.b ?? ''}`.trim() || '0';
  },

  /* conversa no meio da luta: pausa tudo */
  midTalk(tree, cb) {
    this.atk = null; this.orbs = []; this.rocks = []; this.punches = [];
    talk(tree, 'Gilgomte', 'a', () => { this.next = 1; if (cb) cb(); }, 'giant');
  },
  startPull() { sfx('grab'); this.state = 'pull'; this.pullT = 0; this.pullX = clamp(tom.x, 110, 690); tom.vx = 0; tom.rot = 0; this.atk = null; },
  enterCalc() {
    this.calc = true; this.makeBtns(); this.state = 'fight'; this.atk = null; this.next = 1.3; this.white = 1; shots.length = 0;
    Object.assign(tom, { x: 140, y: ARENA.gy, vx: 0, vy: 0, rot: 0, inv: 1.4, onGround: true });
    toast(BARKS.calc, 4.2);
  },

  startAtk() {
    this.phase = this.calc ? 3 : this.hp <= BOSS.p2 ? 2 : 1;
    const opts = this.phase === 3 ? ['slam2', 'orb', 'punch2', 'wreck', 'rocks', 'pull', 'wreck']
      : this.phase === 2 ? ['slam2', 'orb', 'punch', 'pull', 'rocks', 'slam'] : ['slam', 'orb', 'punch', 'rocks', 'slam'];
    const k = pickOne(opts), ph = this.phase;
    if (k === 'slam' || k === 'slam2') this.atk = { k: 'slam', t: 0, xs: k === 'slam2' ? [clamp(tom.x, 100, 560), clamp(tom.x + rand(-240, 240), 100, 900)] : [clamp(tom.x, 100, 900)] };
    else if (k === 'orb') this.atk = { k: 'orb', t: 0, fired: 0, n: ph === 3 ? 4 : ph === 2 ? 3 : 1 };
    else if (k === 'punch' || k === 'punch2') {
      const low = ARENA.gy - 60, high = ARENA.gy - 175;
      this.atk = { k: 'punch', t: 0, ys: k === 'punch2' ? pickOne([[low, high], [high, low]]) : [pickOne([low, high])], fired: [] };
    } else if (k === 'rocks') this.atk = { k: 'rocks', t: 0, dropped: 0, n: ph === 3 ? 8 : 5 };
    else if (k === 'pull') this.atk = { k: 'pull', t: 0, x: clamp(tom.x, 100, 700) };
    else this.atk = { k: 'wreck', t: 0 };
  },
  gap() { return [1.7, 1.1, 0.75][this.phase - 1]; },

  update(dt) {
    this.t += dt; G.t += dt; this.flash = Math.max(0, this.flash - dt); this.white = Math.max(0, this.white - dt * 1.4);
    if (G.over) { if (hit('talk')) this.enter(); return; }
    if (this.hitstop > 0) { this.hitstop -= dt; dt *= 0.12; }
    updateFx(dt);
    for (const n of nums) n.t += dt;
    for (let i = nums.length - 1; i >= 0; i--) if (nums[i].t > 1.1) nums.splice(i, 1);
    if (dlg.active) { updateDialog(dt); return; }              // a luta pausa enquanto alguém fala

    if (this.state === 'fight') {
      if (headKey('x')) return;
      if (this.grabbed > 0) { this.grabbed -= dt; tom.x = Math.min(tom.x + 540 * dt, 660); moveTom(dt, { canMove: false, minX: 90, maxX: 700, groundAt: () => ARENA.gy, plats: this.plats() }); }
      else moveTom(dt, { minX: 90, maxX: 700, groundAt: () => ARENA.gy, plats: this.plats() });
      if (this.calc) {
        const st = tom.standing && tom.standing.label ? tom.standing : null;
        if (st && st !== this.lastStand) this.press(st);
        this.lastStand = st;
        for (const b of this.btns) { b.broken = Math.max(0, b.broken - dt); b.press = Math.max(0, b.press - dt); b.warn = Math.max(0, b.warn - dt); }
      }
      attacks(dt);
      this.barkT -= dt;
      if (this.barkT <= 0 && !this.calc) { this.barkT = rand(8, 12); bark(pickOne(this.hp <= BOSS.p2 ? BARKS.p2 : BARKS.p1)); }
      if (this.calc) {
        const b7 = this.btns.find(b => b.label === '7' && b.broken <= 0);
        this.near7 -= dt;
        if (b7 && this.near7 <= 0 && Math.abs(tom.x - b7.cx) < 130 && tom.y < b7.y + 60) { this.near7 = 14; bark(BARKS.near7); }
      }
      if (!this.m1 && this.hp <= BOSS.p2) { this.m1 = true; this.midTalk(D.mid1, null); }
      else if (!this.m2 && this.hp <= BOSS.p3) { this.m2 = true; this.midTalk(D.mid2, () => this.startPull()); }
      else {
        this.next -= dt;
        if (!this.atk && this.next <= 0) this.startAtk();
        if (this.atk) this.stepAtk(dt);
      }
    } else if (this.state === 'pull') {
      this.pullT += dt; shake(4); tom.x = this.pullX;
      if (this.pullT > 1.0) tom.y = ARENA.gy + 480 * ease(clamp((this.pullT - 1) / 0.85, 0, 1));
      if (this.pullT > 1.95) this.enterCalc();
    } else if (this.state === 'down') {
      this.endT += dt; moveTom(dt, { canMove: false, minX: 90, maxX: 860, groundAt: () => ARENA.gy, plats: this.plats() });
      if (this.endT > 2.4 && !this.talked) { this.talked = true; talk(D.bossEnd, 'Gilgomte', 'a', () => goScene(scenes.fim), 'giant'); }
    }
    updateShots(dt, () => this.targets(), () => ARENA.gy);

    for (const o of this.orbs) { o.x += o.vx * dt; o.y += o.vy * dt; if (Math.hypot(o.x - tom.x, o.y - (tom.y - 70)) < 54 && !o.dead) { o.dead = true; burst(o.x, o.y, 1); hurtTom(); } if (o.x < -60 || o.y > H + 60) o.dead = true; }
    this.orbs = this.orbs.filter(o => !o.dead);
    for (const r of this.rocks) {
      r.y += r.vy * dt; r.vy += 600 * dt;
      if (!r.landed && Math.hypot(r.x - tom.x, r.y - (tom.y - 60)) < 50) { r.landed = true; r.gone = true; burst(r.x, r.y, 0.9); hurtTom(); }
      if (r.y >= ARENA.gy - 14 && !r.landed) { r.landed = true; this.pick.push({ x: r.x, t: 0 }); r.gone = true; burst(r.x, ARENA.gy - 10, 0.7); }
    }
    this.rocks = this.rocks.filter(r => !r.gone);
    for (const p of this.punches) {
      p.x -= 1350 * dt;
      if (!p.hit && Math.abs(p.x - tom.x) < 70 && Math.abs(p.y - (tom.y - 60)) < 90) { p.hit = true; burst(tom.x, tom.y - 60, 1.3); hurtTom(); }
    }
    this.punches = this.punches.filter(p => p.x > -220);
    for (const p of this.pick) { p.t += dt; if (Math.abs(tom.x - p.x) < 50 && tom.y > ARENA.gy - 60 && G.rocks < 5) { p.got = true; G.rocks++; unlock('rock'); toast('pedra', 1.2); } }
    this.pick = this.pick.filter(p => !p.got && p.t < 14);
  },

  stepAtk(dt) {
    const a = this.atk; a.t += dt;
    const spd = [1, 0.8, 0.65][this.phase - 1];
    if (a.k === 'slam') {
      const warn = 0.95 * spd, end = warn + 0.22 + 0.5 + 0.45;
      if (a.t > warn && !a.hit) { a.hit = true; shake(12); sfx('slam'); for (const x of a.xs) { burst(x, ARENA.gy, 2, 'tuft-2'); if (Math.abs(tom.x - x) < 70 && tom.y > ARENA.gy - 190) hurtTom(); } }
      if (a.t > end) { this.atk = null; this.next = this.gap(); }
    } else if (a.k === 'orb') {
      const gap = 0.7 * spd;
      if (a.fired < a.n && a.t > 0.8 * spd + a.fired * gap) {
        a.fired++;
        const sx = BOSS.x - 150, sy = 215, dx = tom.x - sx, dy = tom.y - 70 - sy, d = Math.hypot(dx, dy);
        this.orbs.push({ x: sx, y: sy, vx: dx / d * 340, vy: dy / d * 340, r: 0 });
      }
      if (a.fired >= a.n && a.t > 0.8 + a.n * gap + 0.8) { this.atk = null; this.next = this.gap(); }
    } else if (a.k === 'punch') {
      a.ys.forEach((y, i) => { if (a.t - i * 0.95 * spd > 0.8 * spd && !a.fired[i]) { a.fired[i] = true; this.punches.push({ x: W + 140, y }); } });
      if (a.fired.length === a.ys.length && a.fired.every(Boolean) && this.punches.length === 0) { this.atk = null; this.next = this.gap(); }
    } else if (a.k === 'rocks') {
      if (a.dropped < a.n && a.t > 0.6 + a.dropped * 0.32) { a.dropped++; this.rocks.push({ x: rand(110, 580), y: -40, vy: 120 }); }
      if (a.dropped >= a.n && a.t > 0.6 + a.n * 0.32 + 1.2) { this.atk = null; this.next = this.gap(); }
    } else if (a.k === 'pull') {
      const lock = 0.55 * spd, rise = 0.18, hold = 0.35, back = 0.35;
      if (a.t < lock) a.x = clamp(tom.x, 100, 700);
      if (a.t > lock + rise && !a.did) {
        a.did = true; shake(8);
        if (Math.abs(tom.x - a.x) < 80 && tom.y > ARENA.gy - 150 && tom.dash <= 0) { hurtTom(); this.grabbed = 0.75; }
      }
      if (a.t > lock + rise + hold + back) { this.atk = null; this.next = this.gap(); }
    } else if (a.k === 'wreck') {                                // o gigante destrói os botões
      if (!a.ids) { a.ids = this.btns.filter(b => b.broken <= 0).sort(() => Math.random() - 0.5).slice(0, 3); a.ids.forEach(b => { b.warn = 1.1; }); }
      shake(3);
      if (a.t > 1.1 && !a.hit) {
        a.hit = true; shake(18); this.white = 0.3; this.hitstop = 0.08; sfx('wreck');
        if (Math.random() < 0.5) bark(BARKS.wreck);
        a.ids.forEach(b => { b.broken = 6.5; burst(b.cx, b.y + 40, 1.7, 'tuft-2'); popText(b.cx, b.y, 'X', 1.4); });
        if (tom.onGround && tom.y >= ARENA.gy - 2) hurtTom();
      }
      if (a.t > 1.7) { this.atk = null; this.next = this.gap(); }
    }
  },

  drawCalc() {
    ctx.save(); ctx.globalAlpha = 0.3; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(46, 70, 590, 440); ctx.restore();
    chalkBox(70, 84, 540, 62);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = FONT(20); ctx.fillStyle = '#8a867c'; ctx.fillText('PR', 88, 116);
    ctx.textAlign = 'right'; ctx.font = FONT(44); ctx.fillStyle = '#fff'; ctx.fillText(this.exprText(), 594, 118);
    for (const b of this.btns) {
      if (b.broken > 0) continue;
      const pr = b.press > 0 ? 6 : 0, blink = b.warn > 0 && Math.floor(b.warn * 14) % 2;
      ctx.globalAlpha = blink ? 0.3 : 1;
      spr('slot', b.cx, b.y - 2 + pr, { w: 100, ay: 0 });
      ctx.font = FONT(46); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.label, b.cx, b.y + 44 + pr);
      ctx.globalAlpha = 1;
    }
  },

  draw() {
    if (this.calc) this.drawCalc(); else rain(0.016, 0.14, ARENA.gy);
    chalkLine(0, W, () => ARENA.gy + 2);
    if (!this.calc) ARENA.plats.forEach((p, i) => spr('plat-' + (i + 1), (p.x0 + p.x1) / 2, p.y - 6, { w: p.x1 - p.x0 + 24, ay: 0, a: 0.95 }));

    // avisos e as mãos do gigante: o punho ataca, a mão aberta (de cabeça pra baixo) puxa
    const a = this.atk;
    if (a && a.k === 'slam') {
      const warn = 0.95 * [1, 0.8, 0.65][this.phase - 1];
      for (const x of a.xs) {
        if (a.t < warn) { ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.4 * Math.sin(a.t * 24) ** 2})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, ARENA.gy + 6, 66, 12, 0, 0, 7); ctx.stroke(); }
        else {
          const p = clamp((a.t - warn) / 0.22, 0, 1), back = clamp((a.t - warn - 0.72) / 0.45, 0, 1);
          const tip = -90 + (ARENA.gy + 10 + 90) * ease(p) - (ARENA.gy + 130) * ease(back);
          spr('cairn', x, tip - 70, { h: 150, rot: -Math.PI / 2, ay: 0.5 });
        }
      }
    }
    if (a && a.k === 'punch') {
      const spd = [1, 0.8, 0.65][this.phase - 1];
      a.ys.forEach((y, i) => { const lt = a.t - i * 0.95 * spd; if (lt > 0 && lt < 0.8 * spd) { ctx.strokeStyle = `rgba(255,255,255,${0.25 + 0.5 * Math.sin(lt * 26) ** 2})`; ctx.lineWidth = 3; ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(W - 20, y); ctx.stroke(); ctx.setLineDash([]); } });
    }
    for (const p of this.punches) spr('cairn', p.x, p.y, { h: 150, ay: 0.5 });
    if (a && a.k === 'pull') {
      const spd = [1, 0.8, 0.65][this.phase - 1], lock = 0.55 * spd, rise = 0.18, hold = 0.35, back = 0.35;
      if (a.t < lock) { ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.4 * Math.sin(a.t * 24) ** 2})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(a.x, ARENA.gy + 6, 70, 13, 0, 0, 7); ctx.stroke(); }
      else {
        const up = clamp((a.t - lock) / rise, 0, 1) - clamp((a.t - lock - rise - hold) / back, 0, 1);
        spr('giant-hand', a.x, (H + 50) + ((ARENA.gy - 190) - (H + 50)) * ease(Math.max(0, up)), { h: 270, rot: Math.PI, ay: 1 });
      }
    }
    if (this.state === 'pull') {
      const t = this.pullT, top = ARENA.gy - 170;
      const ty = t < 1 ? (H + 50) + (top - (H + 50)) * ease(clamp(t / 0.9, 0, 1)) : top + 480 * ease(clamp((t - 1) / 0.85, 0, 1));
      spr('giant-hand', this.pullX, ty, { h: 270, rot: Math.PI, ay: 1 });
    }

    const wob = this.state === 'down' ? Math.sin(this.t * 30) * 4 : 0;
    drawGiant(BOSS.x, H + 40, 500, { face: 'photo', shake: wob + (this.flash > 0 ? 3 : 0) });
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${this.flash * 1.4})`; ctx.fillRect(BOSS.x - 200, 60, 330, 300); }
    for (const o of this.orbs) spr('orb', o.x, o.y, { h: 72, ay: 0.5, rot: this.t * 6 });
    for (const r of this.rocks) spr('rock', r.x, r.y, { h: 56, ay: 0.5, rot: r.y / 40 });
    for (const p of this.pick) spr('rock', p.x, ARENA.gy - 4, { h: 36, a: p.t > 10 ? (Math.floor(p.t * 8) % 2 ? 0.3 : 1) : 1 });
    if (this.state !== 'pull' || this.pullT < 1.2) drawTom(tom.x, tom.y);
    drawCompanion(); drawShots(); drawFx();
    for (const n of nums) { ctx.globalAlpha = 1 - n.t / 1.1; ctx.font = FONT(30 * n.s); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(n.text, n.x, n.y - n.t * 60); ctx.fillText(n.text, n.x, n.y - n.t * 60); ctx.globalAlpha = 1; }
    if (this.white > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, this.white)})`; ctx.fillRect(0, 0, W, H); }

    // vida do gigante, com as marcas das fases
    const bw = 330, bx = W - bw - 40, by = 26;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(bx, by, bw, 18);
    ctx.fillStyle = '#fff'; ctx.fillRect(bx + 3, by + 3, (bw - 6) * (this.hp / BOSS.hpMax), 12);
    ctx.fillStyle = '#000'; for (const m of [BOSS.p2, BOSS.p3]) ctx.fillRect(bx + 3 + (bw - 6) * (m / BOSS.hpMax) - 1, by + 1, 2, 16);
    ctx.font = FONT(16); ctx.fillStyle = '#8a867c'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('GILGOMTE', bx + bw / 2, by + 40);
    hud(true); drawToasts(1 / 60, 182); drawDialog();
    if (G.over) overGame();
  },
};

/* ---------- fim ---------- */
scenes.fim = {
  enter() { this.t = 0; G.under = true; cam = 0; this.zones = []; },
  update(dt) {
    this.t += dt;
    if (pointer && this.t > 1) {
      for (const z of this.zones) if (pointer.x > z.x && pointer.x < z.x + z.w && pointer.y > z.y && pointer.y < z.y + z.h) z.go();
    }
    pointer = null;
    if (hit('talk') && this.t > 2) location.reload();
  },
  draw() {
    clouds(this.t, 3, 0.3);
    chalkLine(0, W, () => GY + 2);
    Object.assign(tom, { x: 150, hidden: false, sc: 1, rot: 0, vx: 0, onGround: true, inv: 0, face: 1, alpha: 1, trail: [] });
    drawTom(150, GY);
    const a = clamp(this.t - 0.5, 0, 1);
    ctx.globalAlpha = a; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = FONT(96); ctx.fillText('FIM', W / 2, 150);
    ctx.font = FONT(26); ctx.fillStyle = '#8a867c'; ctx.fillText('a conta fechou em sete.', W / 2, 205);
    ctx.fillText(G.thanked ? 'e alguém disse obrigado.' : 'e ninguém disse obrigado. de novo.', W / 2, 238);
    ctx.globalAlpha = clamp(this.t - 1.5, 0, 1);
    ctx.font = FONT(24); ctx.fillStyle = '#fff';
    const opts = [['voltar à calculadora', () => { location.href = '../'; }], ['ver o memorial', () => { location.href = '../rip/'; }], ['jogar de novo (Enter)', () => location.reload()]];
    this.zones = [];
    opts.forEach(([t, go], i) => {
      const y = 310 + i * 42; ctx.fillText(t, W / 2, y);
      const w = ctx.measureText(t).width + 30; this.zones.push({ x: W / 2 - w / 2, y: y - 20, w, h: 40, go });
    });
    ctx.globalAlpha = clamp(this.t - 2.5, 0, 1); ctx.font = FONT(19); ctx.fillStyle = '#8a867c';
    ctx.fillText('calculadora de PR, 2023–2026. obrigado por esses três anos.', W / 2, 500);
    ctx.globalAlpha = 1;
  },
};

/* =====================================================================
   LAÇO PRINCIPAL
   ===================================================================== */

let last = null;
function frame(now) {
  if (last === null) last = now;
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  if (scene) scene.update(dt);
  soundtrack();
  render(dt);
  for (const k in edge) edge[k] = false;
  if (scene !== scenes.fim) pointer = null;
  requestAnimationFrame(frame);
}

function soundtrack() {
  if (typeof Snd === 'undefined' || !scene) return;
  const b = scenes.boss;
  let m = scene === scenes.title ? 'title' : scene === scenes.surface ? 'surface' : scene === scenes.fall ? 'fall'
    : scene === scenes.cave ? 'cave' : scene === scenes.void ? (scene.grab ? null : 'void')
    : scene === scenes.boss ? (b.state === 'down' ? 'end' : b.calc ? 'calc' : b.state === 'pull' ? null : 'boss') : scene === scenes.fim ? 'end' : null;
  if (G.over) m = 'over';
  Snd.play(m);
  Snd.setRate(scene === scenes.boss && !b.calc && b.hp <= BOSS.p2 ? 1.12 : 1);
  Snd.ambience(scene === scenes.surface ? 'rain' : scene === scenes.fall ? 'wind' : null);
}

function render(dt) {
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  G.shake = Math.max(0, G.shake - dt * 30);
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  lift += ((dlg.active ? 1 : 0) - lift) * Math.min(1, dt * 9);
  ctx.translate(0, -lift * LIFT);
  if (scene) scene.draw();
  ctx.restore();
  if (fade.dir) {
    fade.a = clamp(fade.a + fade.dir * dt * 2.2, 0, 1);
    if (fade.dir === 1 && fade.a >= 1) { const cb = fade.cb; fade.cb = null; if (cb) cb(); }
    else if (fade.dir === -1 && fade.a <= 0) fade.dir = 0;
    ctx.fillStyle = `rgba(0,0,0,${fade.a})`; ctx.fillRect(0, 0, W, H);
  }
}

/* ---------- início ---------- */

async function boot() {
  await Promise.all(NAMES.map(n => new Promise(res => { const i = new Image(); i.onload = res; i.onerror = res; i.src = `assets/${n}.png`; IMG[n] = i; })));
  try { await document.fonts.load(FONT(24)); await document.fonts.load('italic ' + FONT(21)); } catch {}
  refreshTouch();
  const dev = location.hash.startsWith('#dev-') ? location.hash.slice(5) : null;
  if (dev && scenes[dev]) {
    G.knife = true; G.rocks = 3; G.head = true; Object.assign(G.has, { magic: true, knife: true, rock: true, head: true });
    scene = scenes[dev]; scene.enter();
    if (dev === 'cave') tom.x = +(new URLSearchParams(location.search).get('x') || 220);
  } else { scene = scenes.title; scene.enter(); }
  window.__g = { G, tom, scenes, get scene() { return scene; }, dlg, shots, press, release, goScene, D, talk };
  requestAnimationFrame(frame);
}
boot();
