/* =====================================================================
   Compétences : constellation de logos en orbite
   Construite à partir des étiquettes (.skill-tag) de chaque pilier :
   un anneau incliné par pilier, les logos tournent autour d'un cœur.
   Survol / focus / toucher : le logo grossit, la rotation s'arrête,
   une bulle affiche le nom et la catégorie, le pilier s'allume.
   ===================================================================== */
(function () {
    "use strict";

    var section = document.getElementById("skills");
    if (!section) return;
    var grid = section.querySelector(".skills-pillars-grid");
    var pillars = grid ? [].slice.call(grid.querySelectorAll(".skill-pillar-card")) : [];
    if (!pillars.length) return;

    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

    // ---------- Construction ----------
    var stage = document.createElement("div");
    stage.className = "skills-orbit padd-15";
    stage.innerHTML =
        '<div class="orbit-stage">' +
        '<svg class="orbit-rings" aria-hidden="true"></svg>' +
        '<div class="orbit-core" aria-hidden="true"><i class="fas fa-code"></i></div>' +
        '<div class="orbit-tip" role="status" aria-live="polite"></div>' +
        "</div>";
    grid.parentNode.insertBefore(stage, grid);
    var box = stage.querySelector(".orbit-stage");
    var svg = stage.querySelector(".orbit-rings");
    var tip = stage.querySelector(".orbit-tip");

    // Petites étoiles qui scintillent
    for (var s = 0; s < 26; s++) {
        var st = document.createElement("span");
        st.className = "orbit-star";
        st.style.left = (Math.random() * 100).toFixed(1) + "%";
        st.style.top = (Math.random() * 100).toFixed(1) + "%";
        st.style.animationDelay = (Math.random() * 4).toFixed(2) + "s";
        box.appendChild(st);
    }

    var COS_T = 0.47;                        // aplatissement des anneaux (recalculé selon la hauteur)
    var RADII = [0.2, 0.28, 0.36, 0.44];     // rayon de chaque anneau (part de la largeur)
    var SPEEDS = [0.16, -0.12, 0.09, -0.07]; // tours / seconde (signe = sens)
    var TURN = [-8, 6, -4, 3];               // légère rotation de chaque anneau (degrés)

    var rings = [], nodes = [];
    pillars.forEach(function (card, p) {
        var k = p % RADII.length;
        var ring = { r: RADII[k], speed: SPEEDS[k] * 2 * Math.PI / 10, turn: TURN[k] * Math.PI / 180, el: null };
        ring.el = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
        svg.appendChild(ring.el);
        rings.push(ring);
        var tags = [].slice.call(card.querySelectorAll(".skill-tag"));
        tags.forEach(function (tag, i) {
            var b = document.createElement("button");
            b.type = "button";
            b.className = "orbit-node";
            var icon = tag.querySelector("i");
            if (icon) b.appendChild(icon.cloneNode(true));
            box.appendChild(b);
            nodes.push({ el: b, tag: tag, card: card, ring: ring, a0: (i / tags.length) * Math.PI * 2 + p * 0.7 });
        });
    });

    // ---------- Libellés (suivent la langue) ----------
    function label(n) {
        return n.tag.textContent.trim();
    }
    function category(n) {
        var t = n.card.querySelector(".skill-pillar-title");
        return t ? t.textContent.trim() : "";
    }
    function labels() {
        nodes.forEach(function (n) { n.el.setAttribute("aria-label", label(n) + " — " + category(n)); });
    }
    labels();
    var langBtn = document.getElementById("lang-toggle-btn");
    if (langBtn) langBtn.addEventListener("click", function () { setTimeout(function () { labels(); if (active) showTip(active); }, 0); });

    // ---------- Mise en page ----------
    var W = 0, H = 0;
    function layout() {
        W = box.clientWidth; H = box.clientHeight;
        // Les anneaux remplissent la hauteur disponible (plus ouverts sur mobile)
        COS_T = Math.max(0.3, Math.min(0.75, (H - 70) / (2 * RADII[RADII.length - 1] * W)));
        svg.setAttribute("viewBox", "0 0 " + W + " " + H);
        rings.forEach(function (r) {
            r.el.setAttribute("cx", W / 2); r.el.setAttribute("cy", H / 2);
            r.el.setAttribute("rx", r.r * W); r.el.setAttribute("ry", r.r * W * COS_T);
            r.el.setAttribute("transform", "rotate(" + (r.turn * 180 / Math.PI) + " " + W / 2 + " " + H / 2 + ")");
        });
        draw();
    }

    var t = 0, spin = 1, active = null;
    function draw() {
        var cx = W / 2, cy = H / 2, cosT = COS_T;
        nodes.forEach(function (n) {
            var a = n.a0 + t * n.ring.speed, R = n.ring.r * W;
            var x = Math.cos(a) * R, y = Math.sin(a) * R * cosT;
            var depth = Math.sin(a);                       // -1 derrière, +1 devant
            var c = Math.cos(n.ring.turn), sn = Math.sin(n.ring.turn);
            var px = cx + x * c - y * sn, py = cy + x * sn + y * c;
            var sc = (0.72 + (depth + 1) * 0.2) * (n === active ? 1.45 : 1);
            n.el.style.transform = "translate(" + px.toFixed(1) + "px," + py.toFixed(1) + "px) translate(-50%,-50%) scale(" + sc.toFixed(3) + ")";
            n.el.style.zIndex = n === active ? 50 : Math.round(20 + depth * 10);
            n.el.style.opacity = n === active ? 1 : (0.55 + (depth + 1) * 0.225).toFixed(2);
            n.x = px; n.y = py;
        });
        if (active) placeTip(active);
    }

    // ---------- Animation ----------
    var running = false, visible = false, last = 0;
    function frame(now) {
        if (!running) return;
        var dt = Math.min((now - last) / 1000, 0.05); last = now;
        spin += ((active || hovering ? 0 : 1) - spin) * Math.min(1, dt * 4);
        t += dt * spin;
        draw();
        requestAnimationFrame(frame);
    }
    function update() {
        var should = visible && !document.hidden && !reduce;
        if (should && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
        if (!should) running = false;
    }
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (e) { visible = e[0].isIntersecting; update(); }).observe(box);
    } else { visible = true; }
    document.addEventListener("visibilitychange", update);

    // ---------- Interaction ----------
    var hovering = false;
    box.addEventListener("pointerenter", function () { hovering = true; });
    box.addEventListener("pointerleave", function () { hovering = false; });

    function placeTip(n) {
        var tw = tip.offsetWidth, x = Math.max(tw / 2 + 4, Math.min(W - tw / 2 - 4, n.x));
        var above = n.y - 46 > tip.offsetHeight;
        tip.style.left = x + "px";
        tip.style.top = (above ? n.y - 40 : n.y + 40) + "px";
        tip.classList.toggle("below", !above);
    }
    function showTip(n) {
        tip.innerHTML = "<strong></strong><span></span>";
        tip.querySelector("strong").textContent = label(n);
        tip.querySelector("span").textContent = category(n);
        tip.classList.add("on");
        placeTip(n);
    }
    function activate(n) {
        if (active === n) return;
        var f = document.activeElement;
        if (f && f !== n.el && f.classList && f.classList.contains("orbit-node")) f.blur();
        deactivate();
        active = n;
        n.el.classList.add("on");
        n.card.classList.add("is-lit");
        n.tag.classList.add("is-lit");
        showTip(n);
        draw();
    }
    function deactivate() {
        if (!active) return;
        active.el.classList.remove("on");
        active.card.classList.remove("is-lit");
        active.tag.classList.remove("is-lit");
        active = null;
        tip.classList.remove("on");
        draw();
    }
    nodes.forEach(function (n) {
        n.el.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") activate(n); });
        n.el.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") deactivate(); });
        n.el.addEventListener("focus", function () { activate(n); });
        n.el.addEventListener("blur", deactivate);
        n.el.addEventListener("click", function () { activate(n); });
    });
    document.addEventListener("pointerdown", function (e) { if (active && !box.contains(e.target)) deactivate(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && active) { active.el.blur(); deactivate(); } });

    // Survol d'une étiquette dans un pilier : son logo s'allume aussi
    nodes.forEach(function (n) {
        n.tag.addEventListener("pointerenter", function () { activate(n); });
        n.tag.addEventListener("pointerleave", deactivate);
    });

    var rt;
    addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(layout, 100); });
    layout();
    update();
})();
