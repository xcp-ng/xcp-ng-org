document.documentElement.classList.add("js");
/* ---------- nav scroll + mobile menu ---------- */
const nav = document.getElementById("nav");
addEventListener(
  "scroll",
  () => nav.classList.toggle("scrolled", scrollY > 8),
  { passive: true },
);
const burger = document.getElementById("burger"),
  mmenu = document.getElementById("mmenu");
burger.addEventListener("click", () => {
  const o = mmenu.classList.toggle("open");
  burger.setAttribute("aria-expanded", o);
});
mmenu.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    mmenu.classList.remove("open");
    burger.setAttribute("aria-expanded", false);
  }),
);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && mmenu.classList.contains("open")) {
    mmenu.classList.remove("open");
    burger.setAttribute("aria-expanded", false);
    burger.focus();
  }
});
// same breakpoint as the desktop nav in style.css
matchMedia("(min-width:1000px)").addEventListener("change", (e) => {
  if (e.matches) {
    mmenu.classList.remove("open");
    burger.setAttribute("aria-expanded", false);
  }
});

/* ---------- scroll reveal ---------- */
const io = new IntersectionObserver(
  (es) => {
    es.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    });
  },
  { threshold: 0.08, rootMargin: "0px 0px -32px 0px" },
);
function initReveal() {
  document.querySelectorAll(".reveal").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight * 0.95) {
      el.classList.add("in");
    } else {
      io.observe(el);
    }
  });
}
initReveal();
/* safety net: never leave content hidden */
setTimeout(
  () =>
    document.querySelectorAll(".reveal:not(.in)").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight) el.classList.add("in");
    }),
  1200,
);

/* ---------- counters ---------- */
function animateCount(el) {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const target = parseFloat(el.dataset.count),
    dec = parseInt(el.dataset.dec || "0", 10);
  const dur = 1400,
    t0 = performance.now();
  function step(t) {
    const p = Math.min((t - t0) / dur, 1),
      e = 1 - Math.pow(1 - p, 3),
      v = target * e;
    el.textContent = dec
      ? v.toFixed(dec)
      : Math.round(v).toLocaleString("en-US");
    if (p < 1) requestAnimationFrame(step);
    else
      el.textContent = dec
        ? target.toFixed(dec)
        : target.toLocaleString("en-US");
  }
  requestAnimationFrame(step);
}
const cio = new IntersectionObserver(
  (es) => {
    es.forEach((e) => {
      if (e.isIntersecting) {
        animateCount(e.target);
        cio.unobserve(e.target);
      }
    });
  },
  { threshold: 0.6 },
);
document.querySelectorAll("[data-count]").forEach((el) => cio.observe(el));

/* ---------- terminal typing ---------- */
const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
const term = document.getElementById("term");
const ISO = "xcp-ng-8.3.0-20260806.iso";
const seq = [
  {
    t: "cmd",
    p: "$ ",
    s: `wget https://mirrors.xcp-ng.org/isos/8.3/${ISO}`,
  },
  { t: "cmd", p: "$ ", s: `sha256sum ${ISO}` },
  {
    t: "out",
    p: "",
    s: `1d06e2d88a0fbf9a38384aa46637fd5d1ad568ba0df7ab3ed95fb047655f22e6  ${ISO}`,
    cls: "ok",
  },
  { t: "cmd", p: "$ ", s: `dd if=${ISO} of=/dev/sdX bs=8M oflag=direct` },
];
const copyText = seq
  .filter((l) => l.t === "cmd")
  .map((l) => l.s)
  .join("\n");

function lineEl(prefix, clsExtra) {
  const d = document.createElement("div");
  d.className = "ln";
  if (prefix) {
    const sp = document.createElement("span");
    sp.className = "pr";
    sp.textContent = prefix;
    d.appendChild(sp);
  }
  const body = document.createElement("span");
  body.className = clsExtra || "cmd";
  d.appendChild(body);
  term.appendChild(d);
  return body;
}
function renderInstant() {
  term.innerHTML = "";
  seq.forEach((l) => {
    const b = lineEl(l.p, l.cls || (l.t === "cmd" ? "cmd" : "out"));
    b.textContent = l.s;
  });
}
function runTyping() {
  term.innerHTML = "";
  let li = 0;
  function nextLine() {
    if (li >= seq.length) {
      const c = document.createElement("span");
      c.className = "term-cursor";
      const last = lineEl("$ ");
      last.parentElement.appendChild(c);
      return;
    }
    const l = seq[li];
    const body = lineEl(l.p, l.cls || (l.t === "cmd" ? "cmd" : "out"));
    if (l.t === "out") {
      body.textContent = l.s;
      li++;
      setTimeout(nextLine, 260);
      return;
    }
    let ci = 0;
    (function typeChar() {
      if (ci <= l.s.length) {
        body.textContent = l.s.slice(0, ci);
        ci++;
        setTimeout(typeChar, 18 + Math.random() * 22);
      } else {
        li++;
        setTimeout(nextLine, 300);
      }
    })();
  }
  nextLine();
}
// the terminal only exists on the home page
if (term && reduce) {
  renderInstant();
} else if (term) {
  const tio = new IntersectionObserver(
    (es) => {
      es.forEach((e) => {
        if (e.isIntersecting) {
          runTyping();
          tio.unobserve(e.target);
        }
      });
    },
    { threshold: 0.35 },
  );
  tio.observe(term);
}

/* ---------- copy ---------- */
function bindCopy(buttonId, labelId, text) {
  const button = document.getElementById(buttonId);
  if (!button) return;
  const label = document.getElementById(labelId);
  const terminal = button.closest(".term");
  const body = terminal.querySelector(".term-body");
  let resetTimer;
  button.addEventListener("click", async () => {
    clearTimeout(resetTimer);
    try {
      await navigator.clipboard.writeText(text);
      terminal.querySelector(".copy-fallback")?.remove();
      body.hidden = false;
      label.textContent = "copied!";
    } catch (e) {
      // Select only executable commands, without prompts or sample output.
      // A textarea also supports the native Copy action on touch devices.
      let fallback = terminal.querySelector(".copy-fallback");
      if (!fallback) {
        fallback = document.createElement("div");
        fallback.className = "term-body copy-fallback";
        const hint = document.createElement("p");
        hint.id = `${buttonId}-copy-help`;
        hint.textContent = "Commands selected. Press Ctrl+C / ⌘C, or use your device’s Copy action.";
        const selection = document.createElement("textarea");
        selection.className = "copy-selection";
        selection.readOnly = true;
        selection.spellcheck = false;
        selection.wrap = "off";
        selection.rows = text.split("\n").length;
        selection.value = text;
        selection.setAttribute("aria-label", "Commands to copy");
        selection.setAttribute("aria-describedby", hint.id);
        fallback.append(hint, selection);
        terminal.append(fallback);
      }
      body.hidden = true;
      const selection = fallback.querySelector("textarea");
      selection.focus({ preventScroll: true });
      selection.select();
      label.textContent = "selected";
    }
    resetTimer = setTimeout(() => (label.textContent = "copy"), 1600);
  });
}
bindCopy("copyBtn", "copyLbl", copyText);

/* ---------- bitfield (canvas) ----------
   Streams of 0/1 enter from the top-right edges and drift to the bottom-left,
   like space rushing past a rocket heading up and to the right (same tilt as the logo). */
(function () {
  const canvas = document.getElementById("bitfield");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduceMotion = matchMedia("(prefers-reduced-motion:reduce)").matches;

  // rocket axis tilt, measured from the vertical on the logo
  const ROCKET_ANGLE = (38 * Math.PI) / 180;
  // unit vector of travel, opposite to the rocket heading: towards bottom-left
  const DX = -Math.sin(ROCKET_ANGLE);
  const DY = Math.cos(ROCKET_ANGLE);
  const FONT = 'ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace';
  const WHITE = "255,255,255";
  // opacity left when a bit reaches the bottom-left edge
  const END_ALPHA = 0.03;

  let trails = [];
  let dpr = 1;
  let w = 0,
    h = 0;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }
  function bit() {
    return Math.random() < 0.5 ? "0" : "1";
  }

  // z = depth (0 far, 1 near): drives size, speed and brightness for parallax
  function makeTrail(onEdge) {
    const z = Math.pow(Math.random(), 1.6);
    const size = 9 + z * 9;
    const len = 2 + Math.floor(Math.random() * 6);
    const t = {
      x: 0,
      y: 0,
      z,
      size,
      gap: size * 1.15,
      speed: 35 + z * 170,
      alpha: 0.4 + z * 0.6,
      chars: Array.from({ length: len }, bit),
    };
    placeTrail(t, onEdge);
    return t;
  }

  function placeTrail(t, onEdge) {
    if (!onEdge) {
      t.x = rand(0, w);
      t.y = rand(0, h);
      return;
    }
    // spawn just outside the top or right edge, weighted by how much flow
    // crosses each edge at this angle so density stays even
    const margin = t.chars.length * t.gap + 10;
    const topFlow = w * DY;
    const r = rand(0, topFlow - h * DX);
    if (r < topFlow) {
      t.x = r / DY - DX * margin * 0.5;
      t.y = -margin * 0.5;
    } else {
      t.x = w + margin * 0.5;
      t.y = (r - topFlow) / -DX - DY * margin * 0.5;
    }
  }

  // position along the travel axis: 0 at the top-right corner, 1 at the bottom-left one
  function progress(x, y) {
    const p0 = w * DX;
    const p1 = h * DY;
    return (x * DX + y * DY - p0) / (p1 - p0);
  }

  function makeTrails() {
    const count = Math.min(70, Math.round((w * h) / 22000));
    trails = Array.from({ length: count }, () => makeTrail(false));
  }

  function resize() {
    w = innerWidth;
    h = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeTrails();
    if (reduceMotion) draw();
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const t of trails) {
      ctx.font = `${t.size.toFixed(1)}px ${FONT}`;
      for (let i = 0; i < t.chars.length; i++) {
        // the head leads, the tail stretches back towards the top-right
        const x = t.x - DX * t.gap * i;
        const y = t.y - DY * t.gap * i;
        // full opacity where the bits enter (top-right), almost gone at the bottom-left edge
        const d = Math.min(1, Math.max(0, progress(x, y)));
        const fade = 1 - (1 - END_ALPHA) * d;
        const a = t.alpha * fade * (1 - i / t.chars.length);
        if (a <= 0.01) continue;
        ctx.fillStyle = `rgba(${WHITE},${a.toFixed(3)})`;
        ctx.fillText(t.chars[i], x, y);
      }
    }
  }

  function step(dtSeconds) {
    for (const t of trails) {
      t.x += DX * t.speed * dtSeconds;
      t.y += DY * t.speed * dtSeconds;
      // now and then a fresh bit enters at the head and the others shift down the trail
      if (Math.random() < 0.08) {
        t.chars.pop();
        t.chars.unshift(bit());
      }
      const tail = t.chars.length * t.gap + 10;
      if (t.x < -tail || t.y > h + tail) placeTrail(t, true);
    }
  }
  // cap redraws at 30fps regardless of display refresh rate
  const FRAME_INTERVAL = 1000 / 30;
  let raf = null;
  let lastT = null;
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (lastT == null) lastT = t;
    const elapsed = t - lastT;
    if (elapsed < FRAME_INTERVAL) return;
    const dt = Math.min(elapsed / 1000, 0.1);
    lastT = t - (elapsed % FRAME_INTERVAL);
    step(dt);
    draw();
  }

  let resizeTimer;
  addEventListener(
    "resize",
    () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    },
    { passive: true },
  );

  if (!reduceMotion) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = null;
        lastT = null;
      } else if (!raf) {
        raf = requestAnimationFrame(loop);
      }
    });
  }

  resize();
  if (!reduceMotion) raf = requestAnimationFrame(loop);
})();

/* ---------- modals ---------- */
document.querySelectorAll(".modal").forEach((modal) => {
  const id = modal.id;
  const openers = document.querySelectorAll(`[data-modal-open="${id}"]`);
  const closers = modal.querySelectorAll(`[data-modal-close="${id}"]`);
  let lastFocused = null;
  let previousOverflow = "";
  const inertStates = new Map();

  function open(opener = document.activeElement) {
    if (modal.classList.contains("is-open")) return;
    lastFocused = opener;
    previousOverflow = document.body.style.overflow;
    for (const sibling of document.body.children) {
      if (sibling === modal) continue;
      inertStates.set(sibling, sibling.inert);
      sibling.inert = true;
    }
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
    modal.querySelector(".modal-close").focus();
  }
  function close() {
    if (!modal.classList.contains("is-open") && location.hash !== "#" + id)
      return;
    modal.classList.remove("is-open");
    document.body.style.overflow = previousOverflow;
    inertStates.forEach((inert, element) => (element.inert = inert));
    inertStates.clear();
    if (location.hash === "#" + id) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    if (lastFocused?.isConnected) lastFocused.focus({ preventScroll: true });
  }

  openers.forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      history.pushState(null, "", "#" + id);
      open(el);
    }),
  );
  closers.forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      close();
    }),
  );
  addEventListener("keydown", (e) => {
    if (!modal.classList.contains("is-open")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      const focusable = [...modal.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
        .filter((element) => element.tabIndex >= 0 && !element.disabled && element.getClientRects().length);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  addEventListener("hashchange", () => {
    if (location.hash === "#" + id) open();
    else close();
  });
  if (location.hash === "#" + id) open();
});

/* ---------- getting started tabs ---------- */
(function () {
  const tabs = document.getElementById("install-tabs");
  if (!tabs) return;
  const buttons = [...tabs.querySelectorAll(".tab-btn")];
  const panels = [...tabs.querySelectorAll(".tab-panel")];
  const names = buttons.map((b) => b.dataset.tab);
  const strip = tabs.querySelector('[role="tablist"]');
  const panelContainer = tabs.querySelector(".tab-panels");
  const desktop = matchMedia("(min-width:1000px)");

  function sizePanels() {
    if (!desktop.matches) {
      panelContainer.style.removeProperty("--tab-height");
      return;
    }
    // Measure natural heights without exposing inactive panels or changing focus.
    // Shorter screens keep their compact, content-driven mobile layout.
    let height = 0;
    panels.forEach((panel) => {
      if (panel.hidden) panel.setAttribute("data-measuring", "");
      height = Math.max(height, Math.ceil(panel.getBoundingClientRect().height));
      panel.removeAttribute("data-measuring");
    });
    panelContainer.style.setProperty("--tab-height", `${height}px`);
  }
  new ResizeObserver(sizePanels).observe(tabs);
  document.fonts.ready.then(sizePanels);

  function revealTab(button) {
    // Scroll only the tab strip, without moving the page or keyboard focus.
    const tabRect = button.getBoundingClientRect();
    const stripRect = strip.getBoundingClientRect();
    if (tabRect.left < stripRect.left)
      strip.scrollLeft += tabRect.left - stripRect.left;
    else if (tabRect.right > stripRect.right)
      strip.scrollLeft += tabRect.right - stripRect.right;
  }

  new ResizeObserver(() => {
    const active = buttons.find((b) => b.classList.contains("is-active"));
    if (active) revealTab(active);
  }).observe(strip);

  function activate(name, { scroll = false } = {}) {
    if (!names.includes(name)) return;
    buttons.forEach((b) => {
      const active = b.dataset.tab === name;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
      b.tabIndex = active ? 0 : -1;
      if (active) revealTab(b);
    });
    let target = null;
    panels.forEach((p) => {
      const active = p.dataset.tabPanel === name;
      p.classList.toggle("is-active", active);
      p.hidden = !active;
      if (active) target = p;
    });
    sizePanels();
    if (scroll && target) target.scrollIntoView({ block: "start" });
  }

  buttons.forEach((b) =>
    b.addEventListener("click", () => {
      activate(b.dataset.tab);
      history.replaceState(null, "", "#install-" + b.dataset.tab);
    }),
  );

  strip.addEventListener("keydown", (e) => {
    const index = buttons.indexOf(document.activeElement);
    if (index < 0) return;
    let next;
    if (e.key === "ArrowRight") next = (index + 1) % buttons.length;
    else if (e.key === "ArrowLeft")
      next = (index + buttons.length - 1) % buttons.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = buttons.length - 1;
    else return;
    e.preventDefault();
    buttons[next].focus({ preventScroll: true });
    buttons[next].click();
  });

  function fromHash() {
    const m = /^#install-(\w+)/.exec(location.hash);
    return m && names.includes(m[1]) ? m[1] : null;
  }
  const initial = fromHash();
  if (initial) activate(initial, { scroll: true });
  addEventListener("hashchange", () => {
    const name = fromHash();
    if (name) activate(name, { scroll: true });
  });
})();

/* ---------- live mirror map (embedded iframe) ----------
   The map streams live data and its server caps simultaneous streams, so the iframe
   only gets its src when the section nears the screen, and gives its stream back
   when the tab stays hidden for a minute. */
(function () {
  const frame = document.querySelector(".live-map iframe[data-src]");
  if (!frame) return;
  const HIDDEN_DELAY = 60000;
  let loaded = false;
  let hiddenTimer;

  function load() {
    if (loaded) return;
    frame.src = frame.dataset.src;
    loaded = true;
  }
  // removing the src attribute does not stop the page in every browser: navigate away
  function unload() {
    frame.src = "about:blank";
    loaded = false;
  }

  // set once the section has neared the screen, so a returning tab reloads the map
  let wanted = false;
  new IntersectionObserver(
    (es) => {
      if (es.some((e) => e.isIntersecting)) {
        wanted = true;
        if (!document.hidden) load();
      }
    },
    { rootMargin: "300px 0px" },
  ).observe(frame);

  document.addEventListener("visibilitychange", () => {
    clearTimeout(hiddenTimer);
    if (document.hidden) {
      if (loaded) hiddenTimer = setTimeout(unload, HIDDEN_DELAY);
    } else if (wanted) {
      load();
    }
  });
})();
