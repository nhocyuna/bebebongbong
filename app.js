const el = id => document.getElementById(id);
let deck = [], cursor = 0, current, timer, revision = 0, full = false;
let tiles = [];
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function scatter() {
  const anchors = tiles.map(button => {
    const x = -4 + Math.random() * 101;
    const y = -5 + Math.random() * 99;
    button.style.left = x + '%';
    button.style.top = y + '%';
    button.style.rotate = (Math.random() * 38 - 19) + 'deg';
    const direction = Math.random() * Math.PI * 2;
    const radius = 12 + Math.random() * 18;
    button.style.setProperty('--drift-x', (Math.cos(direction) * radius).toFixed(1) + 'px');
    button.style.setProperty('--drift-y', (Math.sin(direction) * radius).toFixed(1) + 'px');
    button.style.setProperty('--drift-period', (11 + Math.random() * 10).toFixed(1) + 's');
    button.style.setProperty('--drift-phase', -(Math.random() * 40) + 's');
    return {x, y, button};
  });
  if (anchors.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const edge = p => p.x < 10 || p.x > 81 || p.y < 7 || p.y > 76;
  let queue = [];
  function exchange() {
    if (document.hidden) return;
    const {width, height} = el('cloud').getBoundingClientRect();
    const pairs = innerWidth < 700 ? 2 : 3;
    if (queue.length < 2) queue = shuffle(anchors.slice());
    for (let n = 0; n < pairs && queue.length >= 2; n++) {
      const available = queue.filter(edge);
      const a = n === 0 && available.length ? available[0] : queue[queue.length - 1];
      queue.splice(queue.indexOf(a), 1);
      const distance = b => ((a.x - b.x) * width) ** 2 + ((a.y - b.y) * height) ** 2;
      const targetDistance = (Math.min(width, height) * .24) ** 2;
      const score = p => Math.abs(distance(p) - targetDistance);
      const b = queue.reduce((best, p) => score(p) < score(best) ? p : best);
      queue.splice(queue.indexOf(b), 1);
      const phase = -n * 1300 / pairs;
      for (const [from, to] of [[a, b], [b, a]]) {
        const button = from.button;
        button.style.left = to.x + '%';
        button.style.top = to.y + '%';
        const dx = (from.x - to.x) * width / 100;
        const dy = (from.y - to.y) * height / 100;
        const origin = dx + 'px ' + dy + 'px';
        button.animate([
          {offset: 0, translate: origin, opacity: 1},
          {offset: .18, translate: (dx + 3) + 'px ' + (dy - 4) + 'px', opacity: 1},
          {offset: .43, translate: (dx * .75) + 'px ' + (dy * .75 - 6) + 'px', opacity: 0},
          {offset: .56, translate: (dx * .25) + 'px ' + (dy * .25 - 6) + 'px', opacity: 0},
          {offset: .85, translate: '2px -3px', opacity: .92},
          {offset: 1, translate: '0px 0px', opacity: 1}
        ], {duration: 14500, delay: phase, easing: 'ease-in-out'});
        // This wisp stays visible while the photograph itself disappears.
        const wisp = document.createElement('i');
        wisp.className = 'exchange-wisp';
        wisp.setAttribute('aria-hidden', 'true');
        wisp.style.left = button.style.left;
        wisp.style.top = button.style.top;
        el('cloud').append(wisp);
        const drift = wisp.animate([
          {offset: 0, transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.65)', opacity: 0},
          {offset: .32, transform: 'translate(' + dx * .87 + 'px,' + (dy * .87 - 5) + 'px) scale(1.12)', opacity: .78},
          {offset: .58, transform: 'translate(' + dx * .3 + 'px,' + (dy * .3 - 12) + 'px) scale(1.3)', opacity: .46},
          {offset: .76, transform: 'translate(0,0) scale(1.05)', opacity: .85},
          {offset: 1, transform: 'translate(3px,-10px) scale(1.35)', opacity: 0}
        ], {duration: 14500, delay: phase, easing: 'ease-in-out'});
        drift.onfinish = () => wisp.remove();
        button.classList.add('exchanging');
        setTimeout(() => button.classList.remove('exchanging'), 14500);
      }
      [a.button, b.button] = [b.button, a.button];
    }
  }
  requestAnimationFrame(() => {exchange(); setInterval(exchange, 14500)});
}
function startMist() {
  const mist = document.createElement('div');
  mist.className = 'mist';
  mist.setAttribute('aria-hidden', 'true');
  el('cloud').before(mist);
  const layers = [0, 1].map(() => {
    const layer = document.createElement('canvas');
    layer.width = 96; layer.height = 64;
    layer.className = 'mist-layer';
    mist.append(layer);
    return layer;
  });
  let activeLayer = 0;
  function blend() {
    const layer = layers[activeLayer];
    if (document.hidden) return;
    const loaded = tiles.map(tile => tile.firstChild).filter(img => img.complete && img.naturalWidth);
    if (!loaded.length) {setTimeout(blend, 1200); return}
    const ctx = layer.getContext('2d');
    for (let i = 0; i < 6; i++) {
      const img = loaded[Math.floor(Math.random() * loaded.length)];
      ctx.drawImage(img, i % 3 * 32, Math.floor(i / 3) * 32, 32, 32);
    }
    layer.style.opacity = '1';
    layers[1 - activeLayer].style.opacity = '0';
    activeLayer = 1 - activeLayer;
  }
  blend();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(blend, 18000);
}
function setTile(button, item) {
  button.item = item;
  button.firstChild.src = item.preview;
  button.setAttribute('aria-label', 'Chiếu ' + (item.kind === 'video' ? 'video ' : 'ảnh ') + item.number);
}
function next() {
  if (cursor === deck.length) {shuffle(deck); cursor = 0}
  display(deck[cursor++]);
}
let activeBlob;
let mediaRequest;
async function display(item) {
  clearTimeout(timer);
  mediaRequest?.abort();
  if (activeBlob) URL.revokeObjectURL(activeBlob);
  activeBlob = null;
  const version = ++revision;
  current = item;
  const media = document.createElement(item.kind === 'video' ? 'video' : 'img');
  const advance = () => { if (version === revision) next() };
  media.draggable = false;
  if (item.kind === 'video') {
    media.muted = true; media.playsInline = true; media.autoplay = true;
    media.disablePictureInPicture = true;
    media.onended = advance;
  } else {
    media.alt = 'Ảnh ' + item.number;
    media.onload = () => {if (version === revision) timer = setTimeout(advance, 4000)};
  }
  media.onerror = () => {
    if (version !== revision) return;
    if (full) {setFull(false); display(item); return}
    el('status').textContent = 'Không tải được mục này';
    timer = setTimeout(advance, 1500);
  };
  el('stage').replaceChildren(media);
  if (window.staticAlbum) {
    mediaRequest = new AbortController();
    try {
      const blob = await window.staticAlbum.media(item, full, mediaRequest.signal);
      if (version !== revision) return;
      activeBlob = URL.createObjectURL(blob);
      media.src = activeBlob;
    } catch {
      if (version === revision) media.onerror();
      return;
    }
  } else {
    media.src = 'api/media/' + item.id + (full ? '?quality=100' : '');
  }
  el('status').textContent = item.number + ' / ' + deck.length + ' · ' + (full ? 'Rõ 100%' : 'Mờ 67%');
}
function setFull(value) {
  full = value;
  if (!value) window.staticAlbum?.lock();
  el('quality').setAttribute('aria-pressed', String(full));
  el('quality').textContent = "I'm Fine";
}
el('quality').onclick = () => {
  if (full) {setFull(false); if(current) display(current); return}
  el('error').textContent = ''; el('password').value = ''; el('gate').showModal(); el('password').focus();
};
el('cancel').onclick = () => el('gate').close();
el('form').onsubmit = async event => {
  event.preventDefault();
  try {
    const password = el('password').value;
    const accepted = window.staticAlbum ? await window.staticAlbum.unlock(password) :
      (await fetch('api/show/unlock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})})).ok;
    if (!accepted) {el('error').textContent = 'Mật khẩu chưa đúng.'; return}
    el('gate').close(); el('password').value = ''; setFull(true); if (current) display(current);
  } catch {el('error').textContent = 'Chưa kết nối được máy chủ.'}
};
const audio = el('audio'), musicButton = el('music');
audio.volume = .42;
let autoMusic = true;
function startMusic() { return audio.play().catch(() => {}); }
function retryMusic(event) {
  if (autoMusic && audio.paused && !musicButton.contains(event.target)) startMusic();
}
document.addEventListener('click', retryMusic);
document.addEventListener('keydown', retryMusic);
audio.onplaying = () => {autoMusic = false; musicButton.textContent = '♫ Tắt nhạc'};
audio.onpause = () => {musicButton.textContent = '♫ Bật nhạc'};
musicButton.onclick = () => {
  autoMusic = false;
  if (audio.paused) startMusic(); else audio.pause();
};
startMusic();
document.querySelector('main').oncontextmenu = e => e.preventDefault();
document.querySelector('main').ondragstart = e => e.preventDefault();
(async () => {
  if (window.staticAlbum && !window.crypto?.subtle) {
    el('status').textContent = 'Vui lòng mở album qua HTTPS.';
    return;
  }
  const r = await fetch(window.staticAlbum ? 'album.json' : 'api/album');
  if (!r.ok || (!window.staticAlbum && !r.headers.get('Content-Type')?.includes('application/json'))) {
    el('status').textContent = 'Host chưa trả được danh sách album (api/album, HTTP ' + r.status + ').';
    return;
  }
  const album = await r.json();
  if (window.staticAlbum) await window.staticAlbum.init(album);
  deck = shuffle(album.items.map((item,i) => ({...item,number:i+1})));
  if (!deck.length) {el('status').textContent='Album trống'; return}
  const waiting = deck.slice(20);
  tiles = deck.slice(0, 20).map(item => {
    const button = document.createElement('button'), image = new Image();
    image.alt=''; button.className='tile'; button.append(image);
    setTile(button,item); button.onclick = () => display(button.item); el('cloud').append(button); return button;
  });
  let replacement = 0;
  if (waiting.length) setInterval(() => {
    if (document.hidden) return;
    const button = tiles[replacement++ % tiles.length];
    const upcoming = waiting.shift();
    waiting.push(button.item);
    setTile(button, upcoming);
  }, 3500);
  scatter(); startMist(); next();
})().catch(() => {el('status').textContent='Không tải được album.'});

