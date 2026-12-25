(() => {
  "use strict";

  // =========================================================================
  // SUPABASE CONFIG (Project: esperanza workshop)
  // =========================================================================
  const SUPABASE_URL = "https://sbdwadeoucrawajqchyn.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNiZHdhZGVvdWNyYXdhanFjaHluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNzA1MjAsImV4cCI6MjExMjg0NjUyMH0.PnEta2aO9TOy6Hh47P29V-1f_kP7uW0qnp85jD8DN_g";

  const hasGSAP = typeof window.gsap !== "undefined";
  if (hasGSAP && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    if (window.ScrollToPlugin) gsap.registerPlugin(ScrollToPlugin);
  }

  // =========================================================================
  // 1. Snackbar (with Undo support)
  // =========================================================================
  const snackbar = document.getElementById("snackbar");
  const snackbarText = document.getElementById("snackbarText");
  const snackbarAction = document.getElementById("snackbarAction");
  let snackbarTimer = null;
  let undoCallback = null;

  const showSnackbar = (message, onUndo = null) => {
    if (!snackbar || !snackbarText) return;
    snackbarText.textContent = message;
    undoCallback = onUndo;
    if (snackbarAction) snackbarAction.hidden = !onUndo;
    snackbar.classList.add("is-visible");
    snackbar.setAttribute("aria-hidden", "false");
    clearTimeout(snackbarTimer);
    snackbarTimer = setTimeout(() => {
      snackbar.classList.remove("is-visible");
      snackbar.setAttribute("aria-hidden", "true");
      undoCallback = null;
    }, 4500);
  };

  snackbarAction?.addEventListener("click", () => {
    if (typeof undoCallback === "function") undoCallback();
    snackbar?.classList.remove("is-visible");
    snackbar?.setAttribute("aria-hidden", "true");
    clearTimeout(snackbarTimer);
  });

  // =========================================================================
  // 2. 2D ROAMING MASCOT "espe" — Full-Body GSAP Motion + 6 Facial Expressions
  // =========================================================================
  const espeStage = document.getElementById("espeStage");
  const espeActor = document.getElementById("espeActor");
  const espeBubble = document.getElementById("espeBubble");
  let bubbleTimer = null;
  let activeSectionId = "hero";
  let currentExpr = "happy";
  let heroWaveTl = null;
  let cheerTl = null;

  const EXPRESSIONS = ["happy", "curious", "coding", "hyped", "wink", "joy"];

  const showEspeMessage = (msg, ms = 2800) => {
    if (!espeBubble) return;
    espeBubble.textContent = msg;
    espeBubble.classList.add("is-visible");
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => {
      espeBubble.classList.remove("is-visible");
    }, ms);
  };

  // Smooth facial expression switcher with micro-pop
  const setExpression = (exprName) => {
    if (!EXPRESSIONS.includes(exprName) || exprName === currentExpr) return;
    const prevEl = document.getElementById(`expr-${currentExpr}`);
    const nextEl = document.getElementById(`expr-${exprName}`);
    currentExpr = exprName;

    if (!hasGSAP || !nextEl) {
      document.querySelectorAll(".espe-expr").forEach((el) => el.classList.remove("is-active"));
      nextEl?.classList.add("is-active");
      return;
    }

    if (prevEl) {
      gsap.to(prevEl, {
        autoAlpha: 0,
        scale: 0.82,
        svgOrigin: "100 84",
        duration: 0.14,
        ease: "power2.in",
        onComplete: () => prevEl.classList.remove("is-active")
      });
    }

    nextEl.classList.add("is-active");
    gsap.fromTo(
      nextEl,
      { autoAlpha: 0, scale: 0.78, svgOrigin: "100 84" },
      { autoAlpha: 1, scale: 1, svgOrigin: "100 84", duration: 0.26, ease: "back.out(2.2)" }
    );
  };

  // Per-section roaming waypoints (xPct & yPct of viewport — Espe flies across BOTH sides!)
  const SECTION_STATES = {
    hero: {
      xPct: 0.80,
      yPct: 0.50,
      scale: 1.18,
      expr: "happy",
      pose: "wave",
      bubble: "Hey! I'm espe — scroll and follow me!"
    },
    about: {
      xPct: 0.06,
      yPct: 0.68,
      scale: 0.88,
      expr: "curious",
      pose: "curious",
      bubble: "Curious how Esperanza started?"
    },
    departments: {
      xPct: 0.88,
      yPct: 0.24,
      scale: 0.84,
      expr: "coding",
      pose: "coding",
      bubble: "6 poles — devs, designers, AI & more."
    },
    events: {
      xPct: 0.05,
      yPct: 0.70,
      scale: 0.90,
      expr: "hyped",
      pose: "cheer",
      bubble: "Hackathon time! Filter events above."
    },
    projects: {
      xPct: 0.88,
      yPct: 0.56,
      scale: 0.86,
      expr: "wink",
      pose: "cool",
      bubble: "Shipped by students, open to all."
    },
    partners: {
      xPct: 0.06,
      yPct: 0.66,
      scale: 0.85,
      expr: "happy",
      pose: "idle",
      bubble: "Proudly backed by our partners."
    },
    faq: {
      xPct: 0.88,
      yPct: 0.68,
      scale: 0.86,
      expr: "curious",
      pose: "curious",
      bubble: "Got questions? Tap any row."
    },
    contact: {
      xPct: 0.06,
      yPct: 0.70,
      scale: 0.88,
      expr: "wink",
      pose: "wave",
      bubble: "Say hello — we reply fast."
    },
    footer: {
      xPct: 0.84,
      yPct: 0.56,
      scale: 1.02,
      expr: "joy",
      pose: "wave",
      bubble: "See you at the next event!"
    }
  };

  if (hasGSAP && espeStage) {
    // 1. Proper SVG joint pivots via svgOrigin (crucial so limbs rotate around real shoulders/joints!)
    gsap.set("#espeWaveArm", { svgOrigin: "138 124" });
    gsap.set("#espeWaveHand", { svgOrigin: "166 76" });
    gsap.set("#espeLeftArm", { svgOrigin: "62 128" });
    gsap.set("#espeHead", { svgOrigin: "100 118" });
    gsap.set("#espeTorso", { svgOrigin: "100 148" });
    gsap.set("#espeAntenna", { svgOrigin: "100 48" });
    gsap.set("#espeFootL", { svgOrigin: "80 176" });
    gsap.set("#espeFootR", { svgOrigin: "120 176" });
    gsap.set("#espeBodyGroup", { svgOrigin: "100 130" });
    gsap.set("#espeEyes", { svgOrigin: "100 80" });
    gsap.set("#espeShadow", { svgOrigin: "100 216" });

    // 2. Continuous FULL-BODY living idle choreography (body bob, squash-stretch, feet kicks, antenna spring, left arm rhythm)
    gsap.to("#espeBodyGroup", {
      y: -14,
      duration: 1.45,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });

    // Organic gentle figure-8 roaming drift even while hovering in a section!
    gsap.to(espeActor, {
      x: 10,
      duration: 2.3,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });

    gsap.to("#espeTorso", {
      scaleX: 1.035,
      scaleY: 0.965,
      duration: 1.45,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });

    gsap.to("#espeShadow", {
      scaleX: 0.78,
      opacity: 0.24,
      duration: 1.45,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });

    // Alternating cute hover feet kicks
    gsap.to("#espeFootL", {
      rotation: 14,
      y: -4,
      duration: 0.72,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });
    gsap.to("#espeFootR", {
      rotation: -14,
      y: -4,
      duration: 0.72,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      delay: 0.36
    });

    // Springy circuit antenna with glowing pulse dot
    gsap.to("#espeAntenna", {
      rotation: 12,
      duration: 1.15,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });
    gsap.to("#espeAntennaDot", {
      scale: 1.25,
      svgOrigin: "121 14",
      duration: 0.9,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });

    // Floating nameplate lags slightly behind body for follow-through polish
    gsap.to("#espeName", {
      y: -6,
      duration: 1.45,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      delay: 0.14
    });

    // 3. NON-STOP FULL-BODY WAVE TIMELINE (plays enthusiastically in Hero, Contact & Footer!)
    heroWaveTl = gsap.timeline({ repeat: -1, paused: false });
    heroWaveTl
      .to("#espeWaveArm", { rotation: 24, duration: 0.30, ease: "sine.inOut" })
      .to("#espeWaveHand", { rotation: 26, duration: 0.30, ease: "sine.inOut" }, "<")
      .to("#espeLeftArm", { rotation: -12, duration: 0.30, ease: "sine.inOut" }, "<")
      .to("#espeHead", { rotation: 8, y: -2, duration: 0.30, ease: "sine.inOut" }, "<")
      .to("#espeTorso", { rotation: 4, duration: 0.30, ease: "sine.inOut" }, "<")
      .to("#espeWaveArm", { rotation: -18, duration: 0.30, ease: "sine.inOut" })
      .to("#espeWaveHand", { rotation: -22, duration: 0.30, ease: "sine.inOut" }, "<")
      .to("#espeLeftArm", { rotation: 10, duration: 0.30, ease: "sine.inOut" }, "<")
      .to("#espeHead", { rotation: -6, y: 1, duration: 0.30, ease: "sine.inOut" }, "<")
      .to("#espeTorso", { rotation: -3, duration: 0.30, ease: "sine.inOut" }, "<");

    // Cheering both-arms timeline (for Events section!)
    cheerTl = gsap.timeline({ repeat: -1, paused: true });
    cheerTl
      .to("#espeWaveArm", { rotation: -22, duration: 0.28, ease: "sine.inOut" })
      .to("#espeLeftArm", { rotation: 118, duration: 0.28, ease: "sine.inOut" }, "<")
      .to("#espeHead", { y: -5, rotation: 5, duration: 0.28, ease: "sine.inOut" }, "<")
      .to("#espeWaveArm", { rotation: 14, duration: 0.28, ease: "sine.inOut" })
      .to("#espeLeftArm", { rotation: 86, duration: 0.28, ease: "sine.inOut" }, "<")
      .to("#espeHead", { y: 1, rotation: -5, duration: 0.28, ease: "sine.inOut" }, "<");

    // 4. Periodic natural eye blink + Hero playful expression bursts (smiles -> ^ ^ joy -> back!)
    const blinkLoop = () => {
      if (currentExpr === "happy") {
        gsap.timeline({
          onComplete: () => gsap.delayedCall(2.4 + Math.random() * 2.2, blinkLoop)
        })
          .to("#espeEyes", { scaleY: 0.08, duration: 0.07, ease: "power2.in" })
          .to("#espeEyes", { scaleY: 1, duration: 0.11, ease: "power2.out" });
      } else {
        gsap.delayedCall(2.2, blinkLoop);
      }
    };
    gsap.delayedCall(1.8, blinkLoop);

    // Subtle spontaneous hero smile cycle so Espe's face feels genuinely alive even before scrolling!
    const heroExpressionLoop = () => {
      if (activeSectionId === "hero") {
        const nextHeroExpr = currentExpr === "happy" ? "joy" : currentExpr === "joy" ? "wink" : "happy";
        setExpression(nextHeroExpr);
      }
      gsap.delayedCall(3.4, heroExpressionLoop);
    };
    gsap.delayedCall(3.6, heroExpressionLoop);

    // 5. Live Mouse Eye-Tracking for Espe's Pupils
    const movePupilX = gsap.quickTo("#espePupils", "x", { duration: 0.25, ease: "power2.out" });
    const movePupilY = gsap.quickTo("#espePupils", "y", { duration: 0.25, ease: "power2.out" });

    window.addEventListener("pointermove", (e) => {
      const rect = espeStage.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.4;
      const dx = gsap.utils.clamp(-3.2, 3.2, (e.clientX - cx) / 140);
      const dy = gsap.utils.clamp(-2.8, 2.8, (e.clientY - cy) / 140);
      movePupilX(dx);
      movePupilY(dy);
    });

    // 6. Apply Espe Body Pose per Section
    const applyPose = (pose) => {
      heroWaveTl.pause();
      cheerTl.pause();
      gsap.killTweensOf(["#espeHead", "#espeWaveArm", "#espeWaveHand", "#espeLeftArm"], "rotation,y");

      if (pose === "wave") {
        heroWaveTl.invalidate().restart();
      } else if (pose === "cheer") {
        cheerTl.invalidate().restart();
      } else if (pose === "curious") {
        gsap.to("#espeHead", { rotation: -13, y: 0, duration: 0.45, ease: "back.out(1.6)" });
        gsap.to("#espeWaveArm", { rotation: 34, duration: 0.45, ease: "power2.out" });
        gsap.to("#espeWaveHand", { rotation: 0, duration: 0.35, ease: "power2.out" });
        gsap.to("#espeLeftArm", { rotation: -14, duration: 0.45, ease: "power2.out" });
        gsap.to("#espeTorso", { rotation: -4, duration: 0.45, ease: "power2.out" });
      } else if (pose === "coding") {
        gsap.to("#espeHead", { rotation: 5, y: 2, duration: 0.4, ease: "power2.out" });
        gsap.to("#espeWaveArm", { rotation: 52, duration: 0.4, ease: "power2.out" });
        gsap.to("#espeWaveHand", { rotation: 0, duration: 0.35, ease: "power2.out" });
        gsap.to("#espeLeftArm", { rotation: -32, duration: 0.4, ease: "power2.out" });
        gsap.to("#espeTorso", { rotation: 3, duration: 0.4, ease: "power2.out" });
      } else if (pose === "cool") {
        gsap.to("#espeHead", { rotation: 9, y: -2, duration: 0.45, ease: "back.out(1.5)" });
        gsap.to("#espeWaveArm", { rotation: -10, duration: 0.45, ease: "power2.out" });
        gsap.to("#espeWaveHand", { rotation: 0, duration: 0.35, ease: "power2.out" });
        gsap.to("#espeLeftArm", { rotation: 24, duration: 0.45, ease: "power2.out" });
        gsap.to("#espeTorso", { rotation: 5, duration: 0.45, ease: "power2.out" });
      } else {
        gsap.to(["#espeHead", "#espeTorso", "#espeWaveArm", "#espeWaveHand", "#espeLeftArm"], {
          rotation: 0,
          y: 0,
          duration: 0.45,
          ease: "power2.out"
        });
      }
    };

    // 7. Curved-Arc Flight Engine — flies Espe smoothly anywhere on screen!
    let lastX = window.innerWidth * 0.8;
    const flyEspeToSection = (sectionId, instant = false) => {
      const cfg = SECTION_STATES[sectionId] || SECTION_STATES.hero;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isCompact = vw <= 1020;

      // Compute safe pixel coordinates inside viewport so Espe never clips off-screen
      const actorW = isCompact ? 112 : 144;
      const actorH = isCompact ? 160 : 196;
      const targetX = isCompact
        ? (cfg.xPct < 0.5 ? 12 : vw - actorW - 12)
        : gsap.utils.clamp(18, vw - actorW - 38, vw * cfg.xPct - actorW * 0.5);
      const targetY = isCompact
        ? vh - actorH - 14
        : gsap.utils.clamp(92, vh - actorH - 22, vh * cfg.yPct - actorH * 0.35);

      // Flip speech bubble side based on horizontal position
      espeStage.setAttribute("data-side", targetX < vw * 0.45 ? "left" : "right");

      const dx = targetX - lastX;
      lastX = targetX;

      if (instant) {
        gsap.set(espeStage, { x: targetX, y: targetY, scale: isCompact ? 0.85 : cfg.scale });
        setExpression(cfg.expr);
        applyPose(cfg.pose);
        return;
      }

      // Bank/tilt into flight direction + flare hover boosters!
      const bankAngle = gsap.utils.clamp(-18, 18, dx / 45);
      gsap.killTweensOf(espeStage, "x,y,scale");

      // Separate easings on X and Y bend the diagonal path into an organic curved arc!
      gsap.to(espeStage, {
        x: targetX,
        duration: 0.95,
        ease: "power3.inOut"
      });
      gsap.to(espeStage, {
        y: targetY,
        scale: isCompact ? 0.85 : cfg.scale,
        duration: 0.95,
        ease: "back.out(1.25)"
      });

      // Flight bank + landing squash-and-stretch settle
      gsap.timeline({ overwrite: "auto" })
        .to("#espeBoosters", { opacity: 1, scaleY: 1.5, svgOrigin: "100 198", duration: 0.25 })
        .to(espeActor, { rotation: bankAngle, duration: 0.38, ease: "power2.out" }, "<")
        .to(espeActor, { rotation: 0, duration: 0.52, ease: "elastic.out(1, 0.55)" })
        .to("#espeBoosters", { opacity: 0.45, scaleY: 1, duration: 0.35 }, "<");

      setExpression(cfg.expr);
      applyPose(cfg.pose);

      // Show a brief greeting pill when landing on a new section
      if (sectionId !== "hero") {
        showEspeMessage(cfg.bubble, 2400);
      }
    };

    // Place Espe immediately in the Hero waving enthusiastically
    flyEspeToSection("hero", true);
    gsap.delayedCall(0.9, () => showEspeMessage(SECTION_STATES.hero.bubble, 3200));

    // Re-position cleanly on window resize
    window.addEventListener("resize", () => flyEspeToSection(activeSectionId, true));

    // Click Espe -> celebratory spin/jump + random expression surprise + playful message!
    const clickReplies = [
      "I'm espe! Click Suggest design to tweak anything.",
      "Ready to build with Esperanza Club?",
      "Fun fact: my antenna matches the EC logo!",
      "Keep scrolling — I know shortcuts everywhere."
    ];
    let clickIdx = 0;

    espeActor?.addEventListener("click", () => {
      const nextExpr = EXPRESSIONS[(EXPRESSIONS.indexOf(currentExpr) + 1) % EXPRESSIONS.length];
      setExpression(nextExpr);

      gsap.timeline()
        .to(espeActor, { scaleX: 1.14, scaleY: 0.86, duration: 0.1, ease: "power2.in" })
        .to(espeActor, { y: -28, scaleX: 0.92, scaleY: 1.1, rotation: 360, duration: 0.48, ease: "back.out(1.8)" })
        .to(espeActor, { y: 0, scaleX: 1, scaleY: 1, duration: 0.26, ease: "bounce.out" })
        .set(espeActor, { rotation: 0 });

      showEspeMessage(clickReplies[clickIdx % clickReplies.length], 2800);
      clickIdx += 1;
    });

    // Hover Espe -> quick excited perk-up
    espeActor?.addEventListener("pointerenter", () => {
      gsap.to(espeActor, { scale: 1.08, duration: 0.2, ease: "back.out(2)" });
    });
    espeActor?.addEventListener("pointerleave", () => {
      gsap.to(espeActor, { scale: 1, duration: 0.22, ease: "power2.out" });
    });

    // Attach ScrollTrigger to every full-height section so Espe flies & reacts as you scroll
    if (window.ScrollTrigger) {
      document.querySelectorAll(".screen-section[id]").forEach((section) => {
        ScrollTrigger.create({
          trigger: section,
          start: "top 55%",
          end: "bottom 55%",
          onEnter: () => {
            if (activeSectionId !== section.id) {
              updateActiveSection(section.id, section.getAttribute("data-section-name"));
              flyEspeToSection(section.id);
            }
          },
          onEnterBack: () => {
            if (activeSectionId !== section.id) {
              updateActiveSection(section.id, section.getAttribute("data-section-name"));
              flyEspeToSection(section.id);
            }
          }
        });
      });
    }
  }

  // =========================================================================
  // 3. KINETIC GSAP HERO, 3D TILT, SCROLL PROGRESS & SECTION CHOREOGRAPHY
  // =========================================================================
  if (hasGSAP) {
    // Hero entrance animation using explicit fromTo (guaranteed opacity: 1 end state, zero conflict with ScrollTrigger!)
    const heroTl = gsap.timeline({ defaults: { ease: "power4.out" } });
    heroTl
      .fromTo(
        "#heroWordmark .wordmark-line",
        { y: 64, opacity: 0, scale: 0.92, letterSpacing: "0.18em" },
        { y: 0, opacity: 1, scale: 1, letterSpacing: "-0.04em", duration: 0.9, stagger: 0.12, clearProps: "letterSpacing" }
      )
      .fromTo(
        ".hero-emblem-img",
        { scale: 0.72, y: 34, opacity: 0 },
        { scale: 1, y: 0, opacity: 1, duration: 0.85, ease: "back.out(1.45)" },
        "-=0.6"
      )
      .fromTo(
        ".gsap-hero",
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, stagger: 0.1 },
        "-=0.45"
      );

    // Continuous subtle floating breath on the foreground Hero emblem (starts right after entrance)
    heroTl.add(() => {
      gsap.to(".hero-emblem-img", {
        y: -11,
        duration: 2.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut"
      });
    });

    // Smooth interactive 3D tilt on Hero logo following cursor
    const heroEl = document.getElementById("hero");
    const tiltLogoX = gsap.quickTo("#heroLogoFg", "rotationY", { duration: 0.45, ease: "power2.out" });
    const tiltLogoY = gsap.quickTo("#heroLogoFg", "rotationX", { duration: 0.45, ease: "power2.out" });
    const shiftWordX = gsap.quickTo("#heroWordmark", "x", { duration: 0.6, ease: "power2.out" });
    const shiftWordY = gsap.quickTo("#heroWordmark", "y", { duration: 0.6, ease: "power2.out" });

    heroEl?.addEventListener("pointermove", (e) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      tiltLogoX(nx * 10);
      tiltLogoY(-ny * 8);
      shiftWordX(-nx * 18);
      shiftWordY(-ny * 10);
    });
    heroEl?.addEventListener("pointerleave", () => {
      tiltLogoX(0);
      tiltLogoY(0);
      shiftWordX(0);
      shiftWordY(0);
    });

    // Bounce hint on scroll-cue arrow
    gsap.to(".scroll-cue svg", {
      y: 5,
      duration: 0.85,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut"
    });

    if (window.ScrollTrigger) {
      // Top thin GSAP scroll progress bar
      gsap.to("#scrollProgress", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: {
          trigger: document.body,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.15
        }
      });

      // Dramatic scroll-scrubbed depth split in Hero (targets wrapper #heroLogoFg — zero conflict with .hero-emblem-img!)
      gsap.to("#heroWordmark .wordmark-line:first-child", {
        x: -75,
        ease: "none",
        scrollTrigger: {
          trigger: "#hero",
          start: "top top",
          end: "bottom top",
          scrub: true
        }
      });
      gsap.to("#heroWordmark .wordmark-sub", {
        x: 75,
        ease: "none",
        scrollTrigger: {
          trigger: "#hero",
          start: "top top",
          end: "bottom top",
          scrub: true
        }
      });
      gsap.to("#heroLogoFg", {
        y: -85,
        scale: 0.86,
        ease: "none",
        scrollTrigger: {
          trigger: "#hero",
          start: "top top",
          end: "bottom top",
          scrub: true
        }
      });

      // Full-section kinetic entrances using explicit fromTo (never gets stuck at opacity: 0!)
      document.querySelectorAll(".screen-section:not(#hero)").forEach((section) => {
        const reveals = section.querySelectorAll(".gsap-reveal");
        const staggers = section.querySelectorAll(".gsap-stagger");

        if (reveals.length) {
          gsap.fromTo(
            reveals,
            { y: 38, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.62,
              stagger: 0.09,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: section,
                start: "top 86%",
                once: true
              }
            }
          );
        }

        if (staggers.length) {
          gsap.fromTo(
            staggers,
            { y: 42, scale: 0.94, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.54,
              stagger: 0.055,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: section,
                start: "top 82%",
                once: true
              }
            }
          );
        }
      });
    }
  }

  // Smooth GSAP anchor scrolling for navbar, buttons & right-side progress rail
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (e) => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;
      e.preventDefault();
      if (hasGSAP && window.ScrollToPlugin) {
        gsap.to(window, {
          duration: 0.75,
          scrollTo: { y: targetEl, offsetY: 0 },
          ease: "power3.inOut"
        });
      } else {
        targetEl.scrollIntoView({ behavior: "smooth" });
      }
    });
  });

  // =========================================================================
  // 4. Active Section State (Navbar, Rail & Smart Design Drawer Pre-Select)
  // =========================================================================
  const navLinks = document.querySelectorAll(".nav-links a");
  const railDots = document.querySelectorAll(".rail-dot");
  const suggestSectionSelect = document.getElementById("suggestSection");

  function updateActiveSection(id, sectionName) {
    activeSectionId = id;
    navLinks.forEach((l) => l.classList.toggle("is-active", l.getAttribute("href") === `#${id}`));
    railDots.forEach((d) => d.classList.toggle("is-active", d.getAttribute("data-section") === id));
    if (suggestSectionSelect && sectionName) {
      const match = Array.from(suggestSectionSelect.options).find((o) => o.value === sectionName);
      if (match) suggestSectionSelect.value = sectionName;
    }
  }

  // =========================================================================
  // 5. Impact Counters (GSAP Roll)
  // =========================================================================
  const counters = document.querySelectorAll("[data-count]");
  const animateCounter = (el) => {
    const target = Number(el.getAttribute("data-count")) || 0;
    const suffix = el.getAttribute("data-suffix") || "";
    const obj = { val: 0 };
    if (hasGSAP) {
      gsap.to(obj, {
        val: target,
        duration: 1.0,
        ease: "power2.out",
        onUpdate: () => {
          el.textContent = `${Math.round(obj.val)}${suffix}`;
        }
      });
    } else {
      el.textContent = `${target}${suffix}`;
    }
  };

  if ("IntersectionObserver" in window && counters.length) {
    const counterObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            counterObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.35 }
    );
    counters.forEach((c) => counterObs.observe(c));
  }

  // =========================================================================
  // 6. Event Category Filter (Animated with GSAP)
  // =========================================================================
  const filterTabs = document.querySelectorAll(".filter-tab");
  const eventCards = document.querySelectorAll(".event-card");

  filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const filter = tab.getAttribute("data-filter");
      filterTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });

      const shown = [];
      eventCards.forEach((card) => {
        const match = filter === "all" || card.getAttribute("data-category") === filter;
        card.classList.toggle("is-hidden", !match);
        if (match) shown.push(card);
      });

      if (hasGSAP && shown.length) {
        gsap.fromTo(
          shown,
          { opacity: 0, y: 18, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.34, stagger: 0.05, ease: "power3.out", clearProps: "transform" }
        );
      }
    });
  });

  // =========================================================================
  // 7. FAQ Accordion
  // =========================================================================
  const faqItems = document.querySelectorAll(".faq-item");
  faqItems.forEach((item) => {
    const trigger = item.querySelector(".faq-trigger");
    trigger?.addEventListener("click", () => {
      const isOpen = item.classList.contains("is-open");
      faqItems.forEach((other) => {
        other.classList.remove("is-open");
        other.querySelector(".faq-trigger")?.setAttribute("aria-expanded", "false");
      });
      if (!isOpen) {
        item.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
        const panel = item.querySelector(".faq-panel");
        if (hasGSAP && panel) {
          gsap.fromTo(panel, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.24, ease: "power2.out" });
        }
      }
    });
  });

  // =========================================================================
  // 8. Modals, Drawers & Separate Design Review Studio Window
  // =========================================================================
  const drawer = document.getElementById("mobileDrawer");
  const menuToggle = document.getElementById("menuToggle");
  const joinModal = document.getElementById("joinModal");

  // Hide nested "Suggest design" button when loaded inside suggest.html's live preview iframe
  const isReviewPreview = new URLSearchParams(window.location.search).get("review") === "1";
  if (isReviewPreview) {
    document.querySelectorAll("[data-open-suggest]").forEach((el) => {
      el.style.display = "none";
    });

    const jumpInPreview = (sectionId, instant = false) => {
      const target = document.getElementById(sectionId);
      if (!target) return;
      if (hasGSAP && window.ScrollToPlugin && !instant) {
        gsap.to(window, {
          duration: 0.55,
          scrollTo: { y: target, offsetY: 0 },
          ease: "power3.inOut",
          onComplete: () => window.ScrollTrigger?.refresh()
        });
      } else {
        target.scrollIntoView({ behavior: instant ? "auto" : "smooth", block: "start" });
        setTimeout(() => window.ScrollTrigger?.refresh(), 120);
      }
    };

    // Support direct parent-frame section jumping from Suggest Studio & Admin Inspector
    window.addEventListener("message", (event) => {
      const msg = event.data;
      if (msg && msg.type === "esperanza-jump" && typeof msg.sectionId === "string") {
        jumpInPreview(msg.sectionId, Boolean(msg.instant));
      }
    });

    // Honor initial #hash jump cleanly once layout settles
    if (window.location.hash) {
      const initialId = window.location.hash.replace(/^#/, "");
      setTimeout(() => jumpInPreview(initialId, true), 120);
    }
  }

  const setOverlay = (el, open, focusId) => {
    if (!el) return;
    el.classList.toggle("is-open", open);
    el.setAttribute("aria-hidden", String(!open));
    const anyOpen = [drawer, joinModal].some((n) => n?.classList.contains("is-open"));
    document.body.style.overflow = anyOpen ? "hidden" : "";
    if (open && focusId) {
      setTimeout(() => document.getElementById(focusId)?.focus(), 60);
    }
  };

  menuToggle?.addEventListener("click", () => {
    setOverlay(drawer, true);
    menuToggle.setAttribute("aria-expanded", "true");
  });
  document.querySelectorAll("[data-close-drawer]").forEach((el) => {
    el.addEventListener("click", () => {
      setOverlay(drawer, false);
      menuToggle?.setAttribute("aria-expanded", "false");
    });
  });

  document.querySelectorAll("[data-open-join]").forEach((el) => {
    el.addEventListener("click", () => setOverlay(joinModal, true, "joinName"));
  });
  document.querySelectorAll("[data-close-modal]").forEach((el) => {
    el.addEventListener("click", () => setOverlay(joinModal, false));
  });

  // Open the Visual Design Review Studio in the same browser window
  document.querySelectorAll("[data-open-suggest]").forEach((el) => {
    el.addEventListener("click", () => {
      const targetUrl = `./suggest.html?section=${encodeURIComponent(activeSectionId || "hero")}`;
      window.location.href = targetUrl;
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setOverlay(drawer, false);
      setOverlay(joinModal, false);
      menuToggle?.setAttribute("aria-expanded", "false");
    }
  });

  // =========================================================================
  // 9. Navbar Suggestions Count Badge (Live Sync from Supabase)
  // =========================================================================
  const suggestCount = document.getElementById("suggestCount");

  const refreshSuggestBadge = async () => {
    if (!suggestCount || isReviewPreview) return;
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/design_suggestions?select=id`,
        {
          method: "GET",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`
          }
        }
      );
      if (!res.ok) return;
      const rows = await res.json();
      if (Array.isArray(rows)) {
        suggestCount.textContent = String(rows.length);
      }
    } catch {
      // Ignore offline count fetch errors
    }
  };

  refreshSuggestBadge();

  // =========================================================================
  // 10. Contact & Join Forms + Footer Year
  // =========================================================================
  const wireForm = (formId, statusId, msg) => {
    const form = document.getElementById(formId);
    const status = document.getElementById(statusId);
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      if (status) status.textContent = msg;
      form.reset();
      showSnackbar(msg);
    });
  };

  wireForm("contactForm", "contactStatus", "Message received. We will reply shortly.");
  wireForm("joinForm", "joinStatus", "Application submitted. Check your inbox.");

  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
