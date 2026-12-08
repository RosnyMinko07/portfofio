/* =====================================================================
   Motion design du portfolio
   - intro : deux rideaux qui remontent une fois la page chargée
   - défilement fluide (Lenis) synchronisé avec GSAP ScrollTrigger
   - titres révélés mot par mot, traits tracés, cartes en cascade,
     images dévoilées par le bas
   - curseur : point en « différence » + pastille « Voir » sur les projets
   - boutons : texte qui roule, remplissage par le bas, effet magnétique
   Sans GSAP (CDN bloqué) ou avec « réduire les animations », le contenu
   reste simplement visible.
   ===================================================================== */
(function () {
    "use strict";

    var root = document.documentElement;
    var gsap = window.gsap;
    var ST = window.ScrollTrigger;
    var REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
    var HAS_GSAP = !!(gsap && ST);
    var INTRO_KEY = "rn_intro_seen";

    if (HAS_GSAP) gsap.registerPlugin(ST);
    root.classList.add("is-loading");

    // On repart toujours du haut (sauf lien direct vers une section)
    if (!location.hash && "scrollRestoration" in history) {
        history.scrollRestoration = "manual";
        window.scrollTo(0, 0);
    }

    document.addEventListener("DOMContentLoaded", init);

    function init() {
        var lenis = HAS_GSAP && !REDUCED ? setupLenis() : null;
        if (!location.hash) {
            // le navigateur peut restaurer l'ancienne position : on la remet en haut
            var toTop = function () {
                // ScrollTrigger mémorise et restaure la position : on l'en empêche
                if (ST) ST.clearScrollMemory("manual");
                else if ("scrollRestoration" in history) history.scrollRestoration = "manual";
                if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
                else window.scrollTo(0, 0);
            };
            toTop();
            // seulement si l'intro est encore là : on ne ramène pas en haut quelqu'un qui défile déjà
            window.addEventListener("load", function () { if (root.classList.contains("is-loading")) toTop(); });
        }
        setupRolls();
        liftModals();
        setupHeader(lenis);
        setupRails();
        if (HAS_GSAP) setupDeck();
        if (HAS_GSAP && !REDUCED) {
            setupGrain();
            if (FINE) {
                setupCursor();
                setupMagnetic();
            }
            prepareHero();
            setupReveals();
            setupRefresh();
        }
        runIntro(function () {
            if (HAS_GSAP && !REDUCED) playHero();
            if (lenis) lenis.start();
        }, lenis);
    }

    /* ------------------------------------------------------------------
       Intro
       ------------------------------------------------------------------ */
    function runIntro(done, lenis) {
        var loader = document.getElementById("page-loader");
        var finish = function () {
            root.classList.remove("is-loading");
            if (loader) loader.remove();
            done();
        };
        if (!loader) return finish();
        if (lenis) lenis.stop();

        var seen = false;
        try { seen = sessionStorage.getItem(INTRO_KEY) === "1"; } catch (e) {}

        if (!HAS_GSAP || REDUCED) {
            loader.style.transition = "opacity .3s";
            setTimeout(function () { loader.style.opacity = "0"; }, REDUCED ? 300 : 600);
            setTimeout(finish, REDUCED ? 650 : 950);
            return;
        }

        var bar = loader.querySelector(".pl-progress");
        var count = loader.querySelector(".pl-count");
        var minTime = seen ? 0.6 : 1.8;
        var maxTime = 7;
        var start = performance.now();
        var loaded = document.readyState === "complete";
        var exiting = false;
        var p = { v: 0 };

        window.addEventListener("load", function () { loaded = true; });

        var render = function () {
            gsap.set(bar, { scaleX: p.v });
            if (count) count.textContent = String(Math.round(p.v * 100)).padStart(3, "0");
        };

        // La barre avance vite jusqu'à ~85 % puis attend le chargement réel
        var tick = function () {
            var t = (performance.now() - start) / 1000;
            var target = loaded ? 1 : Math.min(0.85, t / 1.6);
            p.v += (target - p.v) * 0.08;
            if (p.v > 0.995) p.v = 1;
            render();
            if ((loaded && p.v === 1 && t >= minTime) || t >= maxTime) exit(false);
        };
        gsap.ticker.add(tick);

        function exit(skipped) {
            if (exiting) return;
            exiting = true;
            gsap.ticker.remove(tick);
            try { sessionStorage.setItem(INTRO_KEY, "1"); } catch (e) {}
            window.removeEventListener("keydown", onKey);
            gsap.to(p, { v: 1, duration: 0.2, onUpdate: render });
            gsap.timeline({ onComplete: finish })
                .timeScale(skipped ? 1.3 : 1)
                .to(loader.querySelector(".pl-content"), { y: -28, opacity: 0, duration: 0.34, ease: "power3.in" })
                .to(loader.querySelector(".pl-panel-main"), { yPercent: -115, duration: 0.8, ease: "power4.inOut" }, 0.05)
                .to(loader.querySelector(".pl-panel-accent"), { yPercent: -115, duration: 0.8, ease: "power4.inOut" }, 0.14)
                .add(function () { root.classList.remove("is-loading"); }, 0.35);
        }

        function onKey(e) {
            if (e.key === "Enter" || e.key === "Escape" || e.key === " ") {
                e.preventDefault();
                exit(true);
            }
        }
        loader.addEventListener("click", function () { exit(true); });
        window.addEventListener("keydown", onKey);
    }

    /* ------------------------------------------------------------------
       Défilement fluide
       ------------------------------------------------------------------ */
    function setupLenis() {
        if (!window.Lenis) return null;
        var lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
        lenis.on("scroll", ST.update);
        gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
        gsap.ticker.lagSmoothing(0);
        window.lenis = lenis;

        // Zones qui gardent leur propre défilement
        ["#chatbot-container", ".carousel-modal-overlay", ".cv-modal-overlay", ".cert-modal-overlay", ".nav-menu"]
            .forEach(function (sel) {
                document.querySelectorAll(sel).forEach(function (el) { el.setAttribute("data-lenis-prevent", ""); });
            });

        // Les défilements « smooth » du reste du site passent par Lenis
        var ease = function (t) { return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); };
        var nativeIntoView = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function (opts) {
            if (opts && typeof opts === "object" && opts.behavior === "smooth") {
                lenis.scrollTo(this, { duration: 1.6, easing: ease });
            } else {
                nativeIntoView.apply(this, arguments);
            }
        };
        var nativeScrollTo = window.scrollTo.bind(window);
        window.scrollTo = function (a, b) {
            if (a && typeof a === "object" && a.behavior === "smooth") {
                lenis.scrollTo(a.top || 0, { duration: 1.6, easing: ease });
            } else {
                nativeScrollTo(a, b);
            }
        };
        return lenis;
    }

    /* ------------------------------------------------------------------
       Découpe d'un titre en mots masqués (garde les balises internes)
       ------------------------------------------------------------------ */
    function splitWords(el) {
        if (!el || el.querySelector(".split-word")) return el ? el.querySelectorAll(".split-word") : [];
        var walk = function (node) {
            Array.prototype.slice.call(node.childNodes).forEach(function (child) {
                if (child.nodeType === 3) {
                    var parts = child.textContent.split(/(\s+)/);
                    if (!child.textContent.trim()) return;
                    var frag = document.createDocumentFragment();
                    parts.forEach(function (part) {
                        if (!part) return;
                        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
                        var mask = document.createElement("span");
                        mask.className = "split-mask";
                        var word = document.createElement("span");
                        word.className = "split-word";
                        word.textContent = part;
                        mask.appendChild(word);
                        frag.appendChild(mask);
                    });
                    child.parentNode.replaceChild(frag, child);
                } else if (child.nodeType === 1 && !/^(I|SVG|BR|IMG)$/i.test(child.tagName)) {
                    walk(child);
                }
            });
        };
        walk(el);
        return el.querySelectorAll(".split-word");
    }

    /* ------------------------------------------------------------------
       Accueil
       ------------------------------------------------------------------ */
    var heroParts = null;

    function prepareHero() {
        var home = document.getElementById("home");
        if (!home) return;
        var words = splitWords(home.querySelector(".hello"));
        var lines = home.querySelectorAll(".my-profession, .home-info > p, .home-info > .btn, .stat-item");
        var img = home.querySelector(".home-img");
        heroParts = { home: home, words: words, lines: lines, img: img };

        gsap.set(words, { yPercent: 115, rotate: 5 });
        gsap.set(lines, { y: 24, autoAlpha: 0 });
        if (img) gsap.set(img, { clipPath: "inset(100% 0% 0% 0%)" });
    }

    function playHero() {
        if (!heroParts) return;
        var h = heroParts;
        var tl = gsap.timeline({ defaults: { ease: "expo.out" } });
        tl.to(h.words, { yPercent: 0, rotate: 0, duration: 1.4, stagger: 0.05 })
            .to(h.lines, { y: 0, autoAlpha: 1, duration: 1.1, stagger: 0.08, clearProps: "transform,opacity,visibility" }, 0.35);
        if (h.img) {
            tl.to(h.img, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.3, ease: "power4.inOut", clearProps: "clipPath" }, 0.1);
        }

        var mm = gsap.matchMedia();
        mm.add("(min-width: 1024px)", function () {
            gsap.to(h.home.querySelector(".home-info"), {
                yPercent: -12, ease: "none",
                scrollTrigger: { trigger: h.home, start: "top top", end: "bottom top", scrub: true }
            });
        });

        // Le portrait suit légèrement la souris
        if (FINE && h.img) {
            var qx = gsap.quickTo(h.img, "x", { duration: 1.2, ease: "power3" });
            var qy = gsap.quickTo(h.img, "y", { duration: 1.2, ease: "power3" });
            h.home.addEventListener("pointermove", function (e) {
                qx((e.clientX / innerWidth - 0.5) * 24);
                qy((e.clientY / innerHeight - 0.5) * 24);
            });
            h.home.addEventListener("pointerleave", function () { qx(0); qy(0); });
        }
    }

    /* ------------------------------------------------------------------
       Révélations au défilement
       ------------------------------------------------------------------ */
    function setupReveals() {
        var once = function (el) { return { trigger: el, start: "top 88%", once: true }; };

        // Titres de section : mots qui montent + traits tracés
        document.querySelectorAll(".section:not(.home) .section-title h2").forEach(function (h2) {
            var words = splitWords(h2);
            gsap.set(h2, { "--line": 0 });
            gsap.fromTo(words, { yPercent: 115, rotate: 4 }, {
                yPercent: 0, rotate: 0, duration: 1.2, ease: "expo.out", stagger: 0.035, scrollTrigger: once(h2)
            });
            gsap.to(h2, { "--line": 1, duration: 1.4, ease: "expo.inOut", delay: 0.2, scrollTrigger: once(h2) });
        });

        // Blocs et cartes : apparition en cascade par groupes visibles
        var cards = [
            ".about-text", ".info-item", ".personal-info .buttons",
            ".service-item", ".process-header-box > *", ".process-card",
            ".skill-pillar-card", ".portfolio-filters", window.projectDeck ? ".deck-controls" : ".project-card",
            ".cert-card", ".contact-title", ".contact-sub-title", ".contact-info-item",
            ".contact-form .row > *", ".process-cta-action"
        ].join(",");
        var els = Array.prototype.filter.call(document.querySelectorAll(cards), function (el) {
            // pas de double animation sur un élément dont un parent est déjà animé
            return !el.parentElement.closest(cards);
        });
        els.forEach(function (el) { el.classList.remove("reveal"); });
        gsap.set(els, { y: 40, autoAlpha: 0 });
        ST.batch(els, {
            start: "top 90%",
            once: true,
            onEnter: function (batch) {
                gsap.to(batch, {
                    y: 0, autoAlpha: 1, duration: 1, ease: "expo.out", stagger: 0.08,
                    clearProps: "transform,opacity,visibility"
                });
            }
        });

        // Visuels des projets et certificats : dévoilés par le bas
        document.querySelectorAll(window.projectDeck ? ".cert-thumb img" : ".project-cover img, .cert-thumb img").forEach(function (img) {
            gsap.fromTo(img,
                { clipPath: "inset(100% 0% 0% 0%)", scale: 1.15 },
                { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: 1.3, ease: "power4.inOut", delay: 0.1,
                  clearProps: "clipPath,transform", scrollTrigger: once(img) });
        });
    }

    // Les hauteurs changent (images, carrousels ouverts) : on recalcule
    function setupRefresh() {
        var h = document.body.scrollHeight, timer;
        new ResizeObserver(function () {
            var n = document.body.scrollHeight;
            if (Math.abs(n - h) < 2) return;
            h = n;
            clearTimeout(timer);
            timer = setTimeout(function () { ST.refresh(); }, 200);
        }).observe(document.body);
        window.addEventListener("load", function () { ST.refresh(); });
    }


    /* ------------------------------------------------------------------
       Fenêtres plein écran (galerie, CV, certificats)
       La promenade 3D met le contenu dans un calque à part : les fenêtres
       placées dedans passaient sous le header. On les remonte dans <body>.
       ------------------------------------------------------------------ */
    function liftModals() {
        ["carousel-modal", "cv-modal", "cert-modal"].forEach(function (id) {
            var m = document.getElementById(id);
            if (m && m.parentElement !== document.body) document.body.appendChild(m);
        });
    }

    /* ------------------------------------------------------------------
       Header : caché en descendant, visible en remontant ou en haut
       ------------------------------------------------------------------ */
    function setupHeader(lenis) {
        var header = document.getElementById("site-header");
        if (!header) return;
        var menu = document.getElementById("nav-menu");
        var last = window.scrollY, hidden = false, autoUntil = 0;

        var set = function (h) {
            if (menu && menu.classList.contains("open")) h = false;
            if (h === hidden) return;
            hidden = h;
            header.classList.toggle("is-hidden", h);
            root.classList.toggle("header-hidden", h);
        };
        var onScroll = function () {
            var y = window.scrollY, dy = y - last;
            last = y;
            if (y < 80) return set(false);
            // pendant un saut via le menu, le header reste caché pour laisser voir le titre
            if (performance.now() < autoUntil) return set(true);
            if (dy > 4) set(true);
            else if (dy < -4) set(false);
        };
        if (lenis) lenis.on("scroll", onScroll);
        else window.addEventListener("scroll", onScroll, { passive: true });

        // les liens du menu / « Engagez moi » : on garde le header caché pendant le trajet
        document.addEventListener("click", function (e) {
            var a = e.target.closest && e.target.closest('a[href^="#"]');
            if (!a || a.getAttribute("href").length < 2) return;
            var target = document.querySelector(a.getAttribute("href"));
            if (target && target.getBoundingClientRect().top > 100) autoUntil = performance.now() + 1800;
            else if (target) autoUntil = 0;
        }, true);

        // souris tout en haut de l'écran : on le fait revenir
        if (FINE) {
            window.addEventListener("pointermove", function (e) {
                if (hidden && e.clientY < 70) set(false);
            }, { passive: true });
        }
    }

    /* ------------------------------------------------------------------
       Services et processus : bandes horizontales
       Défilement natif (doigt, pavé tactile), glisser à la souris,
       flèches et barre de progression.
       ------------------------------------------------------------------ */
    function setupRails() {
        var rails = [
            document.querySelector("#services .service-item") ? document.querySelector("#services .service-item").parentElement : null,
            document.querySelector("#process .process-grid")
        ];
        rails.forEach(function (rail) {
            if (!rail) return;
            var en = function () { return window.currentLang === "en"; };
            var wrap = document.createElement("div");
            wrap.className = "rail-wrap";
            rail.parentNode.insertBefore(wrap, rail);
            wrap.appendChild(rail);
            rail.classList.add("h-rail");
            rail.setAttribute("tabindex", "0");
            wrap.insertAdjacentHTML("beforeend",
                '<div class="rail-controls"><div class="rail-progress"><span></span></div>' +
                '<div class="rail-arrows">' +
                '<button type="button" class="deck-arrow rail-prev" aria-label="Précédent"><i class="fas fa-arrow-left"></i></button>' +
                '<button type="button" class="deck-arrow rail-next" aria-label="Suivant"><i class="fas fa-arrow-right"></i></button>' +
                '</div></div>');
            var bar = wrap.querySelector(".rail-progress span");
            var prevBtn = wrap.querySelector(".rail-prev");
            var nextBtn = wrap.querySelector(".rail-next");

            var update = function () {
                var max = rail.scrollWidth - rail.clientWidth;
                var p = max > 0 ? rail.scrollLeft / max : 1;
                // la barre montre la part déjà vue
                var seen = max > 0 ? (rail.scrollLeft + rail.clientWidth) / rail.scrollWidth : 1;
                bar.style.transform = "scaleX(" + Math.min(1, seen) + ")";
                prevBtn.disabled = rail.scrollLeft <= 2;
                nextBtn.disabled = p >= 0.995;
                rail.classList.toggle("at-end", p >= 0.995);
                prevBtn.setAttribute("aria-label", en() ? "Previous" : "Précédent");
                nextBtn.setAttribute("aria-label", en() ? "Next" : "Suivant");
            };
            var step = function () {
                var first = rail.firstElementChild;
                var gap = parseFloat(getComputedStyle(rail).columnGap) || 16;
                return first ? first.getBoundingClientRect().width + gap : rail.clientWidth * 0.8;
            };
            prevBtn.addEventListener("click", function () { rail.scrollBy({ left: -step(), behavior: REDUCED ? "auto" : "smooth" }); });
            nextBtn.addEventListener("click", function () { rail.scrollBy({ left: step(), behavior: REDUCED ? "auto" : "smooth" }); });
            rail.addEventListener("scroll", update, { passive: true });
            window.addEventListener("resize", update);
            rail.addEventListener("keydown", function (e) {
                if (e.key === "ArrowRight") { e.preventDefault(); nextBtn.click(); }
                else if (e.key === "ArrowLeft") { e.preventDefault(); prevBtn.click(); }
            });

            // glisser à la souris
            var drag = null;
            rail.addEventListener("pointerdown", function (e) {
                if (e.pointerType !== "mouse" || e.button > 0) return;
                drag = { x: e.clientX, left: rail.scrollLeft, moved: false, id: e.pointerId };
            });
            window.addEventListener("pointermove", function (e) {
                if (!drag || e.pointerId !== drag.id) return;
                var dx = e.clientX - drag.x;
                if (!drag.moved) {
                    if (Math.abs(dx) < 5) return;
                    drag.moved = true;
                    rail.classList.add("is-dragging");
                }
                rail.scrollLeft = drag.left - dx;
            });
            var end = function () {
                if (!drag) return;
                var moved = drag.moved;
                drag = null;
                if (!moved) return;
                // on laisse l'aimantation ramener la carte la plus proche
                var left = rail.scrollLeft;
                rail.classList.remove("is-dragging");
                rail.scrollLeft = left;
            };
            window.addEventListener("pointerup", end);
            window.addEventListener("pointercancel", end);

            var langBtn = document.getElementById("lang-toggle-btn");
            if (langBtn) langBtn.addEventListener("click", function () { setTimeout(update, 0); });
            update();
            window.addEventListener("load", update);
        });
    }

    /* ------------------------------------------------------------------
       Projets : paquet de cartes
       On glisse la carte du dessus (ou flèches / clavier) pour passer à la
       suivante, on clique dessus pour la retourner et lire les détails.
       ------------------------------------------------------------------ */
    function setupDeck() {
        var section = document.getElementById("portfolio");
        if (!section) return;
        var cards = Array.prototype.slice.call(section.querySelectorAll(".project-card"));
        if (cards.length < 2) return;

        var D = REDUCED ? 0.01 : 1; // multiplicateur de durée
        var STACK = [
            { scale: 1, rotation: 0, yPercent: 0, shade: 0 },
            { scale: 0.95, rotation: -2, yPercent: -4, shade: 0.22 },
            { scale: 0.9, rotation: 2.5, yPercent: -8, shade: 0.4 }
        ];
        var HIDDEN = { scale: 0.85, rotation: 0, yPercent: -8, shade: 0.4 };
        var lang = function () { return window.currentLang === "en"; };

        // ----- construction -----
        var wrap = document.createElement("div");
        wrap.className = "deck-wrap";
        wrap.tabIndex = 0;
        wrap.setAttribute("role", "region");
        wrap.setAttribute("aria-roledescription", "carrousel");
        wrap.setAttribute("aria-label", "Projets");
        var stage = document.createElement("div");
        stage.className = "deck-stage";
        wrap.appendChild(stage);
        wrap.insertAdjacentHTML("beforeend",
            '<div class="deck-controls">' +
            '<button type="button" class="deck-arrow deck-prev" aria-label="Projet précédent"><i class="fas fa-arrow-left"></i></button>' +
            '<span class="deck-count" aria-live="polite">01 / 08</span>' +
            '<button type="button" class="deck-arrow deck-next" aria-label="Projet suivant"><i class="fas fa-arrow-right"></i></button>' +
            '</div><p class="deck-hint"></p>');
        cards[0].parentNode.insertBefore(wrap, cards[0]);

        cards.forEach(function (card) {
            stage.appendChild(card);
            card.classList.remove("reveal");
            var header = card.querySelector(".project-card-header");
            var info = card.querySelector(".project-card-info");
            var title = info.querySelector("h2");
            header.dataset.cursor = "Détails";

            var back = document.createElement("div");
            back.className = "deck-back";
            back.setAttribute("data-lenis-prevent", "");
            back.setAttribute("aria-hidden", "true");
            back.innerHTML = '<button type="button" class="deck-close" aria-label="Fermer"><i class="fas fa-times"></i></button>';
            var t2 = title.cloneNode(true);
            t2.className = "deck-in";
            back.appendChild(t2);
            Array.prototype.forEach.call(info.querySelectorAll(":scope > p:not(.project-meta)"), function (p) {
                p.classList.add("deck-in"); back.appendChild(p);
            });
            var tags = document.createElement("div");
            tags.className = "deck-tags deck-in";
            Array.prototype.forEach.call(info.querySelectorAll(".project-tech-tag"), function (t) { tags.appendChild(t); });
            back.appendChild(tags);
            var btns = info.querySelector(".project-card-btns");
            if (btns) { btns.classList.add("deck-in"); back.appendChild(btns); }
            card.appendChild(back);

            card.insertAdjacentHTML("beforeend", '<span class="deck-plus" aria-hidden="true"><i class="fas fa-plus"></i></span><div class="deck-shade"></div>');
            gsap.set(back.querySelectorAll(".deck-in"), { autoAlpha: 0 });
        });
        section.classList.add("deck-mode");

        var count = wrap.querySelector(".deck-count");
        var hint = wrap.querySelector(".deck-hint");
        var order = cards.slice(); // order[0] = carte du dessus
        var flipped = null, origin = { x: 50, y: 50 }, interacted = false, dealt = false, inView = false;

        var shadeOf = function (c) { return c.querySelector(".deck-shade"); };
        var stateAt = function (i) { return i < STACK.length ? STACK[i] : HIDDEN; };
        var place = function (card, i, dur) {
            var s = stateAt(i);
            var props = { x: 0, y: 0, xPercent: 0, yPercent: s.yPercent, scale: s.scale, rotation: s.rotation, autoAlpha: i < STACK.length ? 1 : 0 };
            gsap.set(card, { zIndex: order.length - i });
            if (!dur) { gsap.set(card, props); gsap.set(shadeOf(card), { opacity: s.shade }); return; }
            gsap.to(card, Object.assign(props, { duration: dur * D, ease: "expo.out", overwrite: "auto" }));
            gsap.to(shadeOf(card), { opacity: s.shade, duration: dur * D, ease: "expo.out", overwrite: "auto" });
        };
        var layout = function (dur, skip) {
            order.forEach(function (c, i) { if (c !== skip) place(c, i, dur); });
        };
        var update = function () {
            var n = order.length, k = n ? cards.filter(function (c) { return order.indexOf(c) >= 0; }).indexOf(order[0]) + 1 : 0;
            var pad = function (v) { return (v < 10 ? "0" : "") + v; };
            count.textContent = pad(k) + " / " + pad(n);
            hint.textContent = lang() ? "Swipe the card · click for details" : "Glisse la carte · clique pour les détails";
            cards.forEach(function (c) {
                var top = c === order[0];
                c.setAttribute("aria-hidden", top ? "false" : "true");
                c.inert = !top;
            });
        };
        var stopHint = function () { interacted = true; };

        // ----- retourner -----
        var flip = function (card, at) {
            if (flipped || !card) return;
            flipped = card;
            origin = at || { x: 50, y: 50 };
            var back = card.querySelector(".deck-back");
            back.setAttribute("aria-hidden", "false");
            gsap.to(card, { x: 0, y: 0, rotation: 0, duration: 0.4 * D, ease: "power3.out", overwrite: "auto" });
            gsap.fromTo(back, { clipPath: "circle(0% at " + origin.x + "% " + origin.y + "%)" },
                { clipPath: "circle(150% at " + origin.x + "% " + origin.y + "%)", duration: 0.85 * D, ease: "expo.out", overwrite: "auto" });
            gsap.fromTo(back.querySelectorAll(".deck-in"), { y: 18, autoAlpha: 0 },
                { y: 0, autoAlpha: 1, duration: 0.7 * D, ease: "expo.out", stagger: 0.05, delay: 0.1 * D });
            setTimeout(function () { var b = back.querySelector(".deck-close"); if (b) b.focus({ preventScroll: true }); }, 200);
            stopHint();
        };
        var unflip = function (instant) {
            if (!flipped) return;
            var back = flipped.querySelector(".deck-back");
            back.setAttribute("aria-hidden", "true");
            flipped = null;
            if (instant) {
                gsap.killTweensOf(back);
                gsap.set(back, { clipPath: "circle(0% at 50% 50%)" });
                gsap.set(back.querySelectorAll(".deck-in"), { autoAlpha: 0 });
                return;
            }
            gsap.to(back, { clipPath: "circle(0% at " + origin.x + "% " + origin.y + "%)", duration: 0.6 * D, ease: "power3.inOut", overwrite: "auto",
                onComplete: function () { gsap.set(back.querySelectorAll(".deck-in"), { autoAlpha: 0 }); } });
        };

        // ----- suivant / précédent -----
        var next = function (dir, velocity) {
            if (order.length < 2) return;
            dir = dir || -1;
            unflip(true);
            var card = order.shift();
            order.push(card);
            var r = card.getBoundingClientRect();
            var x = gsap.getProperty(card, "x");
            var target = dir > 0 ? x + (innerWidth - r.left) + 80 : x - r.right - 80;
            gsap.set(card, { zIndex: order.length + 1 });
            gsap.to(card, {
                x: target, y: velocity ? "+=" + velocity * 0.1 : -24,
                rotation: gsap.utils.clamp(-40, 40, target * 0.06),
                duration: (velocity !== undefined ? 0.45 : 0.6) * D, ease: velocity !== undefined ? "power2.out" : "power3.inOut", overwrite: "auto",
                onComplete: function () {
                    if (order[0] === card) return;
                    gsap.set(card, { x: 0, y: 0, autoAlpha: 0 });
                    place(card, order.indexOf(card), 0.5);
                }
            });
            layout(0.75, card);
            update();
            stopHint();
        };
        var prev = function () {
            if (order.length < 2) return;
            unflip(true);
            var card = order.pop();
            order.unshift(card);
            var r = stage.getBoundingClientRect();
            gsap.killTweensOf(card);
            gsap.set(card, { zIndex: order.length + 1, x: -r.right - 80, y: -24, xPercent: 0, yPercent: 0, scale: 1, rotation: -24, autoAlpha: 1 });
            gsap.set(shadeOf(card), { opacity: 0 });
            gsap.to(card, { x: 0, y: 0, rotation: 0, duration: 0.85 * D, ease: "expo.out",
                onComplete: function () { gsap.set(card, { zIndex: order.length }); } });
            layout(0.75, card);
            update();
            stopHint();
        };

        // ----- glisser la carte du dessus -----
        var drag = null, moved = false;
        stage.addEventListener("pointerdown", function (e) {
            var card = order[0];
            if (!card || flipped || e.button > 0 || !card.contains(e.target) || e.target.closest(".deck-back")) return;
            drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, lx: e.clientX, lt: performance.now(), vx: 0, active: false, card: card };
            moved = false;
            gsap.killTweensOf(card, "x,y,rotation");
        });
        window.addEventListener("pointermove", function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
            if (!drag.active) {
                if (Math.abs(dx) < 6) {
                    if (Math.abs(dy) > 10) drag = null; // l'utilisateur fait défiler la page
                    return;
                }
                drag.active = true; moved = true;
                try { stage.setPointerCapture(e.pointerId); } catch (err) {}
            }
            var now = performance.now(), dt = Math.max(1, now - drag.lt);
            drag.vx = (e.clientX - drag.lx) / dt * 1000;
            drag.lx = e.clientX; drag.lt = now;
            gsap.set(drag.card, { x: dx, y: FINE ? dy * 0.4 : 0, rotation: dx * 0.06 });
            var under = order[1];
            if (under) {
                var p = Math.min(1, Math.abs(dx) / (drag.card.offsetWidth * 0.6)), s = STACK[1];
                gsap.set(under, { scale: s.scale + (1 - s.scale) * p, rotation: s.rotation * (1 - p), yPercent: s.yPercent * (1 - p) });
                gsap.set(shadeOf(under), { opacity: s.shade * (1 - p) });
            }
        });
        var endDrag = function (e) {
            if (!drag || e.pointerId !== drag.id) return;
            var d = drag; drag = null;
            if (!d.active) return;
            var dx = gsap.getProperty(d.card, "x");
            var fast = Math.abs(d.vx) > 800;
            if (fast || Math.abs(dx) > d.card.offsetWidth * 0.3) {
                next(fast ? Math.sign(d.vx) : Math.sign(dx) || -1, 0);
            } else {
                gsap.to(d.card, { x: 0, y: 0, rotation: 0, duration: 1 * D, ease: "elastic.out(1, 0.6)", overwrite: "auto" });
                layout(0.9, d.card);
            }
            setTimeout(function () { moved = false; }, 60);
        };
        window.addEventListener("pointerup", endDrag);
        window.addEventListener("pointercancel", endDrag);

        // ----- clics : retourner, fermer, galerie -----
        stage.addEventListener("click", function (e) {
            var card = e.target.closest(".project-card");
            if (!card) return;
            if (moved) { e.preventDefault(); e.stopPropagation(); return; }
            if (e.target.closest(".deck-close")) { e.preventDefault(); unflip(false); wrap.focus({ preventScroll: true }); return; }
            var imgBtn = e.target.closest(".btn-images");
            if (imgBtn) {
                // la galerie dépliable est remplacée par la galerie plein écran
                e.preventDefault(); e.stopPropagation();
                var car = card.querySelector(".proj-carousel");
                if (car && window.openModalFromCarousel) window.openModalFromCarousel(car.id, 0);
                return;
            }
            if (e.target.closest(".deck-back")) return;
            if (card !== order[0]) return;
            e.preventDefault(); e.stopPropagation();
            var r = card.getBoundingClientRect();
            var at = e.detail === 0 ? { x: 50, y: 50 } : { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 };
            flip(card, at);
        }, true);

        wrap.querySelector(".deck-next").addEventListener("click", function () { next(-1); });
        wrap.querySelector(".deck-prev").addEventListener("click", prev);
        wrap.addEventListener("keydown", function (e) {
            if (e.key === "ArrowRight") { e.preventDefault(); next(-1); }
            else if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
            else if (e.key === "Escape" && flipped) { unflip(false); wrap.focus({ preventScroll: true }); }
            else if ((e.key === "Enter" || e.key === " ") && e.target === wrap) { e.preventDefault(); flip(order[0]); }
        });

        // ----- filtres -----
        var filter = function (f) {
            unflip(true);
            order = cards.filter(function (c) {
                var ok = f === "all" || (c.getAttribute("data-category") || "").indexOf(f) >= 0;
                c.classList.toggle("is-filtered", !ok);
                return ok;
            });
            order.forEach(function (c, i) {
                gsap.set(c, { autoAlpha: 0, y: 60, rotation: [-10, 8, -5][i] || 0 });
                place(c, i, 0.9);
            });
            update();
        };

        // ----- entrée : les cartes sont distribuées par le bas -----
        layout(0);
        update();
        if (!REDUCED) {
            var first = order.slice(0, STACK.length).reverse();
            gsap.set(first, { autoAlpha: 0 });
            ST.create({
                trigger: stage, start: "top 80%", once: true,
                onEnter: function () {
                    var tl = gsap.timeline({ onComplete: function () { dealt = true; } });
                    first.forEach(function (c, k) {
                        var depth = order.indexOf(c);
                        tl.fromTo(c, { y: Math.min(innerHeight * 0.5, 480), rotation: [-14, 10, -6][k] || 0, autoAlpha: 1 },
                            { y: 0, rotation: STACK[depth].rotation, duration: 1.1, ease: "expo.out", immediateRender: false }, k * 0.08);
                    });
                }
            });
            // petit mouvement de la carte pour montrer qu'elle se glisse
            ST.create({ trigger: stage, start: "top bottom", end: "bottom top", onToggle: function (st) { inView = st.isActive; } });
            var wiggles = 0;
            var wiggle = function () {
                if (interacted || wiggles >= 3) return;
                if (dealt && inView && !flipped && !drag && !document.hidden) {
                    wiggles++;
                    gsap.timeline()
                        .to(order[0], { x: -28, rotation: -2.2, duration: 0.42, ease: "power2.out" })
                        .to(order[0], { x: 20, rotation: 1.4, duration: 0.5, ease: "power2.inOut" })
                        .to(order[0], { x: 0, rotation: 0, duration: 1, ease: "elastic.out(1, 0.5)" });
                }
                gsap.delayedCall(6, wiggle);
            };
            gsap.delayedCall(3, wiggle);
        }

        // la langue change : on remet le texte d'aide à jour
        var langBtn = document.getElementById("lang-toggle-btn");
        if (langBtn) langBtn.addEventListener("click", function () { setTimeout(update, 0); });

        window.projectDeck = {
            current: function () { return cards.indexOf(order[0]); },
            filter: filter,
            next: next,
            prev: prev
        };
    }

    /* ------------------------------------------------------------------
       Curseur
       ------------------------------------------------------------------ */
    function setupCursor() {
        var dot = document.querySelector(".cursor-dot");
        var label = document.querySelector(".cursor-label");
        if (!dot || !label) return;

        if (!window.projectDeck) document.querySelectorAll(".project-cover").forEach(function (el) { el.dataset.cursor = "Voir"; });
        document.querySelectorAll(".cert-thumb").forEach(function (el) { el.dataset.cursor = "Ouvrir"; });
        document.querySelectorAll(".carousel-slide").forEach(function (el) { el.dataset.cursor = "Zoom"; });

        root.classList.add("has-cursor");
        gsap.set([dot, label], { xPercent: -50, yPercent: -50, x: -100, y: -100 });
        gsap.set(label, { scale: 0 });

        var dx = gsap.quickTo(dot, "x", { duration: 0.18, ease: "power3" });
        var dy = gsap.quickTo(dot, "y", { duration: 0.18, ease: "power3" });
        var lx = gsap.quickTo(label, "x", { duration: 0.5, ease: "power3" });
        var ly = gsap.quickTo(label, "y", { duration: 0.5, ease: "power3" });
        var state = "", visible = false;

        var setState = function (s, text) {
            if (s === state) return;
            state = s;
            if (s.indexOf("label") === 0) {
                label.textContent = text;
                gsap.to(dot, { scale: 0, duration: 0.3, ease: "power3.out", overwrite: "auto" });
                gsap.to(label, { scale: 1, duration: 0.5, ease: "expo.out", overwrite: "auto" });
            } else {
                gsap.to(dot, { scale: s === "hover" ? 4 : 1, duration: 0.45, ease: "expo.out", overwrite: "auto" });
                gsap.to(label, { scale: 0, duration: 0.3, ease: "power3.out", overwrite: "auto" });
            }
        };

        window.addEventListener("pointermove", function (e) {
            if (!visible) {
                visible = true;
                gsap.set([dot, label], { x: e.clientX, y: e.clientY });
                gsap.to([dot, label], { opacity: 1, duration: 0.3 });
            }
            dx(e.clientX); dy(e.clientY); lx(e.clientX); ly(e.clientY);
            var t = e.target.closest ? e.target.closest("[data-cursor]") : null;
            if (t) setState("label:" + t.dataset.cursor, t.dataset.cursor);
            else if (e.target.closest && e.target.closest("a, button, [role='button'], label, input, textarea, .filter-btn")) setState("hover");
            else setState("");
        }, { passive: true });

        root.addEventListener("mouseleave", function () {
            visible = false;
            gsap.to([dot, label], { opacity: 0, duration: 0.2 });
        });
        window.addEventListener("pointerdown", function () {
            gsap.to(dot, { scale: state === "hover" ? 3 : 0.7, duration: 0.15 });
        });
        window.addEventListener("pointerup", function () {
            gsap.to(dot, { scale: state === "hover" ? 4 : state ? 0 : 1, duration: 0.3, ease: "expo.out" });
        });
    }

    /* ------------------------------------------------------------------
       Boutons
       ------------------------------------------------------------------ */
    // Chaque texte de bouton / lien de menu est doublé pour « rouler » au survol.
    // Un observateur refait la découpe quand la langue change le texte.
    function setupRolls() {
        if (REDUCED) return;
        var rollify = function (el) {
            Array.prototype.slice.call(el.childNodes).forEach(function (n) {
                if (n.nodeType !== 3 || !n.textContent.trim()) return;
                var text = n.textContent.trim();
                var lead = /^\s/.test(n.textContent) ? " " : "";
                var trail = /\s$/.test(n.textContent) ? " " : "";
                var outer = document.createElement("span");
                outer.className = "roll";
                var inner = document.createElement("span");
                inner.className = "roll-inner";
                inner.setAttribute("data-text", text);
                inner.textContent = text;
                outer.appendChild(inner);
                var frag = document.createDocumentFragment();
                if (lead) frag.appendChild(document.createTextNode(lead));
                frag.appendChild(outer);
                if (trail) frag.appendChild(document.createTextNode(trail));
                el.replaceChild(frag, n);
            });
        };
        var targets = document.querySelectorAll(".btn, .nav li a, .proj-btn > span");
        var mo = new MutationObserver(function (list) {
            list.forEach(function (m) { rollify(m.target); });
        });
        targets.forEach(function (el) {
            if (el.classList.contains("btn")) el.classList.add("btn-fill");
            rollify(el);
            mo.observe(el, { childList: true });
        });
    }

    function setupMagnetic() {
        document.querySelectorAll(".btn, .filter-btn, .lang-toggle-btn").forEach(function (el) {
            var strength = 0.25;
            var qx = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3" });
            var qy = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3" });
            el.addEventListener("pointermove", function (e) {
                var r = el.getBoundingClientRect();
                qx((e.clientX - (r.left + r.width / 2)) * strength);
                qy((e.clientY - (r.top + r.height / 2)) * strength);
            });
            el.addEventListener("pointerleave", function () {
                qx(0); qy(0);
            });
        });
    }

    function setupGrain() {
        var g = document.createElement("div");
        g.className = "grain";
        g.setAttribute("aria-hidden", "true");
        document.body.appendChild(g);
    }
})();
