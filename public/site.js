(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  // 1. Living Starfield Canvas (Nocturnal atmosphere)
  const canvas = document.getElementById("starfield");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const stars = Array.from({ length: 78 }, (_, idx) => ({
      x: ((Math.sin(idx * 12.9898 + 1.7) * 43758.5453) % 1 + 1) % 1,
      y: ((Math.sin(idx * 78.233 + 3.1) * 24634.6345) % 1 + 1) % 1,
      r: 0.7 + ((idx * 7) % 12) / 10,
      speed: 0.55 + ((idx * 5) % 11) * 0.13,
      phase: idx * 0.7,
      tint: idx % 8 === 0 ? "244,214,140" : idx % 9 === 0 ? "98,204,169" : "244,239,227"
    }));

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drawStars(ts) {
      const t = (ts || 0) * 0.001;
      ctx.clearRect(0, 0, width, height);
      for (const s of stars) {
        const wave = reducedMotion ? 0.55 : 0.45 + 0.55 * Math.sin(t * s.speed + s.phase);
        const alpha = 0.14 + 0.62 * wave;
        ctx.fillStyle = `rgba(${s.tint}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reducedMotion) {
        requestAnimationFrame(drawStars);
      }
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });
    if (reducedMotion) {
      drawStars(0);
    } else {
      requestAnimationFrame(drawStars);
    }
  }

  // 2. Facet-Inspired 3D Cursor Tilt & Cursor Glow
  const phoneStage = document.getElementById("phone-stage-3d");
  const rootStyle = document.documentElement.style;
  if (!reducedMotion && finePointer) {
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;

    window.addEventListener(
      "pointermove",
      (e) => {
        rootStyle.setProperty("--mx", `${e.clientX}px`);
        rootStyle.setProperty("--my", `${e.clientY}px`);
        rootStyle.setProperty("--glow-opacity", "1");

        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        targetX = Math.max(-1, Math.min(1, nx));
        targetY = Math.max(-1, Math.min(1, ny));
      },
      { passive: true }
    );

    window.addEventListener("pointerleave", () => {
      targetX = 0;
      targetY = 0;
      rootStyle.setProperty("--glow-opacity", "0");
    });

    function tickTilt() {
      curX += (targetX - curX) * 0.085;
      curY += (targetY - curY) * 0.085;

      if (phoneStage) {
        phoneStage.style.setProperty("--ry", `${(curX * 8).toFixed(2)}deg`);
        phoneStage.style.setProperty("--rx", `${(-curY * 6).toFixed(2)}deg`);
        phoneStage.style.setProperty("--px", `${(curX * 14).toFixed(2)}px`);
        phoneStage.style.setProperty("--py", `${(curY * 10).toFixed(2)}px`);
      }
      requestAnimationFrame(tickTilt);
    }
    requestAnimationFrame(tickTilt);
  }

  // 3. Scroll-Triggered Staggered Reveals (Fail-Safe)
  const revealEls = Array.from(document.querySelectorAll(".reveal-up"));
  if (revealEls.length && "IntersectionObserver" in window && !reducedMotion) {
    document.documentElement.classList.add("js-reveal");
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-inview");
            obs.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((el) => obs.observe(el));
  }

  // 4. Count-Up Hero Metrics
  const countEls = Array.from(document.querySelectorAll("[data-count]"));
  if (!reducedMotion && countEls.length) {
    countEls.forEach((el) => {
      const target = Number(el.getAttribute("data-count") || "0");
      if (target <= 0) return;
      const start = performance.now();
      const dur = 950;
      function step(now) {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(target * eased));
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  // 5. Interactive 5-Chapter Showcase (with auto-cycle + user pause)
  const buttons = Array.from(document.querySelectorAll(".chapter-btn"));
  const img = document.getElementById("showcase-img");
  const kicker = document.getElementById("detail-kicker");
  const title = document.getElementById("detail-title");
  const body = document.getElementById("detail-body");
  const tag1 = document.getElementById("detail-tag1");
  const tag2 = document.getElementById("detail-tag2");

  if (buttons.length && img) {
    let activeIdx = 0;
    let timerId = null;

    function activate(btn, idx) {
      activeIdx = idx;
      buttons.forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });

      const nextSrc = btn.dataset.src;
      if (nextSrc && img.getAttribute("src") !== nextSrc) {
        img.classList.add("is-switching");
        window.setTimeout(() => {
          img.setAttribute("src", nextSrc);
          img.setAttribute("alt", btn.dataset.alt || "Lunapaw screen preview");
          img.classList.remove("is-switching");
        }, 140);
      }

      if (kicker) kicker.textContent = btn.dataset.kicker || "";
      if (title) title.textContent = btn.dataset.title || "";
      if (body) body.textContent = btn.dataset.body || "";
      if (tag1) tag1.textContent = btn.dataset.tag1 || "";
      if (tag2) tag2.textContent = btn.dataset.tag2 || "";
    }

    function scheduleNext() {
      if (reducedMotion) return;
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        const nextIdx = (activeIdx + 1) % buttons.length;
        activate(buttons[nextIdx], nextIdx);
        scheduleNext();
      }, 5200);
    }

    buttons.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        activate(btn, idx);
        scheduleNext();
      });
    });

    scheduleNext();
  }
})();
