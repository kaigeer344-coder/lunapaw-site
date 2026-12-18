(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Cinema Hero Video Readiness
  const video = document.querySelector('.hero-video');
  if (video) {
    const showVideo = () => video.classList.add('is-ready');
    if (video.readyState >= 2) {
      showVideo();
    } else {
      video.addEventListener('loadeddata', showVideo, { once: true });
      video.addEventListener('canplay', showVideo, { once: true });
    }
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        /* Fallback warm eclipse radial glow remains visible if autoplay is restricted */
      });
    }
  }

  // 2. Interactive 3D Spring-Physics Card Wave
  const stage = document.getElementById('waveStage');
  const deck = document.getElementById('waveDeck');
  const cards = deck ? Array.from(deck.querySelectorAll('.wave-card')) : [];
  const counterEl = document.getElementById('waveCounter');
  const titleEl = document.getElementById('waveTitle');
  const metaEl = document.getElementById('waveMeta');

  let activeIndex = 0;

  const updateReadout = (idx) => {
    const card = cards[idx];
    if (!card) return;
    activeIndex = idx;
    if (counterEl) {
      counterEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    }
    if (titleEl) titleEl.textContent = card.dataset.title || '';
    if (metaEl) metaEl.textContent = card.dataset.meta || '';
  };

  if (cards.length > 0) {
    updateReadout(0);

    const springState = cards.map((_, i) => ({
      y: 0,
      vy: 0,
      rot: -22,
      vrot: 0,
      scale: 1,
      vscale: 0,
      targetY: i === 0 ? -12 : 0,
      targetRot: -22,
      targetScale: 1,
      z: i + 1,
    }));

    let rafId = null;
    let pointerActive = false;
    let pointerX = 0;

    const isDesktop = () => window.innerWidth >= 900 && !prefersReducedMotion;

    const setTargetsFromPointer = () => {
      if (!isDesktop()) return;
      let bestIdx = 0;
      let bestWeight = -1;

      cards.forEach((card, i) => {
        const rect = card.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        const dist = Math.abs(pointerX - center);
        const weight = pointerActive ? Math.exp(-(dist * dist) / (2 * 165 * 165)) : 0;

        if (weight > bestWeight) {
          bestWeight = weight;
          bestIdx = i;
        }

        springState[i].targetY = -66 * weight;
        springState[i].targetRot = -22 + 18 * weight;
        springState[i].targetScale = 1 + 0.14 * weight;
        springState[i].z = pointerActive ? Math.round(weight * 500) + i + 1 : i + 1;
      });

      if (pointerActive && bestWeight > 0.08) {
        updateReadout(bestIdx);
      }
    };

    const stepSpring = () => {
      if (!isDesktop()) {
        cards.forEach((c) => {
          c.style.transform = '';
          c.style.zIndex = '';
        });
        rafId = null;
        return;
      }

      const k = 210;
      const c = 22;
      const dt = 1 / 120;
      let moving = false;

      for (let step = 0; step < 2; step++) {
        for (let i = 0; i < springState.length; i++) {
          const s = springState[i];

          const ay = k * (s.targetY - s.y) - c * s.vy;
          s.vy += ay * dt;
          s.y += s.vy * dt;

          const arot = k * (s.targetRot - s.rot) - c * s.vrot;
          s.vrot += arot * dt;
          s.rot += s.vrot * dt;

          const ascale = k * (s.targetScale - s.scale) - c * s.vscale;
          s.vscale += ascale * dt;
          s.scale += s.vscale * dt;

          if (
            Math.abs(s.targetY - s.y) > 0.08 ||
            Math.abs(s.vy) > 0.08 ||
            Math.abs(s.targetRot - s.rot) > 0.05 ||
            Math.abs(s.targetScale - s.scale) > 0.002
          ) {
            moving = true;
          }
        }
      }

      cards.forEach((card, i) => {
        const s = springState[i];
        card.style.transform = `translate3d(0, ${s.y.toFixed(2)}px, 0) rotateY(${s.rot.toFixed(2)}deg) scale(${s.scale.toFixed(4)})`;
        card.style.zIndex = String(s.z);
      });

      if (moving) {
        rafId = requestAnimationFrame(stepSpring);
      } else {
        rafId = null;
      }
    };

    const triggerLoop = () => {
      if (!rafId && isDesktop()) {
        rafId = requestAnimationFrame(stepSpring);
      }
    };

    if (stage) {
      stage.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || !isDesktop()) return;
        pointerActive = true;
        pointerX = e.clientX;
        setTargetsFromPointer();
        triggerLoop();
      });

      stage.addEventListener('pointerleave', () => {
        pointerActive = false;
        springState.forEach((s, i) => {
          s.targetY = 0;
          s.targetRot = -22;
          s.targetScale = 1;
          s.z = i + 1;
        });
        triggerLoop();
      });
    }

    cards.forEach((card, i) => {
      card.addEventListener('focus', () => {
        updateReadout(i);
        if (isDesktop()) {
          const rect = card.getBoundingClientRect();
          pointerActive = true;
          pointerX = rect.left + rect.width / 2;
          setTargetsFromPointer();
          triggerLoop();
        }
      });
    });

    // Mobile horizontal scroll focus readout
    if (deck) {
      deck.addEventListener(
        'scroll',
        () => {
          if (window.innerWidth >= 900) return;
          const deckCenter = deck.getBoundingClientRect().left + deck.clientWidth / 2;
          let closestIdx = 0;
          let minDist = Infinity;
          cards.forEach((c, idx) => {
            const r = c.getBoundingClientRect();
            const d = Math.abs(r.left + r.width / 2 - deckCenter);
            if (d < minDist) {
              minDist = d;
              closestIdx = idx;
            }
          });
          updateReadout(closestIdx);
        },
        { passive: true }
      );
    }
  }

  // 3. Lightbox Card Inspector
  const modal = document.getElementById('cardModal');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalClose = document.getElementById('modalClose');
  const modalImg = document.getElementById('modalImage');
  const modalCounter = document.getElementById('modalCounter');
  const modalTitle = document.getElementById('modalTitle');
  const modalMeta = document.getElementById('modalMeta');
  const modalDesc = document.getElementById('modalDesc');
  const modalPrev = document.getElementById('modalPrev');
  const modalNext = document.getElementById('modalNext');

  let modalIndex = 0;

  const renderModal = (idx) => {
    const safeIdx = (idx + cards.length) % cards.length;
    modalIndex = safeIdx;
    const card = cards[safeIdx];
    const img = card.querySelector('img');
    if (modalImg && img) {
      modalImg.src = img.getAttribute('src') || '';
      modalImg.alt = img.getAttribute('alt') || '';
    }
    if (modalCounter) {
      modalCounter.textContent = `${String(safeIdx + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    }
    if (modalTitle) modalTitle.textContent = card.dataset.title || '';
    if (modalMeta) modalMeta.textContent = card.dataset.meta || '';
    if (modalDesc) modalDesc.textContent = card.dataset.desc || '';
    updateReadout(safeIdx);
  };

  const openModal = (idx) => {
    if (!modal || cards.length === 0) return;
    renderModal(idx);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modalClose?.focus();
  };

  const closeModal = () => {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    cards[modalIndex]?.focus();
  };

  cards.forEach((card, idx) => {
    card.addEventListener('click', () => openModal(idx));
  });

  modalClose?.addEventListener('click', closeModal);
  modalBackdrop?.addEventListener('click', closeModal);
  modalPrev?.addEventListener('click', () => renderModal(modalIndex - 1));
  modalNext?.addEventListener('click', () => renderModal(modalIndex + 1));

  document.addEventListener('keydown', (e) => {
    if (!modal || modal.hidden) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'ArrowLeft') renderModal(modalIndex - 1);
    if (e.key === 'ArrowRight') renderModal(modalIndex + 1);
  });

  // 4. Scroll-Linked Word-by-Word Manifesto Reveal
  const manifestoEl = document.getElementById('manifestoText');
  if (manifestoEl) {
    const rawWords = manifestoEl.textContent.trim().split(/\s+/);
    manifestoEl.textContent = '';
    const spans = rawWords.map((word, idx) => {
      const span = document.createElement('span');
      span.className = 'reveal-word';
      span.textContent = idx < rawWords.length - 1 ? `${word} ` : word;
      if (prefersReducedMotion) {
        span.style.opacity = '1';
      }
      manifestoEl.appendChild(span);
      return span;
    });

    if (!prefersReducedMotion) {
      let scrollTicking = false;
      const paintManifesto = () => {
        scrollTicking = false;
        const rect = manifestoEl.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const start = vh * 0.86;
        const end = vh * 0.24;
        const progress = Math.min(1, Math.max(0, (start - rect.top) / (start - end)));
        const count = spans.length;

        spans.forEach((span, idx) => {
          const wordPoint = idx / Math.max(1, count - 1);
          const local = Math.min(1, Math.max(0, (progress - wordPoint * 0.72) / 0.28));
          span.style.opacity = (0.18 + 0.82 * local).toFixed(3);
        });
      };

      const onScroll = () => {
        if (!scrollTicking) {
          scrollTicking = true;
          requestAnimationFrame(paintManifesto);
        }
      };

      paintManifesto();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
    }
  }
})();
