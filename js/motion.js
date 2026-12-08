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
        setupRolls();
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
            ".about-content > .row > *", ".timeline-item", ".info-item",
            ".service-item", ".process-header-box > *", ".process-card",
            ".skill-pillar-card", ".portfolio-filters", ".project-card",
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
        document.querySelectorAll(".project-cover img, .cert-thumb img").forEach(function (img) {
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
       Curseur
       ------------------------------------------------------------------ */
    function setupCursor() {
        var dot = document.querySelector(".cursor-dot");
        var label = document.querySelector(".cursor-label");
        if (!dot || !label) return;

        document.querySelectorAll(".project-cover").forEach(function (el) { el.dataset.cursor = "Voir"; });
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
