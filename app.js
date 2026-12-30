/* ==========================================================================
   EyeTrain — 100% Offline 3D Eye & Star Cluster Background,
   Interactive Training Suite & Rule-Based Vision Diagnostic Engine
   Zero external dependencies. Zero API keys. Safe for file:// double-click.
   ========================================================================== */

(function () {
    "use strict";

    /* ----------------------------------------------------------------------
       1. PERSISTENT LOCAL LOG (localStorage only — never leaves browser)
       ---------------------------------------------------------------------- */
    const STORAGE_KEY = "eyetrain_local_log_v1";

    function loadLog() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return { sessions: 0, seconds: 0, last: "None yet" };
            const parsed = JSON.parse(raw);
            return {
                sessions: Number(parsed.sessions) || 0,
                seconds: Number(parsed.seconds) || 0,
                last: typeof parsed.last === "string" ? parsed.last : "None yet"
            };
        } catch (err) {
            return { sessions: 0, seconds: 0, last: "None yet" };
        }
    }

    function saveLog(log) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(log));
        } catch (err) {
            /* Storage disabled or full — ignore safely */
        }
    }

    function renderLog() {
        const log = loadLog();
        const sEl = document.getElementById("stat-sessions");
        const mEl = document.getElementById("stat-minutes");
        const lEl = document.getElementById("stat-last");
        if (sEl) sEl.textContent = String(log.sessions);
        if (mEl) mEl.textContent = (log.seconds / 60).toFixed(1);
        if (lEl) lEl.textContent = log.last;
    }

    /* ----------------------------------------------------------------------
       2. AUTO-ILLUMINATION CONTROL
       ---------------------------------------------------------------------- */
    const lightingSelect = document.getElementById("lighting-mode");

    function applyLighting(mode, exerciseAutoMode) {
        if (mode === "auto") {
            document.body.setAttribute("data-lighting", exerciseAutoMode || "balanced");
        } else {
            document.body.setAttribute("data-lighting", mode);
        }
    }

    if (lightingSelect) {
        lightingSelect.addEventListener("change", () => {
            applyLighting(lightingSelect.value, "balanced");
        });
    }

    /* ----------------------------------------------------------------------
       3. GPU RAY-TRACED 3D PHOTOREALISTIC HUMAN EYE & STAR CLUSTER (WebGL)
       True 3D sphere + refractive cornea dome + GLSL PBR iris + 3D blinking
       eyelids + rotating star cluster. 100% offline, zero external deps,
       works directly on file:/// double-click.
       ---------------------------------------------------------------------- */
    function init3DBackground() {
        const canvas = document.getElementById("bg-canvas");
        if (!canvas) return;

        const gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "high-performance" })
            || canvas.getContext("experimental-webgl");

        if (!gl) {
            return; // Graceful no-op if WebGL is disabled
        }

        const vertSrc = `
            attribute vec2 aPos;
            void main() {
                gl_Position = vec4(aPos, 0.0, 1.0);
            }
        `;

        const fragSrc = `
            precision highp float;

            uniform vec2 uRes;
            uniform float uTime;
            uniform float uScroll;
            uniform vec2 uMouse;
            uniform float uBlink;
            uniform float uScrollVel;

            // --- Fast deterministic hashes & 2D/3D FBM noise ---
            float hash21(vec2 p) {
                p = fract(p * vec2(123.34, 456.21));
                p += dot(p, p + 45.32);
                return fract(p.x * p.y);
            }

            float vnoise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                float a = hash21(i);
                float b = hash21(i + vec2(1.0, 0.0));
                float c = hash21(i + vec2(0.0, 1.0));
                float d = hash21(i + vec2(1.0, 1.0));
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }

            float fbm(vec2 p) {
                float v = 0.0;
                float a = 0.5;
                mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
                for (int i = 0; i < 5; i++) {
                    v += a * vnoise(p);
                    p = m * p * 2.04 + vec2(1.7, 9.2);
                    a *= 0.5;
                }
                return v;
            }

            mat3 rotY(float a) {
                float c = cos(a), s = sin(a);
                return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
            }

            mat3 rotX(float a) {
                float c = cos(a), s = sin(a);
                return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
            }

            // Procedural glowing 3D star cluster rotating at scroll pace
            vec3 starCluster(vec3 rd, float scrollRot, float t) {
                vec3 d = rotX(scrollRot * 0.35 + sin(t * 0.12) * 0.05) * rotY(scrollRot + t * 0.03) * rd;
                vec3 col = vec3(0.015, 0.022, 0.048);

                // Subtle deep cosmic nebula gradient
                float neb = fbm(d.xy * 2.6 + d.z * 1.4);
                col += vec3(0.022, 0.040, 0.078) * smoothstep(0.35, 0.88, neb);

                // Three layered parallax star shells
                for (int layer = 0; layer < 3; layer++) {
                    float fl = float(layer);
                    float scale = 28.0 + fl * 26.0;
                    vec2 uv = vec2(atan(d.z, d.x) * (scale * 0.3183), asin(clamp(d.y, -1.0, 1.0)) * (scale * 0.3183));
                    vec2 id = floor(uv + fl * 17.3);
                    vec2 gv = fract(uv + fl * 17.3) - 0.5;
                    float rnd = hash21(id);
                    if (rnd > 0.86) {
                        vec2 off = (vec2(hash21(id + 3.1), hash21(id + 7.4)) - 0.5) * 0.65;
                        float dist = length(gv - off);
                        float twinkle = 0.65 + 0.35 * sin(t * (1.2 + rnd * 3.0) + rnd * 62.0);
                        float size = (0.045 + fract(rnd * 91.7) * 0.055) / (1.0 + fl * 0.35);
                        float star = smoothstep(size, 0.0, dist) * twinkle;
                        vec3 sCol = mix(vec3(0.86, 0.92, 1.0), vec3(1.0, 0.95, 0.88), fract(rnd * 37.2));
                        col += sCol * star * (0.95 - fl * 0.22);
                    }
                }
                return col;
            }

            // Ray-sphere intersection (returns nearest positive distance, or -1)
            float hitSphere(vec3 ro, vec3 rd, float r) {
                float b = dot(ro, rd);
                float c = dot(ro, ro) - r * r;
                float h = b * b - c;
                if (h < 0.0) return -1.0;
                float t = -b - sqrt(h);
                return t > 0.0 ? t : -1.0;
            }

            // Detailed procedural scleral capillaries wrapping the 3D eyeball
            float scleralVeins(vec3 p) {
                float ang = atan(p.y, p.x);
                float r = length(p.xy);
                float fade = smoothstep(0.46, 0.72, r) * (1.0 - smoothstep(0.92, 1.05, r));
                float n1 = abs(fbm(vec2(ang * 4.5, r * 6.5) + vec2(p.z * 2.0)) - 0.5);
                float v1 = smoothstep(0.032, 0.004, n1);
                float n2 = abs(fbm(vec2(ang * 9.0 + 3.2, r * 11.0)) - 0.5);
                float v2 = smoothstep(0.025, 0.003, n2) * 0.6;
                return clamp((v1 + v2) * fade, 0.0, 1.0);
            }

            // Photorealistic chestnut-amber-mahogany 3D human iris shader
            vec3 shadeIris(vec2 iuv, float pupilR, float t, vec3 lightDir, vec3 nrm) {
                float r = length(iuv);
                float ang = atan(iuv.y, iuv.x);

                // Normalize radius inside iris [0..1]
                float rn = clamp(r / 0.44, 0.0, 1.0);

                // Pupil + soft velvety pupillary ruff
                if (r < pupilR) {
                    return vec3(0.004, 0.003, 0.003);
                }

                // Multi-frequency radial stroma fibers (infinite crispness!)
                float f1 = fbm(vec2(ang * 14.0, rn * 2.2));
                float f2 = fbm(vec2(ang * 38.0 + f1 * 0.9, rn * 4.8));
                float f3 = fbm(vec2(ang * 72.0 - f2 * 0.5, rn * 7.5));
                float fibers = f1 * 0.45 + f2 * 0.35 + f3 * 0.20;

                // Scalloped organic collarette zigzag ring
                float collarettePos = 0.42 + 0.035 * sin(ang * 13.0 + f1 * 4.0) + 0.018 * cos(ang * 23.0);
                float collarette = smoothstep(0.09, 0.0, abs(rn - collarettePos));

                // Contraction furrows (concentric dark rings in outer stroma)
                float furrows = pow(0.5 + 0.5 * sin(rn * 36.0 + f1 * 3.0), 4.0) * smoothstep(0.45, 0.85, rn);

                // Organic dark crypts
                float cryptMask = smoothstep(0.62, 0.30, fbm(vec2(ang * 6.5, rn * 5.2)));

                // Base rich chestnut / mahogany / burnished amber-brown palette matching reference photo
                vec3 deepEspresso = vec3(0.08, 0.028, 0.014);
                vec3 mahogany     = vec3(0.32, 0.11, 0.042);
                vec3 amberCopper  = vec3(0.76, 0.34, 0.12);
                vec3 goldenGlow   = vec3(0.95, 0.54, 0.22);

                vec3 col = mix(deepEspresso, mahogany, smoothstep(0.18, 0.62, rn));
                col = mix(col, amberCopper, smoothstep(0.35, 0.78, fibers) * (1.0 - smoothstep(0.72, 0.98, rn)));
                col += goldenGlow * collarette * 0.26 * (0.6 + 0.4 * f2);

                // Darken crypts & contraction furrows
                col *= (1.0 - cryptMask * 0.48);
                col *= (1.0 - furrows * 0.32);

                // Feathered velvety dark pupillary ruff
                float ruff = smoothstep(pupilR, pupilR + 0.028, r);
                col *= mix(0.28, 1.0, ruff);

                // Dark feathered outer limbal ring
                float limbus = smoothstep(0.76, 0.99, rn);
                col = mix(col, vec3(0.035, 0.015, 0.010), limbus * 0.92);

                // Directional diffuse + strong lower-left copper-amber caustic refraction glow!
                vec3 causticDir = normalize(vec3(-lightDir.x, -lightDir.y, 0.25));
                float caustic = pow(max(0.0, dot(normalize(vec3(iuv, 0.18)), causticDir)), 2.2);
                float causticBand = smoothstep(pupilR + 0.02, 0.36, r) * (1.0 - smoothstep(0.36, 0.45, r));
                col += vec3(1.0, 0.48, 0.19) * caustic * causticBand * (0.55 + 0.55 * fibers);

                // Direct illumination shadow side
                float diff = 0.52 + 0.48 * max(0.0, dot(nrm, lightDir));
                col *= diff;

                return col;
            }

            void main() {
                vec2 uv = (gl_FragCoord.xy - 0.5 * uRes.xy) / min(uRes.x, uRes.y);

                // Perspective ray setup
                vec3 ro = vec3(0.0, 0.0, 3.15);
                vec3 rd = normalize(vec3(uv, -1.65));

                // Smooth scroll rotation synchronized across star cluster & 3D eye
                float scrollRot = uScroll * 0.0022;
                vec3 bg = starCluster(rd, scrollRot, uTime);

                // Key warm-white upper-right light (matches uploaded macro photo!)
                vec3 lightDir = normalize(vec3(0.62, 0.58, 0.65));

                // 3D eyeball rotation following scroll + mouse + tiny living micro-saccade
                float microX = sin(uTime * 1.7) * 0.012 + cos(uTime * 2.9) * 0.007;
                float microY = cos(uTime * 1.3) * 0.009 + sin(uTime * 2.3) * 0.006;
                float yaw   = sin(scrollRot * 1.1) * 0.28 + uMouse.x * 0.28 + microX;
                float pitch = cos(scrollRot * 0.85) * 0.14 - uMouse.y * 0.18 + microY;
                mat3 eyeRot = rotX(-pitch) * rotY(-yaw);

                float eyeR = 0.94;
                float tHit = hitSphere(ro, rd, eyeR);

                vec3 finalCol = bg;

                if (tHit > 0.0) {
                    vec3 hitP = ro + rd * tHit;
                    vec3 wN = normalize(hitP);
                    vec3 lP = eyeRot * hitP;
                    vec3 lN = normalize(lP);

                    // Corneal dome bulge check in local eye space (true refractive wet glass look!)
                    float frontDist = length(lP.xy);
                    float irisOuter = 0.44;
                    float corneaFactor = 1.0 - smoothstep(irisOuter * 0.88, irisOuter * 1.14, frontDist);

                    vec3 eyeCol = vec3(0.0);

                    if (lP.z > 0.0 && frontDist < irisOuter * 1.04) {
                        // Refract ray slightly through cornea dome (IOR ~ 1.376) to reveal parallax depth!
                        vec3 viewDir = eyeRot * (-rd);
                        vec3 refr = refract(-viewDir, normalize(lN + vec3(0.0, 0.0, 0.28)), 1.0 / 1.376);
                        vec2 irisUV = lP.xy - refr.xy * (0.068 * corneaFactor);

                        float pupilR = 0.165 + sin(uTime * 0.9) * 0.014;
                        eyeCol = shadeIris(irisUV, pupilR, uTime, eyeRot * lightDir, lN);

                        // Blend feathered limbus smoothly into warm sclera
                        float edgeBlend = smoothstep(irisOuter * 0.92, irisOuter * 1.04, frontDist);
                        vec3 scleraEdge = vec3(0.76, 0.68, 0.66) * (0.48 + 0.52 * max(0.0, dot(wN, lightDir)));
                        eyeCol = mix(eyeCol, scleraEdge, edgeBlend);
                    } else {
                        // Creamy warm-ivory realistic human sclera + conjunctiva pink blush + 3D veins
                        float pinkEdge = smoothstep(0.55, 0.98, length(wN.xy));
                        vec3 scleraBase = mix(vec3(0.92, 0.88, 0.85), vec3(0.78, 0.52, 0.50), pinkEdge * 0.72);
                        float veins = scleralVeins(lP);
                        scleraBase = mix(scleraBase, vec3(0.58, 0.16, 0.17), veins * 0.55);

                        float diff = max(0.0, dot(wN, lightDir));
                        float wrapDiff = max(0.0, (dot(wN, lightDir) + 0.42) / 1.42);
                        eyeCol = scleraBase * (0.28 + 0.72 * wrapDiff) + vec3(1.0, 0.94, 0.88) * pow(diff, 6.0) * 0.08;
                    }

                    // --- Wet 3D Corneal Fresnel Reflection & Upper-Right Window Catchlight ---
                    vec3 reflDir = reflect(rd, normalize(wN + vec3(0.0, 0.0, 0.15 * corneaFactor)));
                    float fresnel = pow(1.0 - max(0.0, dot(wN, -rd)), 4.0);
                    vec3 envRefl = starCluster(reflDir, scrollRot, uTime) * 0.55;

                    // Crisp upper-right sky/window reflection with subtle pane bars (matches photo!)
                    vec2 specUV = wN.xy - vec2(0.18, 0.20);
                    float winBox = smoothstep(0.20, 0.16, abs(specUV.x)) * smoothstep(0.14, 0.10, abs(specUV.y));
                    float paneV = smoothstep(0.012, 0.024, abs(specUV.x + 0.03));
                    float paneH = smoothstep(0.012, 0.024, abs(specUV.y - 0.02));
                    float catchlight = winBox * paneV * paneH * (0.55 + 0.45 * corneaFactor);

                    // Sharp pinpoint secondary highlight
                    float glint = pow(max(0.0, dot(reflect(-lightDir, wN), -rd)), 180.0);

                    eyeCol += envRefl * (0.14 + fresnel * 0.55);
                    eyeCol += vec3(1.0, 0.99, 0.97) * catchlight * 0.92;
                    eyeCol += vec3(1.0, 0.97, 0.93) * glint * 0.95;

                    // Subtle rim glow where cosmic starlight grazes the eyeball silhouette
                    eyeCol += vec3(0.22, 0.48, 0.72) * fresnel * 0.26;

                    finalCol = eyeCol;

                    // --- Realistic 3D Curved Blinking Upper & Lower Eyelids ---
                    float openFrac = max(0.012, 1.0 - uBlink);
                    float xN = uv.x / 0.62;
                    float arch = max(0.0, 1.0 - xN * xN);
                    float upperLidY = mix(-0.04, 0.36, openFrac) * arch - 0.01 * xN;
                    float lowerLidY = mix(-0.04, -0.32, 0.20 + 0.80 * openFrac) * arch;

                    // Soft cast shadow from upper eyelid onto the eyeball, iris, and pupil!
                    float shadowDist = upperLidY - uv.y;
                    float lidShadow = smoothstep(-0.02, 0.14, shadowDist);
                    finalCol *= mix(0.22, 1.0, lidShadow);

                    // Wet pinkish lower tear-meniscus waterline rim
                    float waterline = smoothstep(0.032, 0.008, abs(uv.y - lowerLidY)) * step(abs(xN), 1.02);
                    finalCol = mix(finalCol, vec3(0.68, 0.44, 0.44), waterline * 0.52);

                    // Blend dark sculpted eyelids seamlessly into the cosmic starfield
                    float inAperture = smoothstep(lowerLidY - 0.012, lowerLidY + 0.015, uv.y)
                                     * smoothstep(upperLidY + 0.012, upperLidY - 0.015, uv.y)
                                     * smoothstep(1.04, 0.88, abs(xN));

                    vec3 eyelidCol = bg + vec3(0.055, 0.036, 0.034) * smoothstep(1.25, 0.25, length(uv * vec2(0.85, 1.35)));
                    float lashLine = smoothstep(0.022, 0.004, abs(uv.y - upperLidY)) * smoothstep(1.05, 0.80, abs(xN));
                    eyelidCol = mix(eyelidCol, vec3(0.01, 0.008, 0.008), lashLine * 0.85);

                    finalCol = mix(eyelidCol, finalCol, inAperture);
                }

                // Soft soothing vignette so UI text stays effortlessly readable
                float vig = 1.0 - smoothstep(0.45, 1.35, length(uv));
                finalCol *= mix(0.58, 1.0, vig);

                // Subtle cinematic motion-blur streak during fast scrolling
                float blurAmt = clamp(abs(uScrollVel) * 0.0022, 0.0, 0.16);
                if (blurAmt > 0.002) {
                    vec3 streak = starCluster(normalize(rd + vec3(0.0, sign(uScrollVel) * blurAmt * 0.35, 0.0)), scrollRot - uScrollVel * 0.0008, uTime);
                    finalCol = mix(finalCol, max(finalCol, streak * 0.92), blurAmt * 1.8);
                }

                gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), 1.0);
            }
        `;

        function compileShader(type, src) {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
                console.error("WebGL shader error:", gl.getShaderInfoLog(s));
                return null;
            }
            return s;
        }

        const vs = compileShader(gl.VERTEX_SHADER, vertSrc);
        const fs = compileShader(gl.FRAGMENT_SHADER, fragSrc);
        if (!vs || !fs) return;

        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            console.error("WebGL program link error:", gl.getProgramInfoLog(prog));
            return;
        }
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const aPos = gl.getAttribLocation(prog, "aPos");
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        const uRes = gl.getUniformLocation(prog, "uRes");
        const uTime = gl.getUniformLocation(prog, "uTime");
        const uScroll = gl.getUniformLocation(prog, "uScroll");
        const uMouse = gl.getUniformLocation(prog, "uMouse");
        const uBlink = gl.getUniformLocation(prog, "uBlink");
        const uScrollVel = gl.getUniformLocation(prog, "uScrollVel");

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
            canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
            canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
            gl.viewport(0, 0, canvas.width, canvas.height);
        }
        resize();
        window.addEventListener("resize", resize);

        let targetScroll = 0;
        let smoothScroll = 0;
        let mouseX = 0;
        let mouseY = 0;
        let smoothMouseX = 0;
        let smoothMouseY = 0;

        window.addEventListener("scroll", () => {
            targetScroll = window.scrollY || window.pageYOffset || 0;
        }, { passive: true });

        window.addEventListener("mousemove", (e) => {
            mouseX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
            mouseY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
        }, { passive: true });

        let blinkAmount = 0;
        let blinkPhase = 0;
        let nextBlinkTime = 2.6;
        let prevTime = performance.now() / 1000;
        let lastSmoothScroll = 0;
        let scrollVel = 0;
        let rootStyle = document.documentElement.style;

        function animate(now) {
            const t = now / 1000;
            const dt = Math.min(0.05, Math.max(0.001, t - prevTime));
            prevTime = t;

            smoothScroll += (targetScroll - smoothScroll) * 0.075;
            scrollVel = (smoothScroll - lastSmoothScroll) / dt;
            lastSmoothScroll = smoothScroll;
            smoothMouseX += (mouseX - smoothMouseX) * 0.06;
            smoothMouseY += (mouseY - smoothMouseY) * 0.06;

            // Subtle kinetic CSS motion blur & parallax drift while scrolling fast
            const blurPx = Math.min(1.8, Math.abs(scrollVel) * 0.00075);
            const shiftPx = Math.max(-10, Math.min(10, -scrollVel * 0.0045));
            rootStyle.setProperty("--scroll-blur", `${blurPx.toFixed(2)}px`);
            rootStyle.setProperty("--scroll-shift", `${shiftPx.toFixed(2)}px`);

            if (blinkPhase === 0 && t >= nextBlinkTime) {
                blinkPhase = 0.001;
            }
            if (blinkPhase > 0) {
                blinkPhase += dt * (blinkPhase < 1 ? 10.5 : 5.2);
                if (blinkPhase >= 2) {
                    blinkPhase = 0;
                    blinkAmount = 0;
                    nextBlinkTime = t + 2.6 + Math.random() * 3.2;
                } else {
                    const raw = blinkPhase <= 1 ? blinkPhase : 2 - blinkPhase;
                    blinkAmount = raw * raw * (3 - 2 * raw);
                }
            }

            gl.uniform2f(uRes, canvas.width, canvas.height);
            gl.uniform1f(uTime, t);
            gl.uniform1f(uScroll, smoothScroll);
            gl.uniform2f(uMouse, smoothMouseX, smoothMouseY);
            gl.uniform1f(uBlink, blinkAmount);
            gl.uniform1f(uScrollVel, scrollVel);

            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            requestAnimationFrame(animate);
        }

        requestAnimationFrame(animate);
    }

    /* ----------------------------------------------------------------------
       4. FULL-STAGE INTERACTIVE EYE TRAINING SUITE
       ---------------------------------------------------------------------- */
    const EXERCISES = {
        convergence: {
            title: "Convergence Training",
            instruction: "Keep both eyes locked as a single clear circle as it gently approaches and recedes.",
            tip: "Stop and rest briefly if the circle splits into double vision you cannot re-fuse.",
            duration: 60,
            lighting: "warm"
        },
        divergence: {
            title: "Divergence Training",
            instruction: "Softly relax your gaze outward toward the expanding horizon rings.",
            tip: "Ideal after reading or laptop work to release eye muscle tension.",
            duration: 60,
            lighting: "night"
        },
        pursuit: {
            title: "Smooth Pursuit (Figure-8)",
            instruction: "Follow the glowing orb smoothly along the infinity loop with both eyes.",
            tip: "Keep your head completely still; let only your eyes trace the motion.",
            duration: 60,
            lighting: "balanced"
        },
        saccades: {
            title: "Saccadic Gaze Jumps",
            instruction: "Jump your eyes crisply to each new glowing marker as it appears.",
            tip: "Aim accurately before blinking naturally between jumps.",
            duration: 45,
            lighting: "crisp"
        },
        flexibility: {
            title: "Focus Flexibility (Near ↔ Far)",
            instruction: "Alternate focusing sharply on the crisp small ring (Near) and the wide outer ring (Far).",
            tip: "Hold clarity for each transition before switching focus.",
            duration: 60,
            lighting: "warm"
        },
        fusion: {
            title: "Binocular Alignment Cue",
            instruction: "Gently relax your eyes until the Red and Cyan circles overlap into one centered ring.",
            tip: "Works with or without red-cyan anaglyph glasses; practice comfortably without forcing.",
            duration: 60,
            lighting: "balanced"
        }
    };

    const modal = document.getElementById("exercise-modal");
    const exCanvas = document.getElementById("exercise-canvas");
    const exCtx = exCanvas ? exCanvas.getContext("2d") : null;
    const modalTitle = document.getElementById("modal-title");
    const modalInstruction = document.getElementById("modal-instruction");
    const modalTip = document.getElementById("modal-tip");
    const modalTimer = document.getElementById("modal-timer");
    const progressFill = document.getElementById("modal-progress-fill");
    const pursuitPatternSelect = document.getElementById("pursuit-pattern");
    const completeBanner = document.getElementById("modal-complete-banner");
    const repeatBtn = document.getElementById("modal-repeat-btn");
    const doneBtn = document.getElementById("modal-done-btn");
    const speedInput = document.getElementById("exercise-speed");
    const pauseBtn = document.getElementById("modal-pause-btn");
    const closeBtn = document.getElementById("modal-close-btn");

    let activeExercise = null;
    let lastCompletedExercise = null;
    let exRafId = null;
    let exPaused = false;
    let exElapsed = 0;
    let exLastTs = 0;
    let saccadePos = { x: 0.5, y: 0.5, nextAt: 0 };

    function resizeExerciseCanvas() {
        if (!exCanvas || !exCtx) return;
        const rect = exCanvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        exCanvas.width = Math.max(1, Math.floor(rect.width * dpr));
        exCanvas.height = Math.max(1, Math.floor(rect.height * dpr));
        exCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function formatTime(sec) {
        const clamped = Math.max(0, Math.ceil(sec));
        const m = String(Math.floor(clamped / 60)).padStart(2, "0");
        const s = String(clamped % 60).padStart(2, "0");
        return `${m}:${s}`;
    }

    function stopExercise(record, showBanner) {
        if (exRafId) {
            cancelAnimationFrame(exRafId);
            exRafId = null;
        }
        if (record && activeExercise && exElapsed >= 5) {
            const log = loadLog();
            log.sessions += 1;
            log.seconds += Math.round(exElapsed);
            log.last = EXERCISES[activeExercise].title;
            saveLog(log);
            renderLog();
        }
        if (showBanner && activeExercise && completeBanner) {
            lastCompletedExercise = activeExercise;
            completeBanner.hidden = false;
            if (progressFill) progressFill.style.width = "100%";
            return;
        }
        activeExercise = null;
        if (completeBanner) completeBanner.hidden = true;
        if (progressFill) progressFill.style.width = "0%";
        if (modal) modal.hidden = true;
        if (lightingSelect) applyLighting(lightingSelect.value, "balanced");
    }

    function drawExerciseFrame(now) {
        if (!activeExercise || !exCanvas || !exCtx) return;
        const spec = EXERCISES[activeExercise];
        const rect = exCanvas.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        const cx = w * 0.5;
        const cy = h * 0.5;
        const speed = Number(speedInput ? speedInput.value : 1) || 1;

        if (!exPaused) {
            const dt = Math.min(0.08, (now - exLastTs) / 1000);
            exElapsed += dt;
        }
        exLastTs = now;

        const remaining = spec.duration - exElapsed;
        if (modalTimer) modalTimer.textContent = formatTime(remaining);
        if (progressFill) {
            progressFill.style.width = `${Math.min(100, (exElapsed / spec.duration) * 100).toFixed(1)}%`;
        }
        if (remaining <= 0) {
            stopExercise(true, true);
            return;
        }

        const t = exElapsed * speed;
        // Silky motion-blur persistence trail for smooth pursuit & saccades
        if (activeExercise === "pursuit" || activeExercise === "saccades") {
            exCtx.fillStyle = "rgba(5, 9, 20, 0.22)";
            exCtx.fillRect(0, 0, w, h);
        } else {
            exCtx.clearRect(0, 0, w, h);
            const bg = exCtx.createRadialGradient(cx, cy, 40, cx, cy, Math.max(w, h) * 0.6);
            bg.addColorStop(0, "#0e1a30");
            bg.addColorStop(1, "#04070f");
            exCtx.fillStyle = bg;
            exCtx.fillRect(0, 0, w, h);
        }

        if (activeExercise === "convergence") {
            const wave = (Math.sin(t * 1.1) + 1) * 0.5; // 0 far -> 1 near
            const r = 18 + wave * Math.min(w, h) * 0.16;
            exCtx.strokeStyle = "rgba(86, 204, 242, 0.35)";
            exCtx.lineWidth = 2;
            exCtx.beginPath();
            exCtx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
            exCtx.stroke();

            const grad = exCtx.createRadialGradient(cx, cy, 4, cx, cy, r);
            grad.addColorStop(0, "#ffffff");
            grad.addColorStop(0.35, "#56ccf2");
            grad.addColorStop(1, "rgba(86, 204, 242, 0.08)");
            exCtx.fillStyle = grad;
            exCtx.beginPath();
            exCtx.arc(cx, cy, r, 0, Math.PI * 2);
            exCtx.fill();
        } else if (activeExercise === "divergence") {
            for (let i = 0; i < 4; i++) {
                const phase = ((t * 0.4 + i * 0.25) % 1);
                const r = 30 + phase * Math.min(w, h) * 0.42;
                const alpha = (1 - phase) * 0.65;
                exCtx.strokeStyle = `rgba(45, 212, 191, ${alpha.toFixed(3)})`;
                exCtx.lineWidth = 2.5;
                exCtx.beginPath();
                exCtx.arc(cx, cy, r, 0, Math.PI * 2);
                exCtx.stroke();
            }
            exCtx.fillStyle = "rgba(255,255,255,0.8)";
            exCtx.beginPath();
            exCtx.arc(cx, cy, 6, 0, Math.PI * 2);
            exCtx.fill();
        } else if (activeExercise === "pursuit") {
            const pattern = pursuitPatternSelect ? pursuitPatternSelect.value : "figure8";
            const rx = Math.min(w * 0.34, 340);
            const ry = Math.min(h * 0.26, 170);
            exCtx.strokeStyle = "rgba(167, 139, 250, 0.22)";
            exCtx.lineWidth = 2;
            exCtx.beginPath();
            let x = cx;
            let y = cy;
            if (pattern === "horizontal") {
                exCtx.moveTo(cx - rx, cy);
                exCtx.lineTo(cx + rx, cy);
                x = cx + Math.sin(t * 1.1) * rx;
                y = cy;
            } else if (pattern === "vertical") {
                exCtx.moveTo(cx, cy - ry);
                exCtx.lineTo(cx, cy + ry);
                x = cx;
                y = cy + Math.sin(t * 1.1) * ry;
            } else if (pattern === "circle") {
                const cr = Math.min(rx * 0.72, ry * 1.15);
                exCtx.arc(cx, cy, cr, 0, Math.PI * 2);
                x = cx + Math.cos(t * 1.05) * cr;
                y = cy + Math.sin(t * 1.05) * cr;
            } else {
                for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.06) {
                    const px = cx + Math.sin(a) * rx;
                    const py = cy + Math.sin(a * 2) * ry * 0.55;
                    if (a === 0) exCtx.moveTo(px, py);
                    else exCtx.lineTo(px, py);
                }
                x = cx + Math.sin(t * 0.95) * rx;
                y = cy + Math.sin(t * 1.9) * ry * 0.55;
            }
            exCtx.stroke();

            const glow = exCtx.createRadialGradient(x, y, 2, x, y, 36);
            glow.addColorStop(0, "#ffffff");
            glow.addColorStop(0.35, "#a78bfa");
            glow.addColorStop(1, "rgba(167,139,250,0)");
            exCtx.fillStyle = glow;
            exCtx.beginPath();
            exCtx.arc(x, y, 36, 0, Math.PI * 2);
            exCtx.fill();
        } else if (activeExercise === "saccades") {
            if (exElapsed >= saccadePos.nextAt) {
                saccadePos.x = 0.14 + Math.random() * 0.72;
                saccadePos.y = 0.18 + Math.random() * 0.64;
                saccadePos.nextAt = exElapsed + Math.max(0.7, 1.8 / speed);
            }
            const x = saccadePos.x * w;
            const y = saccadePos.y * h;
            exCtx.strokeStyle = "rgba(251, 191, 36, 0.45)";
            exCtx.lineWidth = 3;
            exCtx.beginPath();
            exCtx.arc(x, y, 26, 0, Math.PI * 2);
            exCtx.stroke();
            exCtx.fillStyle = "#fde68a";
            exCtx.beginPath();
            exCtx.arc(x, y, 10, 0, Math.PI * 2);
            exCtx.fill();
        } else if (activeExercise === "flexibility") {
            const nearActive = Math.floor(t / 2.2) % 2 === 0;
            // Near ring
            exCtx.strokeStyle = nearActive ? "#34d399" : "rgba(52, 211, 153, 0.16)";
            exCtx.lineWidth = nearActive ? 5 : 2;
            exCtx.beginPath();
            exCtx.arc(cx, cy, 44, 0, Math.PI * 2);
            exCtx.stroke();
            // Far ring
            exCtx.strokeStyle = !nearActive ? "#56ccf2" : "rgba(86, 204, 242, 0.16)";
            exCtx.lineWidth = !nearActive ? 5 : 2;
            exCtx.beginPath();
            exCtx.arc(cx, cy, Math.min(w, h) * 0.34, 0, Math.PI * 2);
            exCtx.stroke();
            exCtx.fillStyle = "#edf4ff";
            exCtx.font = "600 18px sans-serif";
            exCtx.textAlign = "center";
            exCtx.fillText(nearActive ? "FOCUS NEAR (INNER RING)" : "FOCUS FAR (OUTER RING)", cx, cy + Math.min(w, h) * 0.41);
        } else if (activeExercise === "fusion") {
            const sep = (Math.sin(t * 0.65) + 1) * 0.5 * Math.min(120, w * 0.14);
            exCtx.lineWidth = 5;
            exCtx.strokeStyle = "rgba(255, 72, 96, 0.85)";
            exCtx.beginPath();
            exCtx.arc(cx - sep, cy, 58, 0, Math.PI * 2);
            exCtx.stroke();
            exCtx.strokeStyle = "rgba(56, 232, 255, 0.85)";
            exCtx.beginPath();
            exCtx.arc(cx + sep, cy, 58, 0, Math.PI * 2);
            exCtx.stroke();
            exCtx.fillStyle = "rgba(255,255,255,0.75)";
            exCtx.beginPath();
            exCtx.arc(cx, cy, 4, 0, Math.PI * 2);
            exCtx.fill();
        }

        exRafId = requestAnimationFrame(drawExerciseFrame);
    }

    function launchExercise(id) {
        const spec = EXERCISES[id];
        if (!spec || !modal) return;
        activeExercise = id;
        exPaused = false;
        exElapsed = 0;
        saccadePos = { x: 0.5, y: 0.5, nextAt: 0 };
        if (modalTitle) modalTitle.textContent = spec.title;
        if (modalInstruction) modalInstruction.textContent = spec.instruction;
        if (modalTip) modalTip.textContent = spec.tip;
        if (pauseBtn) pauseBtn.textContent = "Pause";
        if (completeBanner) completeBanner.hidden = true;
        if (pursuitPatternSelect) pursuitPatternSelect.hidden = id !== "pursuit";
        if (progressFill) progressFill.style.width = "0%";
        modal.hidden = false;
        resizeExerciseCanvas();
        if (lightingSelect) applyLighting(lightingSelect.value, spec.lighting);
        exLastTs = performance.now();
        exRafId = requestAnimationFrame(drawExerciseFrame);
    }

    document.querySelectorAll(".exercise-launch").forEach((btn) => {
        btn.addEventListener("click", () => launchExercise(btn.getAttribute("data-exercise")));
    });

    if (pauseBtn) {
        pauseBtn.addEventListener("click", () => {
            exPaused = !exPaused;
            pauseBtn.textContent = exPaused ? "Resume" : "Pause";
        });
    }
    if (closeBtn) closeBtn.addEventListener("click", () => stopExercise(true, false));
    if (doneBtn) doneBtn.addEventListener("click", () => stopExercise(false, false));
    if (repeatBtn) {
        repeatBtn.addEventListener("click", () => {
            if (lastCompletedExercise) launchExercise(lastCompletedExercise);
        });
    }
    window.addEventListener("resize", () => {
        if (activeExercise) resizeExerciseCanvas();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && activeExercise) stopExercise(true, false);
    });

    // 20-20-20 Local Break Reminder Timer
    const restBtn = document.getElementById("rest-timer-btn");
    let restTimerId = null;
    let restRemaining = 0;
    if (restBtn) {
        restBtn.addEventListener("click", () => {
            if (restTimerId) {
                clearInterval(restTimerId);
                restTimerId = null;
                restBtn.classList.remove("active");
                restBtn.textContent = "20-20-20 Break Timer: Off";
                return;
            }
            restRemaining = 20 * 60;
            restBtn.classList.add("active");
            restBtn.textContent = "Break in 20:00";
            restTimerId = setInterval(() => {
                restRemaining -= 1;
                if (restRemaining <= 0) {
                    restRemaining = 20 * 60;
                    restBtn.textContent = "Look 20ft away (20s)!";
                } else {
                    restBtn.textContent = `Break in ${formatTime(restRemaining)}`;
                }
            }, 1000);
        });
    }

    const resetBtn = document.getElementById("reset-progress-btn");
    if (resetBtn) {
        resetBtn.addEventListener("click", () => {
            saveLog({ sessions: 0, seconds: 0, last: "None yet" });
            renderLog();
        });
    }

    /* ----------------------------------------------------------------------
       5. INTERACTIVE DIGITAL VISION TESTER & OFFLINE ANALYZER
       ---------------------------------------------------------------------- */
    const results = {
        acuity: null,
        acuityScore: 0,
        contrast: null,
        contrastScore: 0,
        color: null,
        colorScore: 0
    };

    // Tabs
    const tabs = document.querySelectorAll(".diag-tab");
    const panes = document.querySelectorAll(".diag-pane");
    function openTab(tabId) {
        tabs.forEach((t) => t.classList.toggle("active", t.getAttribute("data-tab") === tabId));
        panes.forEach((p) => p.classList.toggle("active", p.id === `pane-${tabId}`));
    }
    tabs.forEach((t) => t.addEventListener("click", () => openTab(t.getAttribute("data-tab"))));

    // --- Test 1: Tumbling E Acuity ---
    const acuityLevels = [
        { label: "20/100", size: 96 },
        { label: "20/70", size: 70 },
        { label: "20/50", size: 52 },
        { label: "20/40", size: 40 },
        { label: "20/30", size: 30 },
        { label: "20/20", size: 22 }
    ];
    const dirs = ["right", "down", "left", "up"];
    const dirAngles = { right: 0, down: 90, left: 180, up: 270 };
    let acuityIdx = 0;
    let acuityCorrect = 0;
    let currentDir = "right";

    function renderAcuity() {
        const eEl = document.getElementById("tumbling-e");
        const lEl = document.getElementById("acuity-level-label");
        const sEl = document.getElementById("acuity-status");
        if (!eEl || !lEl) return;
        if (acuityIdx >= acuityLevels.length) {
            const bestLabel = acuityCorrect >= 6 ? "20/20" : acuityLevels[Math.max(0, acuityCorrect - 1)].label;
            results.acuity = bestLabel;
            results.acuityScore = acuityCorrect;
            lEl.textContent = `Completed • Best Estimated Line: ${bestLabel} (${acuityCorrect}/6)`;
            if (sEl) sEl.textContent = `Result: ${bestLabel} (${acuityCorrect}/6 correct)`;
            return;
        }
        const lvl = acuityLevels[acuityIdx];
        currentDir = dirs[Math.floor(Math.random() * dirs.length)];
        eEl.style.fontSize = `${lvl.size}px`;
        eEl.style.transform = `rotate(${dirAngles[currentDir]}deg)`;
        lEl.textContent = `Step ${acuityIdx + 1} of 6 • Est. ${lvl.label}`;
    }

    document.querySelectorAll(".acuity-choice").forEach((btn) => {
        btn.addEventListener("click", () => {
            if (acuityIdx >= acuityLevels.length) return;
            if (btn.getAttribute("data-dir") === currentDir) acuityCorrect += 1;
            acuityIdx += 1;
            renderAcuity();
        });
    });

    // Keyboard arrow shortcuts for Tumbling E Acuity check
    document.addEventListener("keydown", (e) => {
        if (activeExercise) return;
        const pane = document.getElementById("pane-acuity");
        if (!pane || !pane.classList.contains("active") || acuityIdx >= acuityLevels.length) return;
        const keyMap = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
        const dir = keyMap[e.key];
        if (!dir) return;
        e.preventDefault();
        if (dir === currentDir) acuityCorrect += 1;
        acuityIdx += 1;
        renderAcuity();
    });

    const acuityRestart = document.getElementById("acuity-restart-btn");
    if (acuityRestart) {
        acuityRestart.addEventListener("click", () => {
            acuityIdx = 0;
            acuityCorrect = 0;
            renderAcuity();
        });
    }

    // --- Test 2: Contrast Sensitivity ---
    const contrastSteps = [
        { pct: 60, alpha: 0.6 },
        { pct: 35, alpha: 0.35 },
        { pct: 20, alpha: 0.2 },
        { pct: 10, alpha: 0.1 },
        { pct: 5, alpha: 0.055 }
    ];
    const contrastPool = ["H", "C", "N", "O", "V", "Z"];
    let cIdx = 0;
    let cCorrect = 0;
    let cLetter = "H";

    function renderContrast() {
        const lEl = document.getElementById("contrast-level-label");
        const chEl = document.getElementById("contrast-letter");
        const box = document.getElementById("contrast-choices");
        const st = document.getElementById("contrast-status");
        if (!lEl || !chEl || !box) return;
        if (cIdx >= contrastSteps.length) {
            const label = cCorrect >= 4 ? "Good" : cCorrect >= 2 ? "Moderate" : "Reduced";
            results.contrast = `${label} (${cCorrect}/5)`;
            results.contrastScore = cCorrect;
            lEl.textContent = `Completed • ${label} (${cCorrect}/5)`;
            if (st) st.textContent = `Result: ${results.contrast}`;
            box.innerHTML = "";
            return;
        }
        cLetter = contrastPool[Math.floor(Math.random() * contrastPool.length)];
        const step = contrastSteps[cIdx];
        lEl.textContent = `Step ${cIdx + 1} of 5 • Contrast ${step.pct}%`;
        chEl.textContent = cLetter;
        chEl.style.color = `rgba(11, 17, 32, ${step.alpha})`;
        const opts = [cLetter];
        while (opts.length < 4) {
            const pick = contrastPool[Math.floor(Math.random() * contrastPool.length)];
            if (!opts.includes(pick)) opts.push(pick);
        }
        opts.sort(() => Math.random() - 0.5);
        box.innerHTML = "";
        opts.forEach((ltr) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "btn btn-secondary";
            b.textContent = ltr;
            b.addEventListener("click", () => {
                if (ltr === cLetter) cCorrect += 1;
                cIdx += 1;
                renderContrast();
            });
            box.appendChild(b);
        });
    }

    const contrastRestart = document.getElementById("contrast-restart-btn");
    if (contrastRestart) {
        contrastRestart.addEventListener("click", () => {
            cIdx = 0;
            cCorrect = 0;
            renderContrast();
        });
    }

    // --- Test 3: Color Vision Plates (Procedural Dot Matrix) ---
    const colorPlates = [
        { num: "12", bg: "#3b82f6", fg: "#f97316", opts: ["12", "17", "21", "Nothing"] },
        { num: "8", bg: "#22c55e", fg: "#ef4444", opts: ["3", "8", "6", "Nothing"] },
        { num: "5", bg: "#14b8a6", fg: "#f43f5e", opts: ["2", "5", "9", "Nothing"] }
    ];
    let plateIdx = 0;
    let plateCorrect = 0;

    function drawColorPlate(plate) {
        const c = document.getElementById("color-plate-canvas");
        if (!c) return;
        const g = c.getContext("2d");
        g.clearRect(0, 0, c.width, c.height);

        // Offscreen mask of the digit
        const mask = document.createElement("canvas");
        mask.width = c.width;
        mask.height = c.height;
        const mg = mask.getContext("2d");
        mg.fillStyle = "#000";
        mg.font = "900 108px sans-serif";
        mg.textAlign = "center";
        mg.textBaseline = "middle";
        mg.fillText(plate.num, c.width / 2, c.height / 2 + 6);
        const pixels = mg.getImageData(0, 0, c.width, c.height).data;

        const cx = c.width / 2;
        const cy = c.height / 2;
        for (let i = 0; i < 420; i++) {
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(Math.random()) * 98;
            const x = cx + Math.cos(ang) * rad;
            const y = cy + Math.sin(ang) * rad;
            const idx = (Math.floor(y) * c.width + Math.floor(x)) * 4 + 3;
            const isFg = pixels[idx] > 120;
            const dotR = 3.6 + Math.random() * 4.4;
            g.fillStyle = isFg ? plate.fg : plate.bg;
            g.globalAlpha = 0.72 + Math.random() * 0.28;
            g.beginPath();
            g.arc(x, y, dotR, 0, Math.PI * 2);
            g.fill();
        }
        g.globalAlpha = 1;
    }

    function renderColorPlate() {
        const lEl = document.getElementById("color-level-label");
        const box = document.getElementById("color-choices");
        const st = document.getElementById("color-status");
        if (!lEl || !box) return;
        if (plateIdx >= colorPlates.length) {
            const label = plateCorrect === 3 ? "Normal Screening" : plateCorrect === 2 ? "Mild Uncertainty" : "Possible Color Deficiency";
            results.color = `${label} (${plateCorrect}/3)`;
            results.colorScore = plateCorrect;
            lEl.textContent = `Completed • ${results.color}`;
            if (st) st.textContent = `Result: ${results.color}`;
            box.innerHTML = "";
            return;
        }
        const plate = colorPlates[plateIdx];
        lEl.textContent = `Plate ${plateIdx + 1} of 3`;
        drawColorPlate(plate);
        box.innerHTML = "";
        plate.opts.forEach((opt) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "btn btn-secondary";
            b.textContent = opt;
            b.addEventListener("click", () => {
                if (opt === plate.num) plateCorrect += 1;
                plateIdx += 1;
                renderColorPlate();
            });
            box.appendChild(b);
        });
    }

    const colorRestart = document.getElementById("color-restart-btn");
    if (colorRestart) {
        colorRestart.addEventListener("click", () => {
            plateIdx = 0;
            plateCorrect = 0;
            renderColorPlate();
        });
    }

    // --- Test 4: Astigmatism Fan Dial ---
    function drawAstigmatismDial() {
        const c = document.getElementById("astigmatism-canvas");
        if (!c) return;
        const g = c.getContext("2d");
        const cx = c.width / 2;
        const cy = c.height / 2;
        g.clearRect(0, 0, c.width, c.height);
        g.fillStyle = "#0a101f";
        g.beginPath();
        g.arc(cx, cy, 102, 0, Math.PI * 2);
        g.fill();

        g.strokeStyle = "#e6f0ff";
        g.lineWidth = 2.2;
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            g.beginPath();
            g.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
            g.lineTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90);
            g.stroke();
        }
        g.fillStyle = "#56ccf2";
        g.beginPath();
        g.arc(cx, cy, 5, 0, Math.PI * 2);
        g.fill();
    }

    // --- Report Generator (100% Local Rule-Based Engine) ---
    function generateReport() {
        const astig = (document.getElementById("astig-answer") || {}).value || "equal";
        const dist = (document.getElementById("distance-symptom") || {}).value || "none";
        const syms = Array.from(document.querySelectorAll(".sym-check:checked")).map((c) => c.value);

        document.getElementById("rep-acuity").textContent = results.acuity || "Not tested";
        document.getElementById("rep-contrast").textContent = results.contrast || "Not tested";
        document.getElementById("rep-color").textContent = results.color || "Not tested";
        document.getElementById("rep-astig").textContent = astig === "equal" ? "Equal lines" : astig === "uneven" ? "Uneven sharpness" : "Blurry overall";

        const findings = [];
        const actions = [];

        if (dist === "far" || (results.acuity && results.acuityScore <= 3)) {
            findings.push("Possible Myopia (Nearsightedness) pattern — reduced clarity at smaller angular sizes or far distances.");
            actions.push("Practice Divergence Training and take a 20-second far-focus break every 20 minutes of screen time.");
        }
        if (dist === "near") {
            findings.push("Possible Hypermetropia (Farsightedness) or accommodative strain pattern — near tasks feel blurry or tiring.");
            actions.push("Practice Focus Flexibility (Near ↔ Far) and keep screen illumination on Warm Soothing mode.");
        }
        if (astig === "uneven") {
            findings.push("Possible Astigmatism indicator — certain radiating angles appeared sharper than others.");
            actions.push("Schedule a refraction check with an optometrist to measure cylindrical lens power.");
        }
        if (syms.includes("drift") || syms.includes("double")) {
            findings.push("Possible Binocular Alignment / Convergence Insufficiency indicator — reported eye drift or occasional double vision.");
            actions.push("Start gently with Binocular Alignment Cue and Smooth Pursuit at low speed (0.7×), stopping if double vision worsens.");
        }
        if (syms.includes("headache") || syms.includes("skipping")) {
            findings.push("Visual fatigue / tracking strain — headaches or skipping lines often relate to vergence fatigue.");
            actions.push("Use Saccadic Gaze Jumps and Convergence Training for short 1-minute daily sessions.");
        }
        if (results.color && results.colorScore < 2) {
            findings.push("Possible Red-Green Color Vision difference detected on screening plates.");
            actions.push("Ask an eye care specialist for a full Ishihara color plate test under calibrated lighting.");
        }
        if (results.contrast && results.contrastScore <= 1) {
            findings.push("Reduced contrast discrimination noted — screen brightness or glare may also influence this.");
            actions.push("Retest in a dim-glare room with High Contrast mode, and mention persistent low contrast to a specialist.");
        }

        if (findings.length === 0) {
            findings.push("No strong refractive or alignment flags were detected from your current inputs.");
            actions.push("Maintain healthy visual habits: 20-20-20 breaks, balanced lighting, and gentle Smooth Pursuit practice.");
        }

        const out = document.getElementById("report-output");
        if (out) {
            out.innerHTML = `
                <div>
                    <h4>Key Screening Observations</h4>
                    <ul>${findings.map((f) => `<li>${f}</li>`).join("")}</ul>
                </div>
                <div>
                    <h4>Recommended Next Steps</h4>
                    <ul>${actions.map((a) => `<li>${a}</li>`).join("")}</ul>
                </div>
            `;
        }
        openTab("report");
    }

    const genBtn = document.getElementById("generate-report-btn");
    const reBtn = document.getElementById("reanalyze-btn");
    const exportBtn = document.getElementById("export-report-btn");
    if (genBtn) genBtn.addEventListener("click", generateReport);
    if (reBtn) reBtn.addEventListener("click", generateReport);
    if (exportBtn) {
        exportBtn.addEventListener("click", () => {
            const astig = (document.getElementById("astig-answer") || {}).value || "equal";
            const dist = (document.getElementById("distance-symptom") || {}).value || "none";
            const syms = Array.from(document.querySelectorAll(".sym-check:checked")).map((c) => c.value);
            const lines = [
                "EyeTrain Offline Screening Summary",
                "Built By - Jishan Ahmed ( A.k.a Aaron / Lyren )",
                `Generated: ${new Date().toLocaleString()}`,
                "",
                `Visual Acuity: ${results.acuity || "Not tested"}`,
                `Contrast Check: ${results.contrast || "Not tested"}`,
                `Color Screening: ${results.color || "Not tested"}`,
                `Astigmatism Dial: ${astig}`,
                `Distance Difficulty: ${dist}`,
                `Reported Symptoms: ${syms.length ? syms.join(", ") : "None checked"}`,
                "",
                "Note: This is an educational self-screening summary, not a medical diagnosis."
            ];
            const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "eyetrain-screening-summary.txt";
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
    }

    /* ----------------------------------------------------------------------
       6. SMOOTH SCROLL-REVEAL OBSERVER & INITIALIZATION
       ---------------------------------------------------------------------- */
    function initScrollReveals() {
        const targets = document.querySelectorAll(".glass-card, .step-card, .tool-card");
        targets.forEach((el) => el.classList.add("reveal"));
        if (!("IntersectionObserver" in window)) {
            targets.forEach((el) => el.classList.add("in-view"));
            return;
        }
        const obs = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("in-view");
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });
        targets.forEach((el) => obs.observe(el));
    }

    renderLog();
    init3DBackground();
    initScrollReveals();
    renderAcuity();
    renderContrast();
    renderColorPlate();
    drawAstigmatismDial();
})();
