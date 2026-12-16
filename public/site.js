(() => {
  const buttons = Array.from(document.querySelectorAll(".chapter-btn"));
  const img = document.getElementById("showcase-img");
  const kicker = document.getElementById("detail-kicker");
  const title = document.getElementById("detail-title");
  const body = document.getElementById("detail-body");
  const tag1 = document.getElementById("detail-tag1");
  const tag2 = document.getElementById("detail-tag2");

  if (!buttons.length || !img) return;

  function activate(btn) {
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
      }, 120);
    }

    if (kicker) kicker.textContent = btn.dataset.kicker || "";
    if (title) title.textContent = btn.dataset.title || "";
    if (body) body.textContent = btn.dataset.body || "";
    if (tag1) tag1.textContent = btn.dataset.tag1 || "";
    if (tag2) tag2.textContent = btn.dataset.tag2 || "";
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => activate(btn));
  });
})();
