/* Lightweight StatPaglu interactions inspired by modern component libraries.
 * No new runtime dependencies; graceful fallback for touch and reduced-motion users.
 */
(() => {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function enhanceCards() {
    const cards = document.querySelectorAll('.build-card');
    cards.forEach((card, index) => {
      card.style.setProperty('--card-order', String(Math.min(index, 8)));
      card.dataset.tilt = finePointer && !reduceMotion ? 'on' : 'off';
      if (card.dataset.polished === 'true') return;
      card.dataset.polished = 'true';
      if (!finePointer || reduceMotion) return;
      let frame = 0;
      card.addEventListener('pointermove', (event) => {
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        card.style.setProperty('--pointer-x', (x / rect.width * 100) + '%');
        card.style.setProperty('--pointer-y', (y / rect.height * 100) + '%');
        if (frame) cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          const rx = ((y / rect.height) - .5) * -2.2;
          const ry = ((x / rect.width) - .5) * 2.2;
          card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-3px)';
        });
      }, { passive: true });
      card.addEventListener('pointerleave', () => {
        if (frame) cancelAnimationFrame(frame);
        card.style.transform = '';
      }, { passive: true });
    });
  }


  function trackGlassPointer() {
    if (!finePointer || reduceMotion) return;
    const selector = '.build-card,.profile-panel,.support-panel,.compare-panel,.key-stats,.detail-stat,.artifact-detail-card,.modal-content,.ost-player,.seo-intro,.voice-line,.advisor-section';
    let frame = 0, latest = null;
    document.addEventListener('pointermove', (event) => {
      latest = event;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const target = latest && latest.target && latest.target.closest ? latest.target.closest(selector) : null;
        if (!target) return;
        const rect = target.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        target.style.setProperty('--glass-x', ((latest.clientX - rect.left) / rect.width * 100).toFixed(1) + '%');
        target.style.setProperty('--glass-y', ((latest.clientY - rect.top) / rect.height * 100).toFixed(1) + '%');
      });
    }, { passive: true });
  }

  function addLoadingFeedback() {
    const form = document.querySelector('#uidForm');
    const button = form?.querySelector('button[type="submit"]');
    if (!form || !button || form.dataset.loadingPolished) return;
    form.dataset.loadingPolished = 'true';
    form.addEventListener('submit', () => {
      const input = form.querySelector('input');
      if (!input || !/^\d{9,10}$/.test(input.value.trim())) return;
      button.setAttribute('aria-busy', 'true');
      button.dataset.originalLabel = button.childNodes[0]?.textContent?.trim() || 'LOAD PROFILE';
      const label = button.childNodes[0];
      if (label) label.textContent = 'LOADING PROFILE ';
      window.setTimeout(() => {
        button.removeAttribute('aria-busy');
        if (label && button.isConnected) label.textContent = button.dataset.originalLabel || 'LOAD PROFILE';
      }, 12000);
    });
  }


  
  // Presentation-only: dock Teyvat Radio after its original hero position scrolls away.
  function dockTeyvatRadio() {
    const player = document.querySelector('.ost-player');
    if (!player || player.dataset.dockReady) return;
    player.dataset.dockReady = 'true';
    const placeholder = document.createElement('div');
    placeholder.className = 'ost-player-placeholder';
    placeholder.hidden = true;
    player.after(placeholder);
    let docked = false;
    const sync = () => {
      const threshold = player.dataset.originalTop
        ? Number(player.dataset.originalTop)
        : player.getBoundingClientRect().top + window.scrollY + player.offsetHeight + 24;
      player.dataset.originalTop = String(threshold);
      const shouldDock = window.scrollY > threshold;
      if (shouldDock === docked) return;
      docked = shouldDock;
      if (docked) {
        placeholder.style.height = player.offsetHeight + 'px';
        placeholder.hidden = false;
        player.classList.add('is-docked');
      } else {
        player.classList.remove('is-docked');
        placeholder.hidden = true;
        placeholder.style.height = '0px';
      }
    };
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', () => {
      if (docked) placeholder.style.height = player.offsetHeight + 'px';
      sync();
    }, { passive: true });
    sync();
  }

  function observeRoster() {
    const roster = document.querySelector('#roster');
    if (!roster || !('MutationObserver' in window)) return;
    const observer = new MutationObserver(() => enhanceCards());
    observer.observe(roster, { childList: true, subtree: true });
    enhanceCards();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { observeRoster(); addLoadingFeedback(); trackGlassPointer(); dockTeyvatRadio(); });
  } else {
    observeRoster();
    addLoadingFeedback();
    trackGlassPointer();
    dockTeyvatRadio();
  }
})();
