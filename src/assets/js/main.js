(() => {
  const header = document.querySelector("[data-header]");
  const burger = document.querySelector("[data-burger]");
  const nav = document.querySelector("[data-nav]");
  const sticky = document.querySelector(".rdv-sticky");

  // En-tête compact + bouton RDV flottant après défilement
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 40);
    if (sticky) sticky.classList.toggle("is-visible", y > window.innerHeight * 0.6);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Menu mobile
  burger?.addEventListener("click", () => {
    const open = burger.getAttribute("aria-expanded") !== "true";
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    nav.classList.toggle("is-open", open);
    document.body.classList.toggle("nav-open", open);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("is-open")) burger.click();
  });

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const en = document.documentElement.lang === "en";

  // Badge « Ouvert maintenant » : horaires de site.config.json, heure de Paris, jours fériés exclus
  const badges = document.querySelectorAll("[data-open-status]");
  if (badges.length) {
    let hours = {};
    try { hours = JSON.parse(document.body.dataset.hours || "{}"); } catch {}
    const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const holidays = (y) => {
      // Pâques (algorithme de Meeus) → lundi de Pâques, Ascension, lundi de Pentecôte
      const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
      const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
      const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
      const easter = Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
      const iso = (t) => new Date(t).toISOString().slice(5, 10);
      return new Set(["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25", ...[1, 39, 50].map((n) => iso(easter + n * 864e5))]);
    };
    let paris;
    const parisNow = () => {
      paris ||= new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "long", hourCycle: "h23" });
      const p = Object.fromEntries(paris.formatToParts(new Date()).map((x) => [x.type, x.value]));
      return { y: +p.year, md: `${p.month}-${p.day}`, day: p.weekday, min: +p.hour * 60 + +p.minute };
    };
    const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
    const fmt = (t) => { const [h, m] = t.split(":").map(Number); return en ? `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "am" : "pm"}` : `${h} h${m ? String(m).padStart(2, "0") : ""}`; };
    const update = () => {
      if (!hours.days || !hours.opens) return;
      const now = parisNow();
      const isOpenDay = (dayName, y, md) => hours.days.includes(dayName) && !holidays(y).has(md);
      const opens = toMin(hours.opens), closes = toMin(hours.closes);
      let text, open = false;
      if (isOpenDay(now.day, now.y, now.md) && now.min >= opens && now.min < closes) {
        open = true;
        text = en ? `Open now · closes at ${fmt(hours.closes)}` : `Ouvert maintenant · ferme à ${fmt(hours.closes)}`;
      } else {
        // Prochaine ouverture (aujourd'hui plus tard, demain, ou jour ouvré suivant)
        const today = new Date(Date.UTC(now.y, +now.md.slice(0, 2) - 1, +now.md.slice(3)));
        for (let n = 0; n < 15; n++) {
          const d = new Date(today.getTime() + n * 864e5);
          const name = DAYS[d.getUTCDay()], md = d.toISOString().slice(5, 10);
          if (!isOpenDay(name, d.getUTCFullYear(), md) || (n === 0 && now.min >= opens)) continue;
          const when = n === 0 ? (en ? "today" : "aujourd'hui") : n === 1 ? (en ? "tomorrow" : "demain") : new Intl.DateTimeFormat(en ? "en-GB" : "fr-FR", { weekday: "long", timeZone: "UTC" }).format(d);
          text = en ? `Closed · opens ${when} at ${fmt(hours.opens)}` : `Fermé · ouvre ${when} à ${fmt(hours.opens)}`;
          break;
        }
      }
      if (!text) return;
      badges.forEach((b) => { b.textContent = text; b.classList.toggle("is-open", open); b.hidden = false; });
    };
    // Hors du chemin critique : le formatage horaire (Intl) est coûteux au premier appel
    const later = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    later(() => { update(); setInterval(update, 60000); });
  }

  // Accueil : diaporama des photos du cabinet (fondu + léger zoom), chargé après la page
  const slideHost = document.querySelector("[data-slides]");
  if (slideHost && !calm) {
    window.addEventListener("load", () => {
      const srcs = slideHost.dataset.slides.split("|");
      const wide = window.innerWidth > 800 ? 1800 : 800;
      const loads = srcs.map((src) => new Promise((ok) => {
        const img = new Image();
        img.alt = "";
        img.decoding = "async";
        img.onload = img.onerror = () => ok(img);
        img.src = src.replace(/\.jpg$/, `-${wide}.webp`);
        slideHost.appendChild(img);
      }));
      Promise.all(loads).then(() => slideHost.classList.add("is-slideshow"));
    }, { once: true });
  }

  // Dent 3D de l'accueil : 36 vues détourées de la vidéo du logo (un tour complet).
  // Elle apparaît à partir de « Notre approche », passe d'un point d'ancrage à l'autre
  // ([data-dent-spot]) derrière les textes, et tourne au rythme du défilement.
  const spots = [...document.querySelectorAll("[data-dent-spot]")];
  if (spots.length && window.innerWidth >= 900) {
    const N = 36, frames = new Array(N);
    const cv = document.createElement("canvas");
    cv.className = "dent-flottante";
    cv.setAttribute("aria-hidden", "true");
    const ctx = cv.getContext("2d");
    const H = 200, W = Math.round(H * 329 / 320), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    let marks = [], loaded = false, queued = false, last = -1;
    const layout = () => {
      const sy = window.scrollY, vw = window.innerWidth;
      marks = spots.map((el) => {
        const r = el.getBoundingClientRect();
        return { y: r.top + sy + r.height / 2, x: parseFloat(el.dataset.dentX || "0.85") * vw };
      });
    };
    const load = () => {
      loaded = true;
      document.body.appendChild(cv);
      for (let i = 0; i < N; i++) {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => { frames[i] = img; if (i === 0 || last === -1) draw(); };
        img.src = `/assets/img/dent-rotation/${String(i).padStart(2, "0")}.webp`;
      }
    };
    const ease = (t) => t * t * (3 - 2 * t);
    const draw = () => {
      queued = false;
      const sy = window.scrollY, vh = window.innerHeight, mid = sy + vh * 0.45;
      const first = marks[0], lastMark = marks[marks.length - 1];
      if (!loaded && mid > first.y - vh * 1.4) load();
      if (!loaded) return;
      let i = 0;
      while (i < marks.length - 2 && mid > marks[i + 1].y) i++;
      const a = marks[i], b = marks[Math.min(i + 1, marks.length - 1)];
      const t = b === a ? 0 : ease(Math.min(1, Math.max(0, (mid - a.y) / (b.y - a.y))));
      const x = a.x + (b.x - a.x) * t - W / 2, y = a.y + (b.y - a.y) * t - sy - H / 2;
      // apparition à l'approche du premier ancrage, effacement après le dernier
      const fadeIn = Math.min(1, Math.max(0, (mid - (first.y - vh * 0.55)) / (vh * 0.35)));
      const fadeOut = Math.max(0, 1 - Math.max(0, mid - lastMark.y) / (vh * 0.5));
      cv.style.opacity = String(0.9 * fadeIn * fadeOut); // jamais tout à fait opaque : elle se fond dans la page
      cv.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      // un tour complet tous les 1 600 px défilés
      const f = calm ? 0 : ((Math.floor(sy / (1600 / N)) % N) + N) % N;
      if (f !== last && frames[f]) {
        last = f;
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.drawImage(frames[f], 0, 0, cv.width, cv.height);
      }
    };
    const request = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    layout();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", () => { layout(); request(); });
    new ResizeObserver(() => { layout(); request(); }).observe(document.body);
    request();
  }

  // Formulaires (contact / demande de rendez-vous) → /api/contact (Cloudflare Pages Function + R2)
  document.querySelectorAll("form[data-form]").forEach((form) => {
    const status = form.querySelector(".form-status");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = form.querySelector("button[type=submit]");
      // Champs obligatoires manquants : on le dit clairement et on montre le champ
      if (!form.checkValidity()) {
        status.className = "form-status err";
        const consent = form.querySelector("input[name=consentement]");
        status.textContent = consent && !consent.checked
          ? "Merci de cocher la case d'accord pour l'utilisation de vos données."
          : "Merci de remplir les champs obligatoires (nom, prénom, e-mail valide" + (form.dataset.form === "rendez-vous" ? ", téléphone" : ", message") + ").";
        form.reportValidity();
        return;
      }
      status.className = "form-status";
      status.textContent = "Envoi en cours…";
      btn.disabled = true;
      try {
        const data = Object.fromEntries(new FormData(form).entries());
        data.type = form.dataset.form;
        data.page = location.pathname;
        const res = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) throw new Error(json.error || "Erreur");
        form.reset();
        status.classList.add("ok");
        status.textContent = "Merci, votre message a bien été transmis. Le secrétariat vous recontactera rapidement.";
      } catch (err) {
        status.classList.add("err");
        status.textContent = "L'envoi n'a pas abouti. Merci de réessayer dans un instant ou de nous contacter par téléphone.";
      } finally {
        btn.disabled = false;
      }
    });
  });
  // Vidéos YouTube : le lecteur n'est chargé qu'au clic (youtube-nocookie.com)
  document.querySelectorAll("[data-yt]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const frame = document.createElement("iframe");
      frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.yt}?autoplay=1&rel=0`;
      frame.title = link.dataset.ytTitle || "Vidéo YouTube";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      link.replaceWith(frame);
      frame.focus();
    });
  });
})();
