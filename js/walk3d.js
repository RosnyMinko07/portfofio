/* =====================================================================
   Promenade 3D (ordinateur uniquement)
   Le défilement fait avancer le visiteur sur un chemin de nuit éclairé.
   Chaque section du site est une étape avec son propre décor.
   Sur mobile, tablette ou avec « réduire les animations », rien n'est chargé.
   ===================================================================== */
(function () {
    "use strict";

    var root = document.documentElement;
    if (!root.classList.contains("walk")) return;
    // Téléphone / tablette : même promenade, rendu un peu allégé
    var TOUCH = root.classList.contains("walk-touch");

    var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
    var s = document.createElement("script");
    s.src = THREE_URL;
    s.crossOrigin = "anonymous";
    s.referrerPolicy = "no-referrer";
    s.onload = function () { try { start(); } catch (e) { fallback(); } };
    s.onerror = fallback;
    document.head.appendChild(s);

    function fallback() {
        root.classList.remove("walk");
        var c = document.getElementById("walk-canvas");
        if (c) c.remove();
    }

    // Les sections qui forment les étapes, dans l'ordre de la page
    var STAGE_IDS = ["home", "about", "services", "process", "skills", "portfolio", "certifications", "contact"];

    function start() {
        var THREE = window.THREE;
        var stops = STAGE_IDS.map(function (id) { return document.getElementById(id); }).filter(Boolean);
        if (stops.length < 2) { fallback(); return; }
        var N = stops.length;
        var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

        // ---------- Rendu ----------
        var canvas = document.createElement("canvas");
        canvas.id = "walk-canvas";
        canvas.setAttribute("aria-hidden", "true");
        document.body.prepend(canvas);
        var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !TOUCH, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TOUCH ? 1.25 : 1.5));
        renderer.setClearColor(0x12161f);
        renderer.outputEncoding = THREE.sRGBEncoding;
        var scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x12161f, 9, 46);
        var camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);

        var tex = (function () {
            var c = document.createElement("canvas"); c.width = c.height = 64;
            var g = c.getContext("2d"), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
            grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,.8)"); grd.addColorStop(1, "rgba(255,255,255,0)");
            g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
            return new THREE.CanvasTexture(c);
        })();
        var glowMat = function (size, color, extra) {
            var o = { size: size, map: tex, transparent: true, depthWrite: false, color: color, blending: THREE.AdditiveBlending };
            for (var k in extra) o[k] = extra[k];
            return new THREE.PointsMaterial(o);
        };
        var points = function (arr, mat) { return new THREE.Points(new THREE.BufferGeometry().setFromPoints(arr), mat); };
        var seed = 7;
        var rnd = function () { return (seed = seed * 16807 % 2147483647) / 2147483647; };

        // ---------- Le chemin ----------
        var EYE = 1.6, STEP = 15;
        var ctrl = [new THREE.Vector3(0, EYE, 12)];
        for (var i = 0; i <= N; i++) {
            var x = i === 0 ? 0 : (i % 2 ? -3 : 2.6) * (i === N ? 0 : 1);
            ctrl.push(new THREE.Vector3(x, EYE, 2 - i * STEP));
        }
        var path = new THREE.CatmullRomCurve3(ctrl, false, "centripetal");
        var LEN = path.getLength();
        // Position de chaque étape sur le chemin (point de contrôle i+1)
        var U = [];
        for (i = 0; i < N; i++) U.push(uOfPoint(ctrl[i + 1]));
        U[0] = 0;
        var U_END = 0.97;

        function uOfPoint(v) {
            // recherche de la position la plus proche sur la courbe
            var best = 0, bd = Infinity;
            for (var k = 0; k <= 800; k++) {
                var d = path.getPointAt(k / 800).distanceToSquared(v);
                if (d < bd) { bd = d; best = k / 800; }
            }
            return best;
        }
        var up = new THREE.Vector3(0, 1, 0);
        function frameAt(u) {
            var p = path.getPointAt(u), t = path.getTangentAt(u).normalize();
            return { p: p, t: t, side: new THREE.Vector3().crossVectors(t, up).normalize() };
        }
        function onGround(v, y) { return new THREE.Vector3(v.x, y || 0, v.z); }

        // Sol et ciel
        var grid = new THREE.GridHelper(400, 200, 0x2b3546, 0x1d2430);
        grid.position.set(0, 0, -LEN / 2); scene.add(grid);
        var stars = [];
        for (i = 0; i < (TOUCH ? 800 : 1400); i++) stars.push(new THREE.Vector3((rnd() - 0.5) * 160, 6 + rnd() * 45, 20 - rnd() * (LEN + 60)));
        scene.add(points(stars, new THREE.PointsMaterial({ size: 0.22, map: tex, transparent: true, depthWrite: false, color: 0x94a3b8, fog: false })));

        // Bordures lumineuses du chemin et lampadaires
        var trail = [], heads = [], lampM = [];
        var steps = Math.floor(LEN / 0.55);
        for (i = 0; i <= steps; i++) {
            var f = frameAt(i / steps);
            trail.push(onGround(f.p.clone().addScaledVector(f.side, -1.1), 0.03), onGround(f.p.clone().addScaledVector(f.side, 1.1), 0.03));
            if (i % 11 === 5 && i / steps > 0.03) {
                [-2.3, 2.3].forEach(function (sd) {
                    var b = onGround(f.p.clone().addScaledVector(f.side, sd));
                    lampM.push(new THREE.Matrix4().makeTranslation(b.x, 1.15, b.z));
                    heads.push(new THREE.Vector3(b.x, 2.35, b.z));
                });
            }
        }
        scene.add(points(trail, glowMat(0.09, 0x8fb8ff)));
        var poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.035, 2.3, 6), new THREE.MeshBasicMaterial({ color: 0x3a4659 }), lampM.length);
        lampM.forEach(function (m, k) { poles.setMatrixAt(k, m); });
        scene.add(poles);
        scene.add(points(heads, glowMat(0.7, 0xe8efff)));

        var edgeMat = new THREE.LineBasicMaterial({ color: 0xdbe6f5, transparent: true, opacity: 0.55 });
        var ghostMat = new THREE.MeshBasicMaterial({ color: 0x8fb8ff, transparent: true, opacity: 0.07, depthWrite: false });
        function glassBox(w, h, d) {
            var geo = new THREE.BoxGeometry(w, h, d), g = new THREE.Group();
            g.add(new THREE.Mesh(geo, ghostMat));
            g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
            return g;
        }
        function at(stage, ahead, side, y) {
            var f = frameAt(U[stage]);
            var c = f.p.clone().addScaledVector(f.t, ahead).addScaledVector(f.side, side);
            c.y = y; return c;
        }
        var animated = []; // fonctions appelées à chaque image (t = temps)

        // ---- Étape : Accueil — globe de connexions derrière le portrait ----
        var globe = new THREE.Group(), GR = 1.6, GN = 720, gp = [];
        for (i = 0; i < GN; i++) {
            var gy = 1 - (i / (GN - 1)) * 2, gr = Math.sqrt(1 - gy * gy), th = i * Math.PI * (3 - Math.sqrt(5));
            gp.push(new THREE.Vector3(Math.cos(th) * gr * GR, gy * GR, Math.sin(th) * gr * GR));
        }
        globe.add(points(gp, new THREE.PointsMaterial({ size: 0.05, map: tex, transparent: true, depthWrite: false, color: 0xdbe6f5 })));
        var seg = [];
        for (i = 0; i < GN; i++) {
            var kk = 0;
            for (var j = i + 1; j < GN && kk < 3; j++) if (gp[i].distanceTo(gp[j]) < 0.27) { seg.push(gp[i], gp[j]); kk++; }
        }
        globe.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: 0x8fb8ff, transparent: true, opacity: 0.16 })));
        var act = [];
        for (i = 0; i < 26; i++) act.push(gp[(i * 977) % GN].clone().multiplyScalar(1.004));
        var actMat = glowMat(0.16, 0x8fb8ff);
        globe.add(points(act, actMat));
        scene.add(globe);
        animated.push(function (t) { globe.rotation.y = t * 0.1; actMat.size = 0.12 + Math.sin(t * 2.2) * 0.05; });

        // ---- Étape : À propos — une ligne de temps, anneaux à traverser ----
        if (N > 1) {
            for (i = 0; i < 5; i++) {
                var ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.025, 8, 80), new THREE.MeshBasicMaterial({ color: 0xdbe6f5, transparent: true, opacity: 0.6 - i * 0.08 }));
                var rf = frameAt(clamp(U[1] + 0.006 + i * 0.006, 0, 1));
                ring.position.copy(rf.p); ring.position.y = EYE;
                ring.lookAt(rf.p.clone().add(rf.t));
                scene.add(ring);
            }
        }

        // ---- Étape : Services — formes en fil de fer qui flottent ----
        if (N > 2) {
            var shapes = [new THREE.IcosahedronGeometry(0.8, 0), new THREE.OctahedronGeometry(0.8, 0), new THREE.TetrahedronGeometry(0.9, 0), new THREE.DodecahedronGeometry(0.75, 0)];
            shapes.forEach(function (geo, k) {
                var m = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
                m.position.copy(at(2, 5 + k * 3, (k % 2 ? -1 : 1) * (3.2 + (k % 3) * 0.5), 2.4));
                scene.add(m);
                animated.push(function (t) { m.rotation.x = t * 0.3 + k; m.rotation.y = t * 0.4; m.position.y = 2.4 + Math.sin(t + k) * 0.25; });
            });
        }

        // ---- Étape : Processus — des marches lumineuses qui montent ----
        if (N > 3) {
            for (i = 0; i < 5; i++) {
                var stp = glassBox(1.4, 0.3 + i * 0.45, 1.4);
                var sp = at(3, 4 + i * 1.8, -3.6, 0);
                stp.position.set(sp.x, (0.3 + i * 0.45) / 2, sp.z);
                scene.add(stp);
                var dot = points([new THREE.Vector3(0, (0.3 + i * 0.45) / 2 + 0.25, 0)], glowMat(0.5, 0x8fb8ff));
                stp.add(dot);
            }
        }

        // ---- Étape : Compétences — quatre piliers avec des orbites ----
        if (N > 4) {
            [6, 5, 5, 6].forEach(function (count, k) {
                var h = 2.6 + k * 0.5, g = glassBox(0.8, h, 0.8);
                var pp = at(4, 3 + k * 2.6, (k % 2 ? 1 : -1) * (3 + (k % 2) * 0.6), 0);
                g.position.set(pp.x, h / 2, pp.z);
                var dots = [];
                for (var q = 0; q < count * 4; q++) dots.push(new THREE.Vector3(Math.cos(q) * 0.9, (q / (count * 4)) * h - h / 2, Math.sin(q) * 0.9));
                var orbit = points(dots, glowMat(0.12, 0x8fb8ff));
                g.add(orbit); scene.add(g);
                animated.push(function (t) { orbit.rotation.y = t * (0.4 + k * 0.1); });
            });
        }

        // ---- Étape : Projets — un écran qui montre le projet regardé ----
        // Pendant la section Projets, un écran flotte dans la marge à côté du
        // panneau et affiche la couverture de la carte projet au milieu de l'écran.
        // Il alterne de côté : 1er projet à droite, 2e à gauche, 3e à droite…
        if (N > 5) {
            var loader = new THREE.TextureLoader();
            var panel = document.querySelector("#portfolio > .container") || stops[5];
            var cards = [].slice.call(document.querySelectorAll("#portfolio .project-card"));
            var covers = cards.map(function (c) { var im = c.querySelector(".project-cover img"); return im ? im.getAttribute("src") : null; });
            var texCache = {};
            var board = new THREE.Group();
            var screenMat = new THREE.MeshBasicMaterial({ color: 0x1d2430, transparent: true, opacity: 0, depthTest: false });
            var frameMat = new THREE.MeshBasicMaterial({ color: 0x8fb8ff, transparent: true, opacity: 0, depthTest: false });
            var screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), screenMat);
            var boardFrame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), frameMat);
            boardFrame.position.z = -0.01;
            screen.renderOrder = 11; boardFrame.renderOrder = 10;
            board.add(boardFrame, screen);
            board.visible = false;
            scene.add(board);
            var aspect = 10 / 16;
            var sizeBoard = function () { screen.scale.set(1, aspect, 1); boardFrame.scale.set(1.04, aspect + 0.04, 1); };
            sizeBoard();

            var shown = -1, wanted = 0, side = 1, fade = 0, vis = 0, D = 7, ray = new THREE.Vector3(), fwd = new THREE.Vector3();
            var getTex = function (src, cb) {
                if (texCache[src]) { if (texCache[src].image) cb(texCache[src]); return; }
                texCache[src] = loader.load(encodeURI(src), function (t) { t.encoding = THREE.sRGBEncoding; cb(t); });
            };
            covers.forEach(function (src) { if (src) getTex(src, function () {}); });
            var currentCard = function () {
                // Paquet de cartes : l'écran montre la carte du dessus
                if (window.projectDeck) return Math.max(0, window.projectDeck.current());
                var mid = innerHeight / 2, best = -1, bd = Infinity;
                cards.forEach(function (c, k) {
                    if (!covers[k] || c.offsetParent === null) return;
                    var r = c.getBoundingClientRect();
                    if (r.bottom < 0 || r.top > innerHeight) return;
                    var d = Math.abs((r.top + r.bottom) / 2 - mid);
                    if (d < bd) { bd = d; best = k; }
                });
                if (best < 0) best = covers.findIndex(function (s, k) { return s && cards[k].offsetParent !== null; });
                return Math.max(best, 0);
            };
            // Rang du projet parmi les cartes affichées (le filtre peut en masquer)
            var sideOf = function (k) {
                var n = 0;
                for (var q = 0; q < k; q++) if (covers[q] && cards[q].offsetParent !== null) n++;
                return n % 2 === 0 ? 1 : -1;
            };
            var showCover = function (k) {
                getTex(covers[k], function (t) {
                    if (wanted !== k) return;
                    shown = k; side = sideOf(k);
                    screenMat.map = t; screenMat.color.set(0xffffff); screenMat.needsUpdate = true;
                    aspect = t.image.height / t.image.width; sizeBoard();
                });
            };
            animated.push(function (t, dt) {
                var r = panel.getBoundingClientRect();
                var marg = side > 0 ? innerWidth - r.right : r.left;
                var wpx = Math.min(marg - 64, 440);
                if (wpx * aspect > innerHeight * 0.6) wpx = innerHeight * 0.6 / aspect;
                var ok = r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5 && wpx > 120;
                vis = clamp(vis + (ok ? dt : -dt) * 4, 0, 1);
                board.visible = vis > 0;
                if (!board.visible) return;
                // Écran posé dans la marge, à 7 m devant le visiteur
                camera.updateMatrixWorld();
                var cxp = side > 0 ? r.right + marg / 2 : marg / 2;
                ray.set((cxp / innerWidth) * 2 - 1, -((innerHeight * 0.5 + Math.sin(t * 0.8) * 4) / innerHeight) * 2 + 1, 0.5)
                    .unproject(camera).sub(camera.position).normalize();
                camera.getWorldDirection(fwd);
                board.position.copy(camera.position).addScaledVector(ray, D / ray.dot(fwd));
                board.quaternion.copy(camera.quaternion);
                board.scale.setScalar(wpx * 2 * Math.tan(camera.fov * Math.PI / 360) * D / innerHeight);
                var k = currentCard();
                if (k !== wanted) wanted = k;
                if (wanted !== shown) {
                    fade = Math.max(0, fade - dt * 5);
                    if (fade === 0) showCover(wanted);
                } else fade = Math.min(1, fade + dt * 4);
                screenMat.opacity = fade * vis;
                frameMat.opacity = 0.3 * vis * fade;
            });
        }

        // ---- Étape : Certifications — cadres suspendus qui tournent ----
        if (N > 6) {
            for (i = 0; i < 3; i++) {
                (function (k) {
                    var g = new THREE.Group();
                    var fr = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.4, 1)), edgeMat);
                    g.add(fr);
                    g.add(points([new THREE.Vector3(0, 0, 0)], glowMat(1.2, 0xe8efff, { opacity: 0.6 })));
                    g.position.copy(at(6, 4 + k * 3.2, (k % 2 ? -1 : 1) * 3.2, 2.6));
                    scene.add(g);
                    animated.push(function (t) { g.rotation.y = t * 0.6 + k; });
                })(i);
            }
        }

        // ---- Étape : Contact — un portail au bout du chemin ----
        var portalGlow;
        (function () {
            var endF = frameAt(U_END);
            var c = path.getPointAt(1);
            var portal = new THREE.Group();
            var white = new THREE.MeshBasicMaterial({ color: 0xe8efff });
            portal.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.07, 10, 90, Math.PI), white));
            [-2.6, 2.6].forEach(function (x) {
                var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 10), white);
                leg.position.set(x, -0.8, 0); portal.add(leg);
            });
            portalGlow = glowMat(9, 0x8fb8ff, { opacity: 0.55 });
            portal.add(points([new THREE.Vector3(0, 0.4, -0.2)], portalGlow));
            portal.position.set(c.x, 1.6, c.z - 4);
            portal.lookAt(endF.p.x, 1.6, endF.p.z);
            scene.add(portal);
            animated.push(function (t) { portalGlow.opacity = 0.45 + Math.sin(t * 1.6) * 0.12; });
        })();

        // ---------- Défilement → position sur le chemin ----------
        var anchors = [];
        function computeAnchors() {
            var max = Math.max(1, root.scrollHeight - innerHeight);
            anchors = stops.map(function (el, k) {
                if (k === 0) return 0;
                var top = el.getBoundingClientRect().top + scrollY;
                return clamp(top - innerHeight * 0.75, 0, max);
            });
            anchors.push(max);
        }
        var UU = U.concat([U_END]);
        function uFromScroll(y) {
            for (var k = 0; k < anchors.length - 1; k++) {
                if (y <= anchors[k + 1]) {
                    var t = clamp((y - anchors[k]) / Math.max(1, anchors[k + 1] - anchors[k]), 0, 1);
                    return UU[k] + (UU[k + 1] - UU[k]) * t * t * (3 - 2 * t);
                }
            }
            return U_END;
        }

        // Le globe se place derrière le portrait, vu depuis le point de départ
        var portrait = document.querySelector(".home .home-img img");
        function placeGlobe() {
            var p0 = path.getPointAt(0);
            camera.position.copy(p0); camera.lookAt(path.getPointAt(0.008));
            camera.updateMatrixWorld();
            var r = portrait ? portrait.getBoundingClientRect() : null;
            var top = r ? r.top + scrollY : 0;
            // Sur mobile la photo est sous le texte, hors du premier écran :
            // le globe se place alors en haut, derrière le titre
            if (!r || top + r.height * 0.3 > innerHeight) {
                r = { left: innerWidth * 0.2, width: innerWidth * 0.6, height: innerWidth * 0.6 / 0.62 };
                top = innerHeight * 0.32 - r.height * 0.28;
            }
            // Centré sur le visage (haut de la photo), comme un halo
            var ndc = new THREE.Vector3(((r.left + r.width * 0.53) / innerWidth) * 2 - 1, -((top + r.height * 0.28) / innerHeight) * 2 + 1, 0.5);
            var dir = ndc.unproject(camera).sub(camera.position).normalize();
            var D = 8;
            globe.position.copy(camera.position).addScaledVector(dir, D);
            var hWorld = 2 * Math.tan(camera.fov * Math.PI / 360) * D;
            var px = Math.min(r.width, r.height) * 0.62;
            globe.scale.setScalar((px * 0.62 * hWorld / innerHeight) / GR);
        }

        function layout() {
            renderer.setSize(innerWidth, innerHeight, false);
            camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
            computeAnchors(); placeGlobe();
            if (!running) renderStatic();
        }

        // ---------- Marche ----------
        var mouse = { x: 0, y: 0, sx: 0, sy: 0 };
        addEventListener("pointermove", function (e) { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });
        var cam = { u: uFromScroll(scrollY), amp: 0, phase: 0 };
        var look = new THREE.Vector3();
        var last = performance.now(), elapsed = 0, running = false;

        function place(dt, smooth) {
            var target = uFromScroll(scrollY), prev = cam.u;
            cam.u = smooth ? cam.u + (target - cam.u) * Math.min(1, dt * 3.2) : target;
            var moved = Math.abs(cam.u - prev) * LEN;
            cam.phase += moved * Math.PI / 0.75;
            var speed = dt > 0 ? moved / dt : 0;
            cam.amp += (Math.min(speed * 0.012, 0.07) - cam.amp) * Math.min(1, dt * 5);
            if (!smooth) cam.amp = 0;
            var p = path.getPointAt(cam.u);
            camera.position.set(p.x, p.y + Math.abs(Math.sin(cam.phase)) * cam.amp, p.z);
            look.copy(path.getPointAt(Math.min(cam.u + 0.008, 1)));
            camera.lookAt(look);
            var k = smooth ? Math.min(1, dt * 4) : 1;
            mouse.sx += (mouse.x - mouse.sx) * k; mouse.sy += (mouse.y - mouse.sy) * k;
            camera.rotateY(-mouse.sx * 0.35);
            camera.rotateX(-mouse.sy * 0.16);
            camera.rotateZ(Math.sin(cam.phase) * cam.amp * 0.12);
        }
        function renderStatic() { place(0, false); renderer.render(scene, camera); }
        function frame(now) {
            if (!running) return;
            var dt = Math.min((now - last) / 1000, 0.05); last = now; elapsed += dt;
            place(dt, true);
            for (var k = 0; k < animated.length; k++) animated[k](elapsed, dt);
            renderer.render(scene, camera);
            requestAnimationFrame(frame);
        }
        function play() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
        function pause() { running = false; }
        document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); else play(); });

        var langBtn = document.getElementById("lang-toggle-btn");

        var hint = document.createElement("div");
        hint.className = "walk-hint";
        hint.innerHTML = '<span class="mouse"></span><span class="txt"></span>';
        document.body.appendChild(hint);
        function hintText() {
            var en = window.currentLang === "en";
            hint.querySelector(".txt").textContent = TOUCH ? (en ? "Swipe to walk" : "Glisse pour avancer") : (en ? "Scroll to walk" : "Fais défiler pour avancer");
        }
        hintText();
        if (langBtn) langBtn.addEventListener("click", function () { setTimeout(hintText, 0); });

        function onScroll() {
            hint.style.opacity = scrollY > 60 ? 0 : 1;
        }
        addEventListener("scroll", onScroll, { passive: true });

        // Recalcule les ancres quand la page change de hauteur (images, carrousels…)
        var resizeTimer;
        function relayout() { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 120); }
        addEventListener("resize", relayout);
        if (window.ResizeObserver) new ResizeObserver(relayout).observe(document.body);
        addEventListener("load", relayout);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);

        layout();
        cam.u = uFromScroll(scrollY);
        onScroll();
        root.classList.add("walk-ready");
        play();
    }
})();
