// O site é uma única página de produto. Hash, vídeo e escolha de pack não são novas visitas.
// Somente a SyncPay registra a geração do Pix e a compra aprovada.
(() => {
  'use strict';
  const pixel = '814178168360082';
  const preference = 'fca.ads.v1';
  const panel = document.getElementById('fca-consent');
  const change = document.getElementById('fca-privacy');
  if (!panel || !change || panel.dataset.ready) return;
  panel.dataset.ready = '1';
  const details = panel.querySelector('details');
  const actions = Array.from(document.querySelectorAll('.cta'));
  function positionNotice() {
    if (panel.hidden) return;
    const box = panel.getBoundingClientRect();
    const edge = window.innerHeight - box.height - 22;
    panel.classList.toggle('dock-top', actions.some(action => {
      const rect = action.getBoundingClientRect();
      return rect.left < box.right && rect.right > box.left &&
        rect.bottom > edge && rect.top < window.innerHeight;
    }));
  }
  window.addEventListener('scroll', positionNotice, {passive:true});
  window.addEventListener('resize', positionNotice);
  window.addEventListener('load', positionNotice);
  details.addEventListener('toggle', positionNotice);

  let sent = false;
  let choice;
  try { choice = localStorage.getItem(preference); } catch {}
  if (navigator.globalPrivacyControl === true) choice = 'no';

  function measure() {
    if (choice !== 'yes' || document.visibilityState !== 'visible') return;
    if (sent) return;
    sent = true;
    if (!window.fbq) {
      const fbq = window.fbq = function () {
        if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
        else fbq.queue.push(arguments);
      };
      if (!window._fbq) window._fbq = fbq;
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = '2.0';
      fbq.queue = [];
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    }
    const fbq = window.fbq;
    fbq('set', 'autoConfig', false, pixel);
    fbq('init', pixel);
    fbq('trackSingle', pixel, 'PageView');
    fbq('trackSingle', pixel, 'ViewContent', {
      content_name: 'Figurinhas com áudio do Wesley Alemão',
      content_category: 'FCA',
      content_ids: ['fca-wesley-alemao'],
      content_type: 'product_group'
    });
  }

  // O clique final é a passagem para o checkout. Não contar a abertura da seção #packs.
  let lastCheckout = -Infinity;
  const checkout = document.getElementById('choose');
  checkout?.addEventListener('click', () => {
    if (choice !== 'yes' || !sent || !window.fbq || document.visibilityState !== 'visible') return;
    const now = performance.now();
    if (now - lastCheckout < 2500) return;
    lastCheckout = now;
    window.fbq('trackSingle', pixel, 'InitiateCheckout', {
      content_name: 'Figurinhas com áudio do Wesley Alemão',
      content_category: 'FCA',
      content_ids: ['fca-wesley-alemao'],
      content_type: 'product_group',
      num_items: 1
    });
  }, {capture:true});

  function apply(value, remember) {
    if (navigator.globalPrivacyControl === true) value = 'no';
    choice = value;
    if (remember) {
      try { localStorage.setItem(preference, value); } catch {}
    }
    panel.hidden = choice === 'yes' || choice === 'no';
    details.open = false;
    change.setAttribute('aria-expanded', String(!panel.hidden));
    positionNotice();
    if (remember) change.focus({preventScroll:true});
    if (choice !== 'yes') {
      if (sent && window.fbq) window.fbq('consent', 'revoke');
      for (const key of ['_fbp', '_fbc']) {
        document.cookie = key + '=;Max-Age=0;Path=/;SameSite=Lax';
        document.cookie = key + '=;Max-Age=0;Path=/;Domain=' + location.hostname + ';SameSite=Lax';
      }
      return;
    }
    if (sent && window.fbq) window.fbq('consent', 'grant');
    measure();
  }

  for (const button of panel.querySelectorAll('[data-ads]')) {
    button.addEventListener('click', () => apply(button.dataset.ads, true));
  }
  change.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    details.open = false;
    change.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) {
      positionNotice();
      panel.querySelector('summary').focus({preventScroll:true});
    }
  });
  document.addEventListener('visibilitychange', measure);
  window.addEventListener('storage', event => {
    if (event.key === preference || event.key === null) apply(event.newValue, false);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      try { apply(localStorage.getItem(preference), false); } catch {}
    }
  });
  if (navigator.globalPrivacyControl === true) {
    change.textContent = 'Cookies de anúncios desativados pelo navegador';
    change.disabled = true;
  }
  apply(choice, false);
})();
