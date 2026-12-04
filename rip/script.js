/* ---------- contagem ---------- */

const countdown = document.getElementById('countdown');
const days = Math.ceil((Date.parse(countdown.dataset.until) - Date.now()) / 86400000);
countdown.textContent =
  days > 1 ? `Faltam ${days} dias para o último dia.` :
  days === 1 ? 'Amanhã é o último dia.' :
  'Descanse em paz.';

/* ---------- elementos ---------- */

const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = $('scene');
const panel1 = $('panel-1');
const panel2 = $('panel-2');
const tomb = $('tomb');
const ground = panel1.querySelector('.ground');
const clouds = [...scene.querySelectorAll('.cloud')];
const rainCanvas = $('rain');
const petalCanvas = $('petals');
const rainCtx = rainCanvas.getContext('2d');
const petalCtx = petalCanvas.getContext('2d');

const rand = (a, b) => a + Math.random() * (b - a);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const load = src => new Promise(resolve => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

/* ---------- medidas ---------- */

let dpr = 1, W = 0, H = 0;
let tombBox = { left: 0, top: 0, s: 1 };   // s = px por unidade do viewBox da lápide
let groundY = 0;
let dirty = true;

function measure() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const r = panel1.getBoundingClientRect();   // a cena 1 pode estar deslocada; tudo é relativo a ela
  W = r.width; H = r.height;
  for (const c of [rainCanvas, petalCanvas]) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  rainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  petalCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const t = tomb.getBoundingClientRect();
  tombBox = { left: t.left - r.left, top: t.top - r.top, s: t.width / 380 };
  groundY = ground.getBoundingClientRect().top - r.top;
  dirty = true;
}

/* ---------- chuva: nasce embaixo das nuvens e cai na diagonal do desenho ---------- */

let rainImg = null;
let rainDir = { x: -0.66, y: 0.75 };
let umbrellaOn = false;
let timeStop = false;     // "SEGUROOOOU": a chuva congela no ar, flutuando
const drops = [];
const spawnDebt = new Map();
const RAIN_DENSITY = 0.11;   // gotas por segundo, por pixel de nuvem

function updateRain(dt) {
  if (!rainImg || reduceMotion.matches) return;

  if (umbrellaOn) {                      // com o guarda-chuva aberto a chuva para
    for (let i = drops.length - 1; i >= 0; i--) {
      drops[i].alpha -= dt * 2.2;
      if (drops[i].alpha <= 0) drops.splice(i, 1);
    }
    return;
  }

  if (timeStop) {                        // gotas suspensas, levitando devagar
    for (const d of drops) {
      d.t = (d.t || 0) + dt;
      d.y += Math.sin(d.t * 2.4 + d.x * 0.04) * 9 * dt;
      d.x += Math.cos(d.t * 1.7 + d.y * 0.03) * 3 * dt;
    }
    return;
  }

  const sr = scene.getBoundingClientRect();
  for (const cloud of clouds) {
    const r = cloud.getBoundingClientRect();
    if (r.right < sr.left + 20 || r.left > sr.right - 20) continue;
    let debt = (spawnDebt.get(cloud) || 0) + r.width * RAIN_DENSITY * dt;
    while (debt >= 1) {
      debt -= 1;
      const scale = rand(0.15, 0.26);
      drops.push({
        x: r.left - sr.left + r.width * rand(0.1, 0.9),
        y: r.top - sr.top + r.height * rand(0.55, 0.9),
        speed: rand(540, 800) * (0.8 + scale),
        scale,
        alpha: rand(0.22, 0.5),
        endY: groundY + rand(0, 80),
      });
    }
    spawnDebt.set(cloud, debt);
  }

  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.x += rainDir.x * d.speed * dt;
    d.y += rainDir.y * d.speed * dt;
    if (d.y >= d.endY || d.x < -30) drops.splice(i, 1);
  }
}

function drawRain() {
  rainCtx.clearRect(0, 0, W, H);
  if (!rainImg) return;
  for (const d of drops) {
    const w = rainImg.width * d.scale, h = rainImg.height * d.scale;
    rainCtx.globalAlpha = Math.max(d.alpha, 0);
    rainCtx.drawImage(rainImg, d.x - w / 2, d.y - h / 2, w, h);
  }
  rainCtx.globalAlpha = 1;
}

/* ---------- flores: voam de fora da tela, quicam e ficam na frente do túmulo ---------- */

const STORAGE_KEY = 'pr-luto-flores';
const MAX_SAVED = 60;
const FLOWER_VIEW_HEIGHT = 96;   // altura da flor, em unidades do viewBox da lápide (380)
const GRAVITY = 2300;
const flowerImgs = [];
const flowers = [];   // { type, ux, uy, scale, base, x, y, vx, vy, rot, vr, state, restRot }

// posição de repouso, em unidades do viewBox da lápide: em frente ao túmulo, sobre o gramado oval
const restPoint = () => ({ ux: rand(108, 272), uy: rand(340, 366) });
const toPx = f => ({ x: tombBox.left + f.ux * tombBox.s, y: tombBox.top + f.uy * tombBox.s });
const flowerSize = f => {
  const img = flowerImgs[f.type];
  const h = FLOWER_VIEW_HEIGHT * tombBox.s * f.scale;
  return { w: h * img.width / img.height, h };
};

// deitada para um lado, com leve inclinação
const lyingAngle = () => (Math.random() < 0.5 ? -1 : 1) * rand(1.15, 1.7);
// a mesma posição deitada, na volta mais próxima da rotação atual (sem girar de volta)
const nearestTurn = (current, base) => base + Math.PI * 2 * Math.round((current - base) / (Math.PI * 2));

function throwFlower(type = Math.floor(Math.random() * flowerImgs.length)) {
  const { ux, uy } = restPoint();
  const f = { type, ux, uy, scale: rand(0.85, 1.15), base: lyingAngle(), rot: 0, vr: 0, vx: 0, vy: 0, state: 'air', bounces: 0 };
  const target = toPx(f);

  if (reduceMotion.matches) {
    f.state = 'rest';
    f.rot = f.base;
    f.x = target.x; f.y = target.y;
    flowers.push(f);
    saveFlowers();
    dirty = true;
    return;
  }

  const side = Math.random();
  if (side < 0.4)      { f.x = -90;    f.y = rand(H * 0.05, H * 0.55); }
  else if (side < 0.8) { f.x = W + 90; f.y = rand(H * 0.05, H * 0.55); }
  else                 { f.x = rand(W * 0.1, W * 0.9); f.y = -90; }

  const T = rand(0.9, 1.35);
  f.vx = (target.x - f.x) / T;
  f.vy = (target.y - f.y - 0.5 * GRAVITY * T * T) / T;
  f.vr = rand(4, 9) * (Math.random() < 0.5 ? -1 : 1);
  flowers.push(f);
  saveFlowers();
}

function stepFlowers(dt) {
  for (const f of flowers) {
    if (f.state === 'rest') continue;
    dirty = true;

    if (f.state === 'air') {
      f.vy += GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt;

      const ty = toPx(f).y;
      if (f.vy > 0 && f.y >= ty) {
        f.y = ty;
        f.bounces += 1;
        f.vy *= -0.38;
        f.vx *= 0.5;
        f.vr *= 0.4;
        if (Math.abs(f.vy) < 110) {
          f.state = 'settle';
          f.restRot = nearestTurn(f.rot, f.base);
        }
      }
    } else if (f.state === 'settle') {
      f.vy += GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= Math.pow(0.02, dt);
      const p = toPx(f);
      if (f.y >= p.y) { f.y = p.y; f.vy = 0; }
      f.rot += (f.restRot - f.rot) * Math.min(1, dt * 11);
      if (Math.abs(f.restRot - f.rot) < 0.01 && f.vy === 0 && Math.abs(f.vx) < 4) {
        f.rot = f.restRot;
        f.state = 'rest';
      }
    }
  }
}

function drawFlowers() {
  petalCtx.clearRect(0, 0, W, H);
  // as de trás primeiro: quem está mais perto do chão fica na frente
  const order = flowers.slice().sort((a, b) => (a.state === 'air') - (b.state === 'air') || a.uy - b.uy);
  for (const f of order) {
    if (f.state === 'rest') { const p = toPx(f); f.x = p.x; f.y = p.y; }
    const img = flowerImgs[f.type];
    const { w, h } = flowerSize(f);
    petalCtx.save();
    petalCtx.translate(f.x, f.y);
    petalCtx.rotate(f.rot);
    petalCtx.drawImage(img, -w / 2, -h / 2, w, h);
    petalCtx.restore();
  }
}

// as flores deixadas ficam guardadas neste navegador
function saveFlowers() {
  try {
    const data = flowers.slice(-MAX_SAVED).map(f => [f.type, +f.ux.toFixed(1), +f.uy.toFixed(1), +f.scale.toFixed(2), +f.base.toFixed(2)]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

function restoreFlowers() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    for (const [type, ux, uy, scale, rot] of data.slice(-MAX_SAVED)) {
      if (!flowerImgs[type]) continue;
      flowers.push({ type, ux, uy, scale, base: rot, rot, restRot: rot, vr: 0, vx: 0, vy: 0, state: 'rest', bounces: 0, x: 0, y: 0 });
    }
  } catch {}
}

/* ---------- cenas ---------- */

const goRight = $('go-right');
const goLeft = $('go-left');
let current = 1;

function go(n) {
  if (n === current) return;
  current = n;
  scene.dataset.scene = n;
  document.body.dataset.scene = n;
  goRight.hidden = n !== 1;
  goLeft.hidden = n !== 2;
  panel1.toggleAttribute('inert', n !== 1);
  panel2.toggleAttribute('inert', n !== 2);
  closeDialog();
}

goRight.addEventListener('click', () => go(2));
goLeft.addEventListener('click', () => go(1));

/* ---------- o homem do banco ---------- */

const man = $('man');
const man1 = $('man-1');
const man2 = $('man-2');
const headDrawn = $('head-drawn');
const headPhoto = $('head-photo');
const speech = $('speech');
const speechText = $('speech-text');
const choices = $('choices');
const prop = $('prop');
const bag = $('bag');
const slot = $('slot');
const slotItem = $('slot-item');
const fx = $('umbrella-fx');

// nada disso fica salvo: recarregar a página reinicia a história
let manState = 'idle';       // idle | talking | busy
let talks = 0;               // conversas já feitas (3 e a cabeça cai)
let gaveUmbrella = false;
let headOff = false;
let speakToken = 0;

const setPose = give => {
  man1.setAttribute('opacity', give ? 0 : 1);
  man2.setAttribute('opacity', give ? 1 : 0);
};

function say(text) {
  speechText.textContent = text;
  if (speech.hidden) speech.hidden = false;
}

function onMan(fromKeyboard = false) {
  if (manState === 'busy' || manState === 'talking') return;
  if (headOff) return viniSpeak();
  if (talks === 0) return openDialog(fromKeyboard);
  smallTalk();
}

function openDialog(fromKeyboard) {
  manState = 'talking';
  say('pq tu ta aqui mano?');
  choices.hidden = false;
  if (fromKeyboard) choices.querySelector('button').focus({ preventScroll: true });
}

function closeDialog() {
  if (manState !== 'talking') return;
  manState = 'idle';
  speech.hidden = true;
  choices.hidden = true;
}

man.addEventListener('click', () => onMan());
man.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onMan(true); }
});

choices.addEventListener('click', async e => {
  const choice = e.target.closest('button')?.dataset.choice;
  if (!choice || manState !== 'talking') return;
  choices.hidden = true;

  if (choice === 'rude') {           // ele ignora
    speech.hidden = true;
    talks = 1;
    manState = 'idle';
    return;
  }

  manState = 'busy';
  say('toma.');
  setPose(true);
  prop.setAttribute('visibility', 'visible');
  await wait(900);
  await flyUmbrellaToBag();
  await wait(500);
  speech.hidden = true;
  setPose(false);
  gaveUmbrella = true;
  talks = 1;
  manState = 'idle';
});

// conversas 2 e 3: pouca coisa a dizer
async function smallTalk() {
  manState = 'busy';
  const lines = gaveUmbrella ? ['tá chovendo, hein.', '...'] : ['...', '...'];
  say(lines[talks - 1]);
  await wait(1800);
  speech.hidden = true;
  talks += 1;
  if (talks >= 3) await loseHead();
  manState = 'idle';
}

/* ---- a cabeça cai e entra a da foto ---- */

const HEAD = { cx: 281.7, cy: 131.3, r: 40, restY: 270 };   // unidades do viewBox do banco

function dropHead() {
  return new Promise(resolve => {
    headDrawn.style.pointerEvents = 'none';
    const place = (x, y, rot) =>
      headDrawn.setAttribute('transform', `translate(${x} ${y}) rotate(${rot} ${HEAD.cx} ${HEAD.cy})`);

    if (reduceMotion.matches) { place(60, HEAD.restY - HEAD.cy, 80); return resolve(); }

    let x = 0, y = 0, vx = 45, vy = -140, rot = 0, vr = 50, grounded = false, last = null;
    const step = now => {
      if (last === null) last = now;
      const dt = Math.min(Math.max((now - last) / 1000, 0), 0.04);
      last = now;
      if (!grounded) {
        vy += 1700 * dt;
        y += vy * dt;
        if (HEAD.cy + y >= HEAD.restY && vy > 0) {
          y = HEAD.restY - HEAD.cy;
          vy *= -0.42;
          vx *= 0.75;
          if (Math.abs(vy) < 70) { vy = 0; grounded = true; }
        }
      } else {
        vx *= Math.pow(0.04, dt);       // rola e para
      }
      x += vx * dt;
      vr = grounded ? (vx / HEAD.r) * 57.3 : vr;
      rot += vr * dt;
      place(x, y, rot);
      if (grounded && Math.abs(vx) < 3) return resolve();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

async function loseHead() {
  await wait(500);
  if (!reduceMotion.matches) {
    man.classList.add('shake');
    await wait(520);
    man.classList.remove('shake');
  }
  await dropHead();
  await wait(650);
  headPhoto.classList.add('on');
  headOff = true;
  await wait(700);
  viniSpeak(true);
}

/* ---- a cabeça da foto fala ---- */

const VINI_LINES = [
  'TÁS BEM MANO?',
  'QUER UM GUARDA CHUVA MANO?',
  'SEGUROOOOU',
  'EAI IRMAO',
  'QUALE Q ERAS',
  'SAUDADES DO ESCOBAR',
  'TÁS BEM ESCOBAR?',
  'TÁS BEM USUÁRIO?',
  ['ME SEGUE NO INSTAGRAM', '@GUADALUPEVINI'],
  'TÁS BEM?',
  'TÁ BEM?',
  'OIIII',
  'Olá, sou o Vinicius Guadalupe.',
  'Piriquituxos',
  'Guadalupe',
  'Kern',
  'Masterchamp',
  'GOSTO DE CORRER',
];
const INSTAGRAM_URL = 'https://www.instagram.com/guadalupevini/';
let viniBag = [];

const shuffle = list => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

function freezeRain(ms) {
  timeStop = true;
  scene.classList.add('frozen');
  clearTimeout(freezeRain.timer);
  freezeRain.timer = setTimeout(() => {
    timeStop = false;
    scene.classList.remove('frozen');
  }, ms);
}

function yap() {
  headPhoto.classList.remove('on', 'yap');
  void headPhoto.getBoundingClientRect();   // reinicia a animação
  headPhoto.classList.add('yap');
  headPhoto.style.opacity = 1;
}

async function viniSpeak(first = false) {
  const token = ++speakToken;
  let item;
  if (first) item = VINI_LINES[0];
  else {
    if (!viniBag.length) viniBag = shuffle(VINI_LINES.slice(1));
    item = viniBag.pop();
  }

  for (const line of Array.isArray(item) ? item : [item]) {
    if (token !== speakToken) return;
    if (line.startsWith('@')) {
      speechText.innerHTML = '';
      const a = document.createElement('a');
      a.href = INSTAGRAM_URL; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = line;
      speechText.append(a);
      speech.hidden = false;
    } else {
      say(line);
    }
    if (line === 'SEGUROOOOU') freezeRain(6500);
    yap();
    await wait(line.startsWith('@') ? 4500 : Math.max(1700, line.length * 95));
  }
  if (token === speakToken) speech.hidden = true;
}

async function flyUmbrellaToBag() {
  const from = prop.getBoundingClientRect();
  bag.hidden = false;
  slot.classList.add('pending');   // o ícone só aparece quando o guarda-chuva chega
  const to = slotItem.getBoundingClientRect();

  const clone = new Image();
  clone.src = prop.getAttribute('href');
  Object.assign(clone.style, {
    position: 'fixed', left: from.left + 'px', top: from.top + 'px',
    width: from.width + 'px', height: from.height + 'px',
    transformOrigin: '0 0', zIndex: 30, pointerEvents: 'none',
  });
  document.body.appendChild(clone);
  prop.setAttribute('visibility', 'hidden');

  const dx = to.left - from.left, dy = to.top - from.top;
  const s = to.width / from.width;
  const frames = [
    { transform: 'translate(0, 0) scale(1) rotate(0deg)' },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 70}px) scale(${(1 + s) / 2}) rotate(10deg)`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(8deg)` },
  ];
  if (!reduceMotion.matches) {
    const flight = clone.animate(frames, { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
    await Promise.race([flight.finished.catch(() => {}), wait(1300)]);   // não prende o diálogo se a animação não rodar
  }
  clone.remove();
  slot.classList.remove('pending');
}

slot.addEventListener('click', () => {
  umbrellaOn = !umbrellaOn;
  slot.classList.toggle('on', umbrellaOn);
  slot.setAttribute('aria-pressed', String(umbrellaOn));
  slot.setAttribute('aria-label', umbrellaOn ? 'Guarda-chuva aberto (clique para fechar)' : 'Guarda-chuva (clique para abrir)');
  fx.classList.toggle('on', umbrellaOn);
});

/* ---------- laço de animação ---------- */

let last = null;
function frame(now) {
  if (last === null) last = now;
  const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
  last = now;
  updateRain(dt);
  drawRain();
  stepFlowers(dt);
  if (dirty) { drawFlowers(); dirty = flowers.some(f => f.state !== 'rest'); }
  requestAnimationFrame(frame);
}

/* ---------- início ---------- */

Promise.all([
  load('assets/rain.png'),
  ...['flower-1', 'flower-2', 'flower-3', 'flower-4'].map(n => load(`assets/${n}.png`)),
]).then(([rain, ...imgs]) => {
  rainImg = rain;
  if (rain) {
    const len = Math.hypot(rain.width, rain.height);
    rainDir = { x: -rain.width / len, y: rain.height / len };
  }
  flowerImgs.push(...imgs.filter(Boolean));

  measure();
  restoreFlowers();
  new ResizeObserver(measure).observe(scene);
  document.fonts?.ready.then(measure);

  $('flores').addEventListener('click', () => {
    if (!flowerImgs.length) return;
    if (flowers.filter(f => f.state !== 'rest').length > 14) return;
    throwFlower();
  });

  reduceMotion.addEventListener('change', () => { drops.length = 0; });
  window.__ready = true;
  requestAnimationFrame(frame);
});
