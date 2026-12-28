/* =====================================================================
   Affiche cinétique
   Une seule forme rouge traverse le site. Elle est tour à tour le cadre du
   portrait, un plein écran, le repère des titres, puis le téléphone du projet.
   Sa position est une fonction pure du défilement (aucun état à rattraper) :
   - une « station » = l'endroit où la forme doit se trouver à partir de `from`
   - entre deux stations, on interpole.
   Les scènes (.kx-track > .kx-stage) sont des plans fixes en position: sticky.
   Sans GSAP ou avec « réduire les animations », la page reste statique.
   ===================================================================== */
(function () {
    "use strict";

    var root = document.documentElement;
    var gsap = window.gsap;
    if (!gsap || !window.ScrollTrigger || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var vw = 0, vh = 0, dirty = true, lastY = -1;
    var intro = { v: 0 };
    var stations = [];
    var shape, hero, tonti, reel, belts = [];

    /* ---------- outils ---------- */
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    var inOut = gsap.parseEase("power3.inOut");
    function seg(p, a, b) { return inOut(clamp((p - a) / (b - a))); }
    function mix(a, b, t) {
        return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) };
    }
    function grow(r, n) { return { x: r.x - n, y: r.y - n, w: r.w + 2 * n, h: r.h + 2 * n }; }

    // Position d'un élément dans sa scène, sans tenir compte des transformations
    function boxIn(el, stage) {
        var x = 0, y = 0, n = el;
        while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
        return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight };
    }

    // Mot coupé en deux moitiés horizontales qui glissent l'une contre l'autre
    function slice(el) {
        var text = el.textContent, key = el.dataset.i18n;
        el.textContent = "";
        delete el.dataset.i18n; // la traduction vise désormais chaque moitié
        return ["top", "bottom"].map(function (side) {
            var half = document.createElement("span");
            half.className = "kx-half kx-half-" + side;
            var inner = document.createElement("span");
            inner.textContent = text;
            if (key) inner.dataset.i18n = key;
            half.appendChild(inner);
            el.appendChild(half);
            return half;
        });
    }

    // Ajuste le corps du texte pour remplir exactement la largeur donnée
    function fit(el, width) {
        var probe = el.querySelector(".kx-half > span");
        el.style.fontSize = "100px";
        el.style.fontSize = (100 * width / probe.offsetWidth).toFixed(2) + "px";
    }

    /* ---------- scènes ---------- */
    function Scene(id) {
        this.track = document.getElementById(id);
        this.stage = this.track.querySelector(".kx-stage");
    }
    Scene.prototype.measure = function () {
        this.top = this.track.getBoundingClientRect().top + window.scrollY;
        this.len = Math.max(1, this.track.offsetHeight - vh);
    };
    Scene.prototype.p = function (y) { return clamp((y - this.top) / this.len); };
    // décalage vertical du plan fixe : 0 pendant la scène
    Scene.prototype.shift = function (y) {
        if (y < this.top) return this.top - y;
        if (y > this.top + this.len) return this.top + this.len - y;
        return 0;
    };

    function buildHero() {
        hero = new Scene("kx-hero");
        var s = hero.stage;
        hero.slot = s.querySelector(".kx-slot");
        hero.l1 = s.querySelector(".kx-l1");
        hero.l2 = s.querySelector(".kx-l2");
        hero.h1 = slice(hero.l1);
        hero.h2 = slice(hero.l2);

        // Le portrait passe dans un calque plein écran, découpé par la forme
        hero.img = s.querySelector(".kx-portrait-img");
        hero.layer = document.createElement("div");
        hero.layer.className = "kx-portrait";
        hero.layer.appendChild(hero.img);
        s.appendChild(hero.layer);

        var out = function () { return vw * 1.1; };
        var lines = s.querySelectorAll(".kx-lines .kx-mask > span");
        var tl = hero.tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
        tl.to(s.querySelector(".kx-intro"), { y: -40, autoAlpha: 0, duration: 0.12 }, 0.02)
            .to(hero.h1[0], { x: function () { return -out(); }, duration: 0.32, ease: "power2.in" }, 0.03)
            .to(hero.h1[1], { x: out, duration: 0.32, ease: "power2.in" }, 0.03)
            .to(hero.h2[0], { x: out, duration: 0.32, ease: "power2.in" }, 0.07)
            .to(hero.h2[1], { x: function () { return -out(); }, duration: 0.32, ease: "power2.in" }, 0.07);
        lines.forEach(function (line, i) {
            tl.fromTo(line, { yPercent: 115, fontStretch: "125%" }, { yPercent: 0, fontStretch: "75%", duration: 0.16, ease: "power3.out" }, 0.44 + i * 0.08);
        });
        tl.fromTo(s.querySelector(".home-stats"), { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.1, ease: "power2.out" }, 0.78)
            .to({}, { duration: 0.01 }, 0.99);

        hero.rect = function (p) {
            return mix(hero.box, { x: 0, y: 0, w: vw, h: vh }, seg(p, 0.1, 0.5));
        };
        hero.draw = function (p, r) {
            // la découpe suit la forme, le portrait grandit dans le plein écran
            var k = seg(p, 0.1, 0.5), b = hero.box, small = vw < 768;
            var bh = hero.img.offsetHeight, bw = hero.img.offsetWidth;
            var s0 = b.w / bw;
            var x1 = small ? (vw - bw) / 2 : vw - bw - vw * 0.03, y1 = vh - bh;
            var x = lerp(b.x, x1, k);
            var y = lerp(b.y + b.h * 0.07, y1, k) + (1 - intro.v) * b.h;
            hero.layer.style.clipPath = "inset(" + [r.y, vw - r.x - r.w, vh - r.y - r.h, r.x].map(function (n) {
                return Math.max(0, n).toFixed(1) + "px";
            }).join(" ") + ")";
            hero.img.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) scale(" + lerp(s0, 1, k).toFixed(4) + ")";
        };
    }

    function buildTonti() {
        tonti = new Scene("kx-tonti");
        var s = tonti.stage;
        tonti.word = s.querySelector(".kx-word");
        tonti.phone = s.querySelector(".kx-phone");
        var halves = slice(tonti.word);
        var inners = tonti.word.querySelectorAll(".kx-half > span");
        var shots = s.querySelector(".kx-shots");
        var n = shots.children.length;

        // le mot s'étire pendant que la scène arrive à l'écran
        tonti.enter = gsap.timeline({ paused: true })
            .fromTo(inners, { fontStretch: "62%" }, { fontStretch: "125%", duration: 1, ease: "power2.out" });

        var tl = tonti.tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
        tl.fromTo(tonti.phone, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.09, ease: "power3.inOut" }, 0.1)
            .to(halves[0], { x: function () { return -vw * 1.1; }, duration: 0.12, ease: "power2.in" }, 0.17)
            .to(halves[1], { x: function () { return vw * 1.1; }, duration: 0.12, ease: "power2.in" }, 0.17);

        s.querySelectorAll(".kx-steps li").forEach(function (li, i, all) {
            var at = 0.27 + i * 0.13, word = li.querySelector("strong"), text = li.querySelector("span");
            tl.to(shots, { yPercent: -100 * (i + 1) / n, duration: 0.05, ease: "power3.inOut" }, at)
                .fromTo(word, { fontStretch: "125%", yPercent: 60, autoAlpha: 0 }, { fontStretch: "62%", yPercent: 0, autoAlpha: 1, duration: 0.05, ease: "power3.out" }, at)
                .fromTo(text, { y: 30, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.04, ease: "power3.out" }, at + 0.015)
                .to([word, text], { y: -40, autoAlpha: 0, duration: 0.025, ease: "power2.in" }, at + (i === all.length - 1 ? 0.125 : 0.105));
        });

        tl.to(tonti.phone, {
            x: function () { return vw < 900 ? 0 : -vw * 0.27; },
            y: function () { return vw < 900 ? -vh * 1.1 : 0; },
            duration: 0.08, ease: "power3.inOut"
        }, 0.85)
            .fromTo(s.querySelectorAll(".kx-end > *"), { y: 60, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.05, stagger: 0.008, ease: "power3.out" }, 0.885)
            .to({}, { duration: 0.01 }, 0.99);

        tonti.rect = function (p) {
            var b = tonti.box, side = b.h * 0.62;
            var square = { x: b.x + b.w / 2 - side / 2, y: b.y + b.h / 2 - side / 2, w: side, h: side };
            var r = mix(square, grow(b, vw < 768 ? 10 : 16), seg(p, 0.02, 0.13));
            return mix(r, { x: 0, y: 0, w: vw, h: vh }, seg(p, 0.79, 0.87));
        };
    }

    /* ---------- les autres projets ----------
       Un seul plan fixe : la forme change de format et de côté pour devenir
       l'écran de chaque projet. Tout le contenu vient des cartes .project-card. */
    function buildReel() {
        reel = new Scene("kx-reel");
        reel.track.hidden = false;
        reel.sync = syncReel;
        var cards = Array.prototype.slice.call(document.querySelectorAll("#portfolio .project-card")).filter(function (c) {
            return !c.querySelector("#carousel-8"); // Tonti a déjà sa propre scène
        });
        var index = document.createElement("div");
        index.className = "kx-index";

        reel.items = cards.map(function (card, i) {
            var cover = card.querySelector(".project-cover"), img = cover.querySelector("img");
            var first = img.getAttribute("src"), open = cover.getAttribute("onclick");
            var it = { card: card, ratio: 1.6, h2: card.querySelector("h2") };

            // l'écran : la couverture, puis une deuxième capture
            it.pane = document.createElement("button");
            it.pane.type = "button";
            it.pane.className = "kx-pane";
            it.pane.tabIndex = -1;
            it.pane.dataset.cursor = "Voir";
            it.pane.setAttribute("onclick", open);
            it.pane.setAttribute("aria-label", cover.getAttribute("aria-label") || "");
            var sources = [img].concat(Array.prototype.filter.call(card.querySelectorAll(".carousel-slide img"), function (s) {
                return s.getAttribute("src") !== first;
            }).slice(0, 1));
            it.shots = document.createElement("span");
            it.shots.className = "kx-pane-shots";
            sources.forEach(function (s) {
                var im = new Image();
                im.alt = s.alt;
                im.decoding = "async";
                im.dataset.src = s.getAttribute("src");
                it.shots.appendChild(im);
            });
            var lead = it.shots.firstChild;
            lead.addEventListener("load", function () {
                it.ratio = lead.naturalWidth / lead.naturalHeight;
                placePane(it, i);
                dirty = true;
            });
            it.pane.appendChild(it.shots);

            // le texte
            it.text = document.createElement("div");
            it.text.className = "kx-info";
            it.title = document.createElement("h3");
            it.title.innerHTML = '<span class="kx-mask"><span></span></span>';
            it.sub = document.createElement("p");
            it.sub.className = "kx-meta";
            it.text.append(it.title, it.sub);
            Array.prototype.forEach.call(card.querySelectorAll(".project-card-info > p:not(.project-meta)"), function (p) {
                it.text.appendChild(p.cloneNode(true));
            });
            var tech = document.createElement("p");
            tech.className = "kx-tech";
            tech.textContent = Array.prototype.map.call(card.querySelectorAll(".project-tech-tag"), function (t) { return t.textContent.trim(); }).join(", ");
            var btns = document.createElement("div");
            btns.className = "kx-btns";
            btns.innerHTML = '<button type="button" class="btn" data-i18n="btn_show_images"></button>';
            btns.firstChild.textContent = card.querySelector(".btn-images span").textContent;
            btns.firstChild.setAttribute("onclick", open);
            var demo = card.querySelector(".btn-demo");
            if (demo) {
                var a = document.createElement("a");
                a.className = "btn kx-ghost";
                a.href = demo.href;
                a.target = "_blank";
                a.rel = "noopener noreferrer";
                a.dataset.i18n = "btn_demo";
                a.textContent = demo.querySelector("span").textContent;
                btns.appendChild(a);
            }
            it.text.append(tech, btns);

            it.link = document.createElement("button");
            it.link.type = "button";
            it.link.addEventListener("click", function () {
                var y = reel.top + reel.len * (i + 0.42) / reel.items.length;
                if (window.lenis) window.lenis.scrollTo(y, { duration: 1.2 });
                else window.scrollTo(0, y);
            });
            index.appendChild(it.link);
            reel.stage.append(it.pane, it.text);
            return it;
        });
        reel.stage.appendChild(index);
        var n = reel.items.length;
        reel.track.style.setProperty("--n", n);

        reel.sync();
        // une langue changée réécrit les titres des cartes : on les recopie
        var mo = new MutationObserver(function () { reel.sync(); });
        reel.items.forEach(function (it) { mo.observe(it.h2, { childList: true, characterData: true, subtree: true }); });

        // les captures ne se chargent qu'à l'approche de la scène
        new IntersectionObserver(function (e, io) {
            if (!e[0].isIntersecting) return;
            io.disconnect();
            reel.stage.querySelectorAll("img[data-src]").forEach(function (im) { im.src = im.dataset.src; });
        }, { rootMargin: "250% 0px" }).observe(reel.track);

        // une unité de temps = un projet
        var closed = ["inset(100% 0% 0% 0%)", "inset(0% 100% 0% 0%)", "inset(0% 0% 100% 0%)", "inset(0% 0% 0% 100%)"];
        var tl = reel.tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
        reel.items.forEach(function (it, i) {
            var word = it.title.querySelector(".kx-mask > span"), rest = Array.prototype.slice.call(it.text.children, 1);
            tl.fromTo(it.pane, { clipPath: closed[i % 4] }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.16, ease: "power3.inOut" }, i + 0.12)
                .fromTo(word, { yPercent: 115, fontStretch: "125%", autoAlpha: 0 }, { yPercent: 0, fontStretch: "75%", autoAlpha: 1, duration: 0.16, ease: "power3.out" }, i + 0.14)
                .fromTo(rest, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.1, stagger: 0.015, ease: "power3.out" }, i + 0.18);
            if (it.shots.children.length > 1) tl.to(it.shots, { yPercent: -50, duration: 0.14, ease: "power3.inOut" }, i + 0.56);
            if (i < n - 1) {
                tl.to(word, { yPercent: -115, autoAlpha: 0, duration: 0.08, ease: "power2.in" }, i + 0.9)
                    .to(rest, { y: -30, autoAlpha: 0, duration: 0.07, ease: "power2.in" }, i + 0.9)
                    .to(it.pane, { clipPath: closed[(i + 2) % 4], duration: 0.1, ease: "power3.in" }, i + 0.9);
            }
        });
        tl.set({}, {}, n);

        reel.rect = function (p) {
            var t = Math.min(p * n, n - 0.0001), i = Math.floor(t);
            var b = reel.items[i].box;
            return grow(i ? mix(reel.items[i - 1].box, b, seg(t - i, 0, 0.18)) : b, vw < 768 ? 8 : 14);
        };
        reel.mark = function (p) {
            var i = Math.min(n - 1, Math.floor(p * n + 0.05));
            if (i === reel.now) return;
            reel.now = i;
            reel.items.forEach(function (it, k) {
                if (k === i) it.link.setAttribute("aria-current", "true");
                else it.link.removeAttribute("aria-current");
            });
        };
    }

    function syncReel() {
        reel.items.forEach(function (it) {
            // « NOM — description » : le nom en grand, la suite en dessous
            var parts = it.h2.textContent.split(" — "), meta = it.card.querySelector(".project-meta span");
            if (meta) parts[0] = parts[0].replace(/ \(.*\)$/, "");
            it.title.querySelector(".kx-mask > span").textContent = parts[0];
            it.title.classList.toggle("is-long", parts[0].length > 20);
            it.link.textContent = parts[0].replace(/^Application (Web |Mobile )?(de )?/i, "").replace(/ \(.*\)$/, "").replace(/^./, function (c) { return c.toUpperCase(); });
            it.sub.textContent = [parts[1], meta && meta.textContent].filter(Boolean).join(" · ");
            it.sub.hidden = !it.sub.textContent;
        });
    }

    // Place l'écran d'un projet : format de la capture, côté alterné
    function placePane(it, i) {
        if (!vw) return;
        var small = vw < 900;
        var maxW = small ? vw - 48 : vw * 0.53, maxH = vh * (small ? 0.38 : 0.66);
        var w = Math.min(maxW, maxH * it.ratio), h = w / it.ratio;
        var x = small ? (vw - w) / 2 : i % 2 ? vw * 0.024 + 14 + (maxW - w) / 2 : vw - vw * 0.024 - 14 - maxW + (maxW - w) / 2;
        var y = small ? vh * 0.05 + 8 + (maxH - h) / 2 : (vh * 0.94 - h) / 2;
        it.box = { x: x, y: y, w: w, h: h };
        it.pane.style.cssText += ";left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px";
        it.text.classList.toggle("is-right", !small && i % 2 === 1);
    }

    /* ---------- cadres en boucle ----------
       Les cadres circulent sans fin de droite à gauche. Pause au survol et au
       clavier, glissement à la main, et le défilement de la page les accélère. */
    function buildBelts() {
        document.querySelectorAll(".kx-belt").forEach(function (el) {
            var track = el.firstElementChild;
            var b = { el: el, track: track, cards: Array.prototype.slice.call(track.children), x: 0, v: 0, set: 0, hold: false, drag: false, seen: false };
            new IntersectionObserver(function (e) { b.seen = e[e.length - 1].isIntersecting; }).observe(el);

            el.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") b.hold = true; });
            el.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") b.hold = false; });
            el.addEventListener("focus", function () { if (el.matches(":focus-visible")) b.hold = true; });
            el.addEventListener("blur", function () { b.hold = false; });
            el.addEventListener("keydown", function (e) {
                var d = e.key === "ArrowRight" ? -1 : e.key === "ArrowLeft" ? 1 : 0;
                if (!d) return;
                e.preventDefault();
                b.v = d * 1400;
            });

            var last = 0, time = 0;
            el.addEventListener("pointerdown", function (e) {
                if (e.button) return;
                b.drag = true;
                b.v = 0;
                last = e.clientX;
                time = e.timeStamp;
                el.setPointerCapture(e.pointerId);
            });
            el.addEventListener("pointermove", function (e) {
                if (!b.drag) return;
                var d = e.clientX - last, dt = Math.max(1, e.timeStamp - time);
                b.x += d;
                b.v = lerp(b.v, d / dt * 1000, 0.4);
                last = e.clientX;
                time = e.timeStamp;
            });
            ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) {
                el.addEventListener(n, function () { b.drag = false; });
            });
            belts.push(b);
        });
    }

    function measureBelts() {
        belts.forEach(function (b) {
            // largeur d'une série, écart compris, puis assez de copies pour couvrir l'écran
            b.set = b.track.scrollWidth / (b.track.children.length / b.cards.length);
            var need = 1 + Math.ceil(vw / b.set);
            while (b.track.children.length < need * b.cards.length) {
                b.cards.forEach(function (card) {
                    var copy = card.cloneNode(true);
                    copy.setAttribute("aria-hidden", "true");
                    b.track.appendChild(copy);
                });
            }
        });
    }

    function renderBelts(time, delta) {
        var dt = Math.min(delta, 50) / 1000;
        var push = window.lenis ? Math.min(Math.abs(window.lenis.velocity || 0), 60) * 9 : 0;
        belts.forEach(function (b) {
            if (!b.seen || !b.set) return;
            if (!b.drag) {
                // l'élan de la main s'éteint, puis la vitesse normale reprend
                var cruise = b.hold ? 0 : -(40 + vw * 0.035 + push);
                b.v += (cruise - b.v) * (1 - Math.exp(-dt * 3.5));
                b.x += b.v * dt;
            }
            b.x = ((b.x % b.set) - b.set) % b.set;
            b.track.style.transform = "translate3d(" + b.x.toFixed(2) + "px,0,0)";
        });
    }

    /* ---------- stations ---------- */
    function buildStations() {
        stations = [];
        // chaque titre de section reçoit une case où la forme vient se poser
        document.querySelectorAll(".section:not(.home) .section-title").forEach(function (t) {
            var mark = document.createElement("span");
            mark.className = "kx-mark";
            mark.setAttribute("aria-hidden", "true");
            t.appendChild(mark);
            stations.push({ el: mark });
        });
        stations.push({ scene: hero }, { scene: tonti }, { scene: reel });
        // dernière étape du voyage : la forme devient le bouton d'envoi
        var send = document.getElementById("btnSubmitMail");
        if (send) stations.push({ el: send, last: true });
    }

    function measure() {
        vw = root.clientWidth;
        vh = hero.stage.offsetHeight; // hauteur stable même si la barre du navigateur mobile bouge
        fit(hero.l1, hero.l1.clientWidth);
        fit(hero.l2, hero.l2.clientWidth);
        gsap.set(tonti.word.querySelectorAll(".kx-half > span"), { fontStretch: "125%" });
        fit(tonti.word, tonti.stage.clientWidth * 0.94);
        [hero, tonti, reel].forEach(function (s) { s.measure(); });
        measureBelts();
        reel.items.forEach(placePane);
        hero.box = boxIn(hero.slot, hero.stage);
        tonti.box = boxIn(tonti.phone, tonti.stage);

        stations.forEach(function (st) {
            if (st.scene) {
                var s = st.scene;
                st.from = s.top;
                st.to = s.top + s.len;
                st.rect = function (y) {
                    var r = s.rect(s.p(y));
                    r.y += s.shift(y);
                    return r;
                };
                return;
            }
            // mesuré sans les transformations : les blocs peuvent être en cours d'apparition
            var box = boxIn(st.el, null), top = box.y;
            st.from = top - vh * 0.6;
            // tout en bas de page, il faut pouvoir arriver au bout du trajet
            if (st.last) st.from = Math.min(top - vh * 0.7, root.scrollHeight - window.innerHeight - 2);
            st.to = st.from + vh * 0.12;
            st.rect = function (y) { return { x: box.x, y: top - y, w: box.w, h: box.h }; };
        });
        stations.sort(function (a, b) { return a.from - b.from; });
        // en haut de page, l'accueil commande quoi qu'il arrive
        stations[0].from = -1;

        [hero.tl, tonti.tl, reel.tl].forEach(function (tl) {
            var t = tl.progress();
            tl.progress(0).invalidate().progress(t);
        });
        dirty = true;
    }

    /* ---------- rendu ---------- */
    function shapeAt(y) {
        var i = 0;
        while (i < stations.length - 1 && y >= stations[i + 1].from) i++;
        var a = stations[i], b = stations[i + 1];
        var ra = a.rect(y);
        ra.rot = 0;
        if (!b) return ra;
        var start = Math.max(a.to, b.from - vh * 0.5);
        if (y <= start || b.from - start < 1) return ra;
        var k = inOut(clamp((y - start) / (b.from - start)));
        var rb = b.rect(y), old = a.rect(start), rot = 0;
        // l'ancienne place est déjà hors écran : la forme retombe d'en haut en roulant
        if (old.y + old.h < 0) {
            ra = { x: rb.x - vw * 0.12, y: -rb.h * 1.6, w: rb.w, h: rb.h };
            rot = (k - 1) * 180;
        }
        var r = mix(ra, rb, k);
        r.rot = rot;
        return r;
    }

    function render() {
        var y = Math.max(0, window.scrollY);
        if (!dirty && y === lastY) return;
        dirty = false;
        lastY = y;

        var r = shapeAt(y), s = y < hero.top + 2 ? intro.v : 1;
        var w = r.w * s, h = r.h * s;
        shape.style.transform = "translate3d(" + (r.x + (r.w - w) / 2).toFixed(2) + "px," + (r.y + (r.h - h) / 2).toFixed(2) + "px,0) rotate(" + (r.rot || 0).toFixed(2) + "deg) scale(" + (w / 100).toFixed(4) + "," + (h / 100).toFixed(4) + ")";
        // la rotation doit se faire autour du centre de la forme
        shape.style.transformOrigin = "0 0";
        if (r.rot) {
            var a = r.rot * Math.PI / 180, cx = w / 2, cy = h / 2;
            var ox = cx - (cx * Math.cos(a) - cy * Math.sin(a)), oy = cy - (cx * Math.sin(a) + cy * Math.cos(a));
            shape.style.transform = "translate3d(" + (r.x + ox).toFixed(2) + "px," + (r.y + oy).toFixed(2) + "px,0) rotate(" + r.rot.toFixed(2) + "deg) scale(" + (w / 100).toFixed(4) + "," + (h / 100).toFixed(4) + ")";
        }

        if (y < hero.top + hero.len + vh) {
            var p = hero.p(y);
            hero.tl.progress(p);
            hero.draw(p, hero.rect(p));
        }
        if (y > tonti.top - vh && y < tonti.top + tonti.len + vh) {
            tonti.enter.progress(clamp((y - tonti.top + vh * 0.8) / (vh * 0.95)));
            tonti.tl.progress(tonti.p(y));
        }
        root.classList.toggle("kx-in-scene", (y > tonti.top - vh * 0.5 && y < reel.top + reel.len + vh * 0.5));
        if (y > reel.top - vh && y < reel.top + reel.len + vh) {
            var q = reel.p(y);
            reel.tl.progress(q);
            reel.mark(q);
        }
    }

    /* ---------- entrée, après l'intro à rideaux ---------- */
    function play() {
        var a = hero.l1.querySelectorAll(".kx-half > span"), b = hero.l2.querySelectorAll(".kx-half > span");
        gsap.timeline({ defaults: { ease: "expo.out", duration: 1.3 } })
            .fromTo(a[0], { x: -vw }, { x: 0 }, 0)
            .fromTo(a[1], { x: vw }, { x: 0 }, 0)
            .fromTo(b[0], { x: vw }, { x: 0 }, 0.12)
            .fromTo(b[1], { x: -vw }, { x: 0 }, 0.12)
            .to(intro, { v: 1, duration: 1.1, ease: "power4.inOut", onUpdate: function () { dirty = true; } }, 0.1)
            .fromTo(hero.stage.querySelectorAll(".kx-intro > *"), { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: 0.08, clearProps: "transform,opacity" }, 0.7);
    }

    document.addEventListener("DOMContentLoaded", function () {
        shape = document.querySelector(".kx-shape");
        if (!shape || !document.getElementById("kx-hero") || !document.getElementById("kx-tonti") || !document.getElementById("kx-reel")) return;
        root.classList.add("kx-on");
        buildHero();
        buildBelts();
        buildTonti();
        buildReel();
        buildStations();
        measure();
        window.kinetic = { play: play, measure: measure };
        gsap.ticker.add(render);
        gsap.ticker.add(renderBelts);

        // les hauteurs bougent (polices, images, paquets de cartes, langue)
        var timer;
        var later = function () { clearTimeout(timer); timer = setTimeout(measure, 120); };
        window.addEventListener("resize", later);
        window.addEventListener("load", later);
        // mots géants traduits : on recalcule leur taille aussitôt
        var words = new MutationObserver(measure);
        [hero.l1, hero.l2].forEach(function (l) { words.observe(l, { childList: true, characterData: true, subtree: true }); });
        new ResizeObserver(later).observe(document.querySelector(".main-container"));
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    });
})();
