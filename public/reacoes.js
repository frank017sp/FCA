'use strict';

// Forma de onda de cada uma das três reações.
const peaks = {"casado":[5,4,4,4,4,6,10,12,18,18,25,21,15,12,7,7,6,7,8,8,9,9,17,17,13,10,7,6,5,6,20,12,11,16,18,14,10,7,7,6,7,15,19,18,14,15,16,16,14,16,8,6,11,7,6,6],"ligando":[16,24,19,17,14,15,17,22,11,17,21,14,10,17,11,10,13,18,8,15,10,18,19,14,8,25,15,15,16,20,16,14,11,13,13,14,18,12,17,12,17,12,23,9,14,20,18,15,11,6,10,15,10,14,16,19],"problema":[11,9,6,13,24,11,16,17,12,13,15,7,10,4,4,4,10,12,8,16,10,7,15,8,4,6,5,9,17,13,7,10,8,15,5,4,6,9,9,8,19,7,6,7,11,7,10,8,7,9,15,19,14,25,6,3]};
const clip = document.querySelector('#clip');
const hit = document.querySelector('#movie-hit');
const hint = document.querySelector('#tapHint');
const position = document.querySelector('#position');
const clock = document.querySelector('#clock');
const notice = document.querySelector('#notice');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let alertTimer;
let current = null;
let session = 0;
let progressFrame;
let started = false;

function notify(message) {
  clearTimeout(alertTimer);
  notice.textContent = message;
  notice.hidden = false;
  alertTimer = setTimeout(() => { notice.hidden = true; }, 4000);
}
function time(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
function showPosition() {
  if (!Number.isFinite(clip.duration) || clip.duration <= 0) return;
  position.max = clip.duration;
  position.value = clip.currentTime;
  position.style.setProperty('--progress', 100 * clip.currentTime / clip.duration + '%');
  clock.textContent = time(Math.round(clip.duration - clip.currentTime));
  position.setAttribute('aria-valuetext', time(Math.floor(clip.currentTime)) + ' de ' + time(Math.round(clip.duration)));
}
function drawProgress() {
  showPosition();
  if (!clip.paused) progressFrame = requestAnimationFrame(drawProgress);
}
function syncHero() {
  const needsTap = clip.muted && current?.media === clip;
  hint.hidden = !needsTap;
  hit.setAttribute('aria-label', needsTap || clip.paused ? 'Reproduzir vídeo com som' : 'Pausar vídeo');
  cancelAnimationFrame(progressFrame);
  drawProgress();
}
const hero = {media: clip, render: syncHero};

// Um único dono da reprodução. A sessão invalida as promessas de play anteriores.
function release(reset = true) {
  session++;
  const previous = current;
  current = null;
  if (!previous) return;
  previous.media.pause();
  if (reset && previous !== hero) previous.rewind();
  previous.render();
}
function claim(item) {
  started = true;
  if (current !== item) release();
  current = item;
  return ++session;
}
function guard(item) {
  const {media} = item;
  for (const name of ['play', 'playing']) {
    media.addEventListener(name, () => {
      if (current !== item) media.pause();
      item.render();
    });
  }
  media.addEventListener('pause', item.render);
  media.addEventListener('ended', () => {
    if (current === item && media.ended) release();
  });
}
guard(hero);
async function playHero(automatic = false) {
  const token = claim(hero);
  const restart = clip.muted || clip.ended;
  clip.loop = false;
  clip.muted = false;
  if (restart) clip.currentTime = 0;
  syncHero();
  try {
    await clip.play();
  } catch (error) {
    if (session !== token || error.name === 'AbortError') return;
    if (error.name === 'NotAllowedError' && automatic) {
      // Se o navegador exigir um gesto, a conversa segue visível e sem som.
      clip.muted = true;
      clip.loop = true;
      syncHero();
      try { await clip.play(); }
      catch (silentError) {
        if (session === token && silentError.name !== 'NotAllowedError') {
          release();
          notify('Não foi possível iniciar o vídeo.');
        }
      }
    } else {
      release();
      notify('Toque no vídeo para tentar de novo.');
    }
  }
}
hit.addEventListener('click', () => {
  if (!clip.muted && !clip.paused) release(false);
  else playHero();
});
position.addEventListener('input', () => {
  if (Number.isFinite(clip.duration)) clip.currentTime = Number(position.value);
  showPosition();
});
for (const evt of ['loadedmetadata','durationchange','seeked','timeupdate']) clip.addEventListener(evt,showPosition);
clip.addEventListener('volumechange', syncHero);

document.querySelectorAll('.sample').forEach(button => {
  const key = button.dataset.sound;
  const preview = button.querySelector('video.reaction');
  const useVideo = preview && !reduceMotion.matches && preview.canPlayType('video/mp4');
  const media = useVideo ? preview : new Audio();
  media.preload = 'none';
  const timer = button.querySelector('.duration');
  const originalTime = timer.textContent;
  const wave = button.querySelector('.wave');
  const bars = peaks[key].map(value => {
    const bar = document.createElement('i');
    bar.style.height = (value * 4) + '%';
    wave.append(bar);
    return bar;
  });
  let animation;
  function animate() {
    if (!Number.isFinite(media.duration) || !media.duration) return;
    const limit = Math.round(bars.length * media.currentTime / media.duration);
    bars.forEach((bar, i) => bar.classList.toggle('heard', i < limit));
    if (media.duration > 2) {
      const remaining = time(Math.max(1, Math.round(media.duration - media.currentTime)));
      if (timer.textContent !== remaining) timer.textContent = remaining;
    }
    if (!media.paused && current === item) animation = requestAnimationFrame(animate);
  }
  function render() {
    const playing = current === item && !media.paused;
    button.setAttribute('aria-pressed', String(playing));
    button.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
    cancelAnimationFrame(animation);
    if (playing) animate();
  }
  function rewind() {
    if (useVideo) media.load();
    else if (media.readyState) media.currentTime = 0;
    timer.textContent = originalTime;
    bars.forEach(bar => bar.classList.remove('heard'));
  }
  const item = {media, render, rewind};
  guard(item);
  button.addEventListener('click', async () => {
    if (current === item && !media.paused) {
      session++;
      media.pause();
      render();
      return;
    }
    const token = claim(item);
    if (!useVideo && !media.src) media.src = 'assets/' + key + '.mp3';
    try { await media.play(); }
    catch (error) {
      if (session === token && error.name !== 'AbortError') {
        release();
        notify('Não foi possível tocar essa reação.');
      }
    }
  });
});

// Sair da abertura nunca inicia o vídeo de novo por cima de uma reação.
const player = document.querySelector('#player');
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && current === hero && !clip.paused) release(false);
  }).observe(player);
  // O segundo exemplo só precisa do primeiro quadro quando entra na tela.
  const demo = document.querySelector('video[controls]');
  if (demo) {
    const visible = new IntersectionObserver(([entry], observer) => {
      if (entry.intersectionRatio < 0.25) return;
      observer.disconnect();
      demo.preload = 'metadata';
    }, {threshold: 0.25});
    visible.observe(demo);
  }
}
function onEntry() {
  if (started || document.hidden || location.hash === '#packs' || location.hash === '#ouvir') return;
  if (reduceMotion.matches) { hint.hidden = false; return; }
  playHero(true);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) release(false);
  else onEntry();
});
showPosition();
onEntry();

const choose = document.querySelector('#choose');
const selectedPack = () => document.querySelector('input[name="pack"]:checked').value;
function updateChoice() {
  choose.querySelector('span').textContent = 'Quero minhas figurinhas';
}
document.querySelectorAll('input[name="pack"]').forEach(radio => radio.addEventListener('change',updateChoice));
window.addEventListener('pageshow',updateChoice);
updateChoice();
choose.addEventListener('click', () => {
  const checkout = selectedPack() === 'full'
    ? 'https://link.syncpayments.com.br/aNzafv'
    : 'https://link.syncpayments.com.br/DCLQgD';
  window.location.assign(checkout);
});
