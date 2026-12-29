(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Constants & Geometry (logical 1280 x 720 pitch space)
  // ---------------------------------------------------------------------------
  const WIDTH = 1280;
  const HEIGHT = 720;

  const GOAL = {
    left: 290,
    right: 990,
    top: 205,
    bottom: 439,
    postWidth: 11,
    crossbarHeight: 11,
    backInsetX: 52,
    backInsetY: 26,
    get width() {
      return this.right - this.left;
    },
    get height() {
      return this.bottom - this.top;
    },
    get centerX() {
      return (this.left + this.right) / 2;
    },
  };

  const BALL = {
    startX: WIDTH / 2,
    startY: 636,
    startRadius: 31,
    goalRadius: 12,
    minAimX: GOAL.left - 110,
    maxAimX: GOAL.right + 110,
    minAimY: GOAL.top - 75,
    maxAimY: GOAL.bottom + 30,
  };

  const FIELD = {
    horizonY: 262,
    goalLineY: GOAL.bottom,
    bottomY: HEIGHT,
    // Outer touchline corners (perspective trapezoid)
    topLeftX: 96,
    topRightX: 1184,
    bottomLeftX: 12,
    bottomRightX: 1268,
    // 6-yard goal area
    goalArea: {
      topLeftX: 225,
      topRightX: 1055,
      bottomLeftX: 165,
      bottomRightX: 1115,
      bottomY: 516,
    },
    // 18-yard penalty area
    penaltyArea: {
      topLeftX: 150,
      topRightX: 1130,
      bottomLeftX: 68,
      bottomRightX: 1212,
      bottomY: 678,
    },
    penaltySpotY: 659,
    cornerArcRx: 26,
    cornerArcRy: 9,
  };

  function getTouchlineXAtY(y) {
    const t = Math.max(0, Math.min(1, (y - FIELD.goalLineY) / (FIELD.bottomY - FIELD.goalLineY)));
    return {
      left: FIELD.topLeftX + (FIELD.bottomLeftX - FIELD.topLeftX) * t,
      right: FIELD.topRightX + (FIELD.bottomRightX - FIELD.topRightX) * t,
    };
  }

  function isInsideField(x, y) {
    if (y < FIELD.goalLineY || y > FIELD.bottomY) return false;
    const edges = getTouchlineXAtY(y);
    return x >= edges.left && x <= edges.right;
  }

  function isInsideGoal(x, y) {
    return x > GOAL.left + 4 && x < GOAL.right - 4 && y > GOAL.top + 4 && y < GOAL.bottom + 8;
  }

  const PLAYER = {
    baseX: BALL.startX - 78,
    baseY: BALL.startY + 34,
    jerseyColor: "#14b87a",
    jerseyDark: "#0b6e49",
    shortsColor: "#0e1e29",
    accentColor: "#ffcf4d",
    number: "10",
  };

  const BEST_SCORE_KEY = "target_soccer_phase1_best";

  // Easy Tutorial Level (large, slowly moving targets + generous shots & time)
  const TUTORIAL_LEVEL = {
    label: "Tutorial: Easy Practice",
    shots: 8,
    timeLimit: 60,
    targets: [
      { rx: 0.22, ry: 0.38, radius: 50, pattern: "static", bonus: 1 },
      { rx: 0.56, ry: 0.34, radius: 48, pattern: "horizontal", speedX: 0.52, ampX: 110, phase: 0, bonus: 1 },
      { rx: 0.80, ry: 0.54, radius: 48, pattern: "vertical", speedY: 0.50, ampY: 42, phase: 0.8, bonus: 1 },
    ],
  };

  // Round definitions (8 distinct movement patterns across 5 escalating rounds)
  const ROUNDS = [
    {
      label: "Round 1: Glide & Corners",
      shots: 5,
      timeLimit: 35,
      targets: [
        { rx: 0.16, ry: 0.30, radius: 42, pattern: "static", bonus: 1 },
        { rx: 0.84, ry: 0.30, radius: 42, pattern: "static", bonus: 1 },
        { rx: 0.50, ry: 0.58, radius: 42, pattern: "horizontal", speedX: 1.05, ampX: 145, phase: 0, bonus: 1.15 },
      ],
    },
    {
      label: "Round 2: Obstacles & Hazards",
      shots: 6,
      timeLimit: 38,
      obstacles: [
        { type: "wall", rx: 0.31, ry: 0.68, width: 44, height: 108 },
        { type: "wall", rx: 0.69, ry: 0.68, width: 44, height: 108 },
        { type: "hazard", pattern: "horizontal", rx: 0.50, ry: 0.42, radius: 23, speedX: 1.45, ampX: 145, phase: 0, penalty: 50 },
      ],
      targets: [
        { rx: 0.14, ry: 0.46, radius: 36, pattern: "vertical", speedY: 1.45, ampY: 46, phase: 0, bonus: 1.25 },
        { rx: 0.86, ry: 0.46, radius: 36, pattern: "vertical", speedY: 1.45, ampY: 46, phase: Math.PI, bonus: 1.25 },
        { rx: 0.50, ry: 0.64, radius: 35, pattern: "pendulum", speedX: 1.35, maxAngle: 0.88, phase: 0.3, bonus: 1.4 },
      ],
    },
    {
      label: "Round 3: Diagonal & Orbit",
      shots: 6,
      timeLimit: 40,
      obstacles: [
        { type: "hazard", pattern: "vertical", rx: 0.50, ry: 0.50, radius: 22, speedY: 1.75, ampY: 56, phase: 0, penalty: 50 },
      ],
      targets: [
        { rx: 0.24, ry: 0.46, radius: 34, pattern: "diagonal", speedX: 1.45, ampX: 88, ampY: 54, phase: 0, bonus: 1.4 },
        { rx: 0.76, ry: 0.46, radius: 34, pattern: "ellipse", speedX: 1.4, ampX: 86, speedY: 1.4, ampY: 44, phase: 1.8, bonus: 1.5 },
        { rx: 0.50, ry: 0.30, radius: 29, pattern: "horizontal", speedX: 2.1, ampX: 210, phase: 1.1, bonus: 1.8, isBonus: true },
      ],
    },
    {
      label: "Round 4: Zigzag & Patrol",
      shots: 6,
      timeLimit: 40,
      obstacles: [
        { type: "hazard", pattern: "diagonal", rx: 0.50, ry: 0.48, radius: 22, speedX: 1.6, ampX: 120, ampY: 52, phase: 0.4, penalty: 60 },
      ],
      targets: [
        { rx: 0.27, ry: 0.48, radius: 31, pattern: "patrol", speedX: 1.0, ampX: 90, ampY: 50, phase: 0, bonus: 1.6 },
        { rx: 0.72, ry: 0.48, radius: 31, pattern: "zigzag", speedX: 0.85, ampX: 100, ampY: 46, phase: 0.7, bonus: 1.65 },
        { rx: 0.50, ry: 0.54, radius: 28, pattern: "figure8", speedX: 1.55, ampX: 170, speedY: 1.55, ampY: 44, phase: 0.4, bonus: 2.1, isBonus: true },
      ],
    },
    {
      label: "Round 5: Master Mix",
      shots: 7,
      timeLimit: 45,
      obstacles: [
        { type: "hazard", pattern: "ellipse", rx: 0.33, ry: 0.48, radius: 21, speedX: 1.55, ampX: 64, speedY: 1.55, ampY: 44, phase: 0, penalty: 60 },
        { type: "hazard", pattern: "ellipse", rx: 0.67, ry: 0.48, radius: 21, speedX: 1.55, ampX: 64, speedY: 1.55, ampY: 44, phase: Math.PI, penalty: 60 },
      ],
      targets: [
        { rx: 0.19, ry: 0.50, radius: 29, pattern: "patrol", speedX: 1.25, ampX: 62, ampY: 52, phase: 0.3, bonus: 1.8 },
        { rx: 0.81, ry: 0.50, radius: 29, pattern: "diagonal", speedX: 1.8, ampX: 62, ampY: -54, phase: 1.2, bonus: 1.8 },
        { rx: 0.50, ry: 0.66, radius: 30, pattern: "pendulum", speedX: 1.75, maxAngle: 1.02, phase: 0, bonus: 1.9 },
        { rx: 0.50, ry: 0.30, radius: 26, pattern: "zigzag", speedX: 1.1, ampX: 185, ampY: 26, phase: 0.2, bonus: 2.4, isBonus: true },
      ],
    },
    {
      label: "Round 6: Turbo Arena",
      shots: 7,
      timeLimit: 36,
      blocker: true,
      obstacles: [
        { type: "hazard", pattern: "figure8", rx: 0.50, ry: 0.48, radius: 22, speedX: 1.65, ampX: 165, speedY: 1.65, ampY: 48, phase: 0, penalty: 75 },
      ],
      targets: [
        { rx: 0.18, ry: 0.44, radius: 27, pattern: "vertical", speedY: 2.55, ampY: 58, phase: 0, bonus: 2.0 },
        { rx: 0.82, ry: 0.44, radius: 27, pattern: "vertical", speedY: 2.55, ampY: 58, phase: Math.PI, bonus: 2.0 },
        { rx: 0.50, ry: 0.28, radius: 26, pattern: "horizontal", speedX: 2.75, ampX: 215, phase: 0.3, bonus: 2.2 },
        { rx: 0.50, ry: 0.62, radius: 25, pattern: "figure8", speedX: 2.05, ampX: 195, speedY: 2.05, ampY: 42, phase: 1.1, bonus: 2.6, isBonus: true },
      ],
    },
  ];

  // ---------------------------------------------------------------------------
  // DOM Elements & Canvas Initialization (HiDPI / DPR-aware)
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    console.error("Target Soccer: #gameCanvas element not found.");
    return;
  }

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    console.error("Target Soccer: 2D canvas rendering context is unavailable.");
    return;
  }

  const canvasMetrics = {
    dpr: 1,
    scaleX: 1,
    scaleY: 1,
    pixelWidth: WIDTH,
    pixelHeight: HEIGHT,
  };

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width || WIDTH;
    const cssHeight = rect.height || HEIGHT;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const targetW = Math.max(1, Math.round(cssWidth * dpr));
    const targetH = Math.max(1, Math.round(cssHeight * dpr));

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    canvasMetrics.dpr = dpr;
    canvasMetrics.pixelWidth = targetW;
    canvasMetrics.pixelHeight = targetH;
    canvasMetrics.scaleX = targetW / WIDTH;
    canvasMetrics.scaleY = targetH / HEIGHT;

    ctx.setTransform(canvasMetrics.scaleX, 0, 0, canvasMetrics.scaleY, 0, 0);
    ctx.imageSmoothingEnabled = true;
    if ("imageSmoothingQuality" in ctx) {
      ctx.imageSmoothingQuality = "high";
    }
  }

  function initCanvas() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(resizeCanvas);
      ro.observe(canvas);
    }
  }

  const hudRound = document.getElementById("hudRound");
  const hudScore = document.getElementById("hudScore");
  const hudCurrentScore = document.getElementById("hudCurrentScore");
  const hudBest = document.getElementById("hudBest");
  const hudStreak = document.getElementById("hudStreak");
  const streakCard = document.getElementById("streakCard");
  const hudTimer = document.getElementById("hudTimer");
  const timerCard = document.getElementById("timerCard");
  const hudBalls = document.getElementById("hudBalls");
  const objectiveText = document.getElementById("objectiveText");
  const roundObjective = document.getElementById("roundObjective");

  const startOverlay = document.getElementById("startOverlay");
  const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const roundBanner = document.getElementById("roundBanner");
  const bannerSub = document.getElementById("bannerSub");
  const bannerTitle = document.getElementById("bannerTitle");

  const btnStart = document.getElementById("btnStart");
  const btnTutorial = document.getElementById("btnTutorial");
  const btnChallenge = document.getElementById("btnChallenge");
  const btnNextLevel = document.getElementById("btnNextLevel");
  const btnPlayAgain = document.getElementById("btnPlayAgain");
  const btnRetryLevel = document.getElementById("btnRetryLevel");
  const btnRestartAll = document.getElementById("btnRestartAll");

  const lvlCompleteBadge = document.getElementById("lvlCompleteBadge");
  const lvlCompleteTitle = document.getElementById("lvlCompleteTitle");
  const lvlNextPreview = document.getElementById("lvlNextPreview");
  const lvlStatRound = document.getElementById("lvlStatRound");
  const lvlStatBall = document.getElementById("lvlStatBall");
  const lvlStatTime = document.getElementById("lvlStatTime");
  const lvlStatTotal = document.getElementById("lvlStatTotal");
  const autoNextBar = document.getElementById("autoNextBar");
  const autoNextHint = document.getElementById("autoNextHint");
  const btnMute = document.getElementById("btnMute");
  const muteIcon = document.getElementById("muteIcon");
  const btnRestart = document.getElementById("btnRestart");

  const statScore = document.getElementById("statScore");
  const statBest = document.getElementById("statBest");
  const statAccuracy = document.getElementById("statAccuracy");
  const statBullseyes = document.getElementById("statBullseyes");
  const endBadge = document.getElementById("endBadge");
  const endTitle = document.getElementById("endTitle");
  const endSubtitle = document.getElementById("endSubtitle");

  // ---------------------------------------------------------------------------
  // Web Audio Synthesizer (zero external assets)
  // ---------------------------------------------------------------------------
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playKick(power) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(140 + power * 60, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      gain.gain.setValueAtTime(0.35 + power * 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playNet() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.18);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(900, now);
      filter.Q.setValueAtTime(0.9, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    }

    playTargetHit(isBullseye) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = isBullseye ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = isBullseye ? "sine" : "triangle";
        const start = now + idx * 0.045;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.16, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(start);
        osc.stop(start + 0.25);
      });
    }

    playPost() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [320, 485].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.28);
        gain.gain.setValueAtTime(i === 0 ? 0.14 : 0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);
      });
    }

    playTick() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.06);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playWhistle() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(2650, now);
      lfo.frequency.setValueAtTime(34, now);
      lfoGain.gain.setValueAtTime(110, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
      gain.gain.setValueAtTime(0.12, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.38);
      lfo.stop(now + 0.38);
    }
  }

  const sfx = new SoundFX();

  // ---------------------------------------------------------------------------
  // Game State
  // ---------------------------------------------------------------------------
  const state = {
    phase: "menu", // menu | aim | charge | flight | roundTransition | gameover
    tutorialMode: false,
    challengeMode: false,
    roundIndex: 0,
    score: 0,
    roundScore: 0,
    displayScore: 0,
    scoreHistory: [],
    bestScore: loadBestScore(),
    streak: 0,
    shotsLeft: 5,
    timeLeft: 35,
    roundTimeLimit: 35,
    lastTickSecond: 35,
    totalShots: 0,
    hits: 0,
    bullseyes: 0,
    elapsed: 0,
    transitionTimer: 0,
    transitionDuration: 4.0,
    lastLevelSummary: null,
    shakeTime: 0,
    shakeStrength: 0,

    // Aiming, Direction, Curve & Power
    aimX: GOAL.centerX,
    aimY: GOAL.top + GOAL.height * 0.44,
    power: 0,
    powerDir: 1,
    powerOscillating: false,
    curve: 0, // -1 (bend left) .. 0 (straight) .. +1 (bend right)
    lastKick: null,

    // Active input mode & keyboard flags
    inputMode: "mouse", // mouse | keyboard | touch
    chargeSource: null, // mouse | keyboard | touch | null
    keys: {
      ArrowLeft: false,
      ArrowRight: false,
      ArrowUp: false,
      ArrowDown: false,
      KeyA: false,
      KeyD: false,
      KeyW: false,
      KeyS: false,
      KeyQ: false,
      KeyE: false,
      ShiftLeft: false,
      ShiftRight: false,
    },

    // Active entities
    targets: [],
    obstacles: [],
    particles: [],
    shockwaves: [],
    popups: [],
    trail: [],
    crowdLights: [],

    // Collision & hit-juice state
    hitstopTimer: 0,
    lastCollision: null,

    // Net ripple effect
    netRipple: { x: GOAL.centerX, y: GOAL.top + 100, strength: 0, time: 0 },

    // Moving goalie blocker (active in Challenge Arena & Round 6+)
    blocker: {
      active: false,
      x: GOAL.centerX,
      y: GOAL.bottom - 58,
      width: 66,
      height: 112,
      speed: 1.8,
      ampX: 215,
      hitFlash: 0,
    },

    // Player (striker) state
    player: {
      x: PLAYER.baseX,
      y: PLAYER.baseY,
      targetX: PLAYER.baseX,
      pose: "idle", // idle | windup | kick | celebrate
      kickTimer: 0,
      kickDuration: 0.42,
      lean: 0,
      windup: 0,
    },

    // Ball flight state
    ball: {
      x: BALL.startX,
      y: BALL.startY,
      radius: BALL.startRadius,
      shadowY: BALL.startY + 22,
      spin: 0,
      active: false,
      t: 0,
      duration: 0.55,
      targetX: GOAL.centerX,
      targetY: GOAL.top + 100,
      arcHeight: 45,
      curveOffset: 0,
      power: 0.7,
      outcome: null, // null | goal | post | miss
      resolved: false,
      postVx: 0,
      postVy: 0,
      settleTimer: 0,
    },
  };

  // Pre-generate blurred stadium crowd lights for consistent cozy atmosphere
  for (let i = 0; i < 110; i++) {
    state.crowdLights.push({
      x: Math.random() * WIDTH,
      y: 78 + Math.random() * 145,
      r: 1.5 + Math.random() * 2.8,
      hue: Math.random() < 0.15 ? "#ffcf4d" : Math.random() < 0.35 ? "#7ce7ff" : "#ffffff",
      alpha: 0.18 + Math.random() * 0.42,
      twinkleOffset: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.2 + Math.random() * 2.4,
    });
  }

  function loadBestScore() {
    try {
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore(value) {
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(value));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  // ---------------------------------------------------------------------------
  // Round & Entity Setup
  // ---------------------------------------------------------------------------
  function getActiveLevelDef() {
    if (state.tutorialMode) return TUTORIAL_LEVEL;
    return ROUNDS[state.roundIndex % ROUNDS.length];
  }

  function loadTutorialLevel() {
    state.tutorialMode = true;
    state.challengeMode = false;
    state.blocker.active = false;
    state.obstacles = [];
    state.roundIndex = 0;
    state.roundScore = 0;
    state.shotsLeft = TUTORIAL_LEVEL.shots;
    state.roundTimeLimit = TUTORIAL_LEVEL.timeLimit;
    state.timeLeft = TUTORIAL_LEVEL.timeLimit;
    state.lastTickSecond = TUTORIAL_LEVEL.timeLimit;

    state.targets = TUTORIAL_LEVEL.targets.map((t, i) => {
      const baseX = GOAL.left + GOAL.width * t.rx;
      const baseY = GOAL.top + GOAL.height * t.ry;
      return {
        id: i,
        baseX,
        baseY,
        x: baseX,
        y: baseY,
        prevX: baseX,
        prevY: baseY,
        radius: t.radius,
        pattern: t.pattern,
        speedX: t.speedX || 0,
        ampX: t.ampX || 0,
        speedY: t.speedY || 0,
        ampY: t.ampY || 0,
        maxAngle: t.maxAngle || 0.85,
        phase: t.phase || 0,
        bonus: t.bonus || 1,
        isBonus: false,
        alive: true,
        hitAnim: 0,
        shatterTimer: 0,
      };
    });

    updateObjectiveText();
    resetBall();
    updateHUD();
  }

  function loadRound(index) {
    state.tutorialMode = false;
    state.roundIndex = index;
    const def = ROUNDS[index % ROUNDS.length];
    const loopCount = Math.floor(index / ROUNDS.length);
    const challengeSpeed = state.challengeMode ? 1.48 : 1.0;
    const challengeRadius = state.challengeMode ? 0.88 : 1.0;
    const speedBoost = (1 + loopCount * 0.22) * challengeSpeed;
    const radiusScale = Math.max(0.72, (1 - loopCount * 0.08) * challengeRadius);

    state.roundScore = 0;
    state.shotsLeft = def.shots;
    const baseTime = def.timeLimit || 35;
    state.roundTimeLimit = Math.max(22, Math.round((state.challengeMode ? baseTime * 0.82 : baseTime) - loopCount * 3));
    state.timeLeft = state.roundTimeLimit;
    state.lastTickSecond = Math.ceil(state.timeLeft);

    // Enable moving blocker shield in Challenge Arena or Round 6+
    state.blocker.active = Boolean(state.challengeMode || def.blocker || loopCount > 0);
    state.blocker.speed = state.challengeMode ? 2.15 + loopCount * 0.25 : 1.7 + loopCount * 0.2;
    state.blocker.width = state.challengeMode ? 72 : 62;
    state.blocker.hitFlash = 0;

    // Load arena obstacles & hazards (walls & multi-pattern moving penalty bumpers)
    state.obstacles = (def.obstacles || []).map((o, i) => {
      const baseX = GOAL.left + GOAL.width * o.rx;
      const baseY = GOAL.top + GOAL.height * o.ry;
      return {
        id: i,
        type: o.type, // "wall" | "hazard"
        pattern: o.pattern || (o.type === "hazard" ? "horizontal" : "static"),
        baseX,
        baseY,
        x: baseX,
        y: baseY,
        width: o.width || 44,
        height: o.height || 96,
        radius: o.radius || 22,
        speedX: (o.speedX || 0) * speedBoost,
        ampX: o.ampX || 0,
        speedY: (o.speedY || o.speedX || 0) * speedBoost,
        ampY: o.ampY || 0,
        phase: o.phase || 0,
        penalty: o.penalty || 50,
        hitFlash: 0,
      };
    });
    state.targets = def.targets.map((t, i) => {
      const baseX = GOAL.left + GOAL.width * t.rx;
      const baseY = GOAL.top + GOAL.height * t.ry;
      return {
        id: i,
        baseX,
        baseY,
        x: baseX,
        y: baseY,
        prevX: baseX,
        prevY: baseY,
        radius: t.radius * radiusScale,
        pattern: t.pattern || (t.speedX ? "horizontal" : "static"),
        speedX: (t.speedX || 0) * speedBoost,
        ampX: t.ampX || 0,
        speedY: (t.speedY || 0) * speedBoost,
        ampY: t.ampY || 0,
        maxAngle: t.maxAngle || 0.85,
        phase: t.phase || 0,
        bonus: t.bonus + loopCount * 0.3,
        isBonus: Boolean(t.isBonus),
        alive: true,
        hitAnim: 0,
        shatterTimer: 0,
      };
    });

    updateObjectiveText();
    resetBall();
    updateHUD();
  }

  function updateObjectiveText() {
    if (state.tutorialMode) {
      const hitsDone = state.targets.filter((t) => !t.alive).length;
      if (hitsDone === 0) {
        objectiveText.textContent = "Tutorial Step 1/3: Aim at a target & hold Click / Space";
      } else if (hitsDone === 1) {
        objectiveText.textContent = "Tutorial Step 2/3: Lead the slow moving target!";
      } else if (hitsDone === 2) {
        objectiveText.textContent = "Tutorial Step 3/3: Hit the last target (try Q/E to curl)";
      } else {
        objectiveText.textContent = "Tutorial Complete! Entering Round 1...";
      }
      return;
    }

    if (roundObjective) {
      roundObjective.classList.toggle("challenge-active", state.challengeMode && !state.tutorialMode);
    }

    const def = ROUNDS[state.roundIndex % ROUNDS.length];
    const loopCount = Math.floor(state.roundIndex / ROUNDS.length);
    const aliveCount = state.targets.filter((t) => t.alive).length;
    const modeTag = state.challengeMode ? "🔥 CHALLENGE • " : "";
    const prefix = loopCount > 0 ? `${modeTag}Overtime ${state.roundIndex + 1}` : `${modeTag}${def.label}`;
    objectiveText.textContent =
      aliveCount > 0
        ? `${prefix} — ${aliveCount} target${aliveCount === 1 ? "" : "s"} left`
        : `${prefix} — Cleared!`;
  }

  function triangleWave(u) {
    return (2 / Math.PI) * Math.asin(Math.sin(u));
  }

  function computeTargetPosition(target, time) {
    const minX = GOAL.left + target.radius + 14;
    const maxX = GOAL.right - target.radius - 14;
    const minY = GOAL.top + target.radius + 12;
    const maxY = GOAL.bottom - target.radius - 12;

    let x = target.baseX;
    let y = target.baseY;
    const phase = target.phase;

    if (target.pattern === "horizontal") {
      x += Math.sin(time * target.speedX + phase) * target.ampX;
    } else if (target.pattern === "vertical") {
      y += Math.sin(time * target.speedY + phase) * target.ampY;
    } else if (target.pattern === "diagonal") {
      const a = time * target.speedX + phase;
      x += Math.sin(a) * target.ampX;
      y += Math.sin(a) * target.ampY;
    } else if (target.pattern === "pendulum") {
      const pivotY = GOAL.top + 8;
      const armLen = Math.max(48, target.baseY - pivotY);
      const theta = Math.sin(time * target.speedX + phase) * target.maxAngle;
      x = target.baseX + Math.sin(theta) * armLen;
      y = pivotY + Math.cos(theta) * armLen;
    } else if (target.pattern === "zigzag") {
      const a = time * target.speedX + phase;
      x += triangleWave(a) * target.ampX;
      y += triangleWave(a * 3) * target.ampY;
    } else if (target.pattern === "patrol") {
      const period = Math.PI * 2;
      const norm = ((((time * target.speedX + phase) % period) + period) % period) / period;
      const p = norm * 4;
      if (p < 1) {
        x += (-1 + 2 * p) * target.ampX;
        y -= target.ampY;
      } else if (p < 2) {
        x += target.ampX;
        y += (-1 + 2 * (p - 1)) * target.ampY;
      } else if (p < 3) {
        x += (1 - 2 * (p - 2)) * target.ampX;
        y += target.ampY;
      } else {
        x -= target.ampX;
        y += (1 - 2 * (p - 3)) * target.ampY;
      }
    } else if (target.pattern === "ellipse") {
      x += Math.sin(time * target.speedX + phase) * target.ampX;
      y += Math.cos(time * target.speedY + phase) * target.ampY;
    } else if (target.pattern === "figure8") {
      const a = time * target.speedX + phase;
      x += Math.sin(a) * target.ampX;
      y += Math.sin(a * 2) * target.ampY;
    }

    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y)),
    };
  }

  function resetBall() {
    state.ball.x = BALL.startX;
    state.ball.y = BALL.startY;
    state.ball.radius = BALL.startRadius;
    state.ball.shadowY = BALL.startY + 24;
    state.ball.active = false;
    state.ball.t = 0;
    state.ball.resolved = false;
    state.ball.outcome = null;
    state.ball.settleTimer = 0;
    state.trail.length = 0;
    state.power = 0;
    state.powerDir = 1;
    state.powerOscillating = false;

    state.player.pose = "idle";
    state.player.kickTimer = 0;
    state.player.windup = 0;
  }

  function startTutorial() {
    sfx.unlock();
    sfx.playWhistle();
    loop.paused = false;

    state.score = 0;
    state.roundScore = 0;
    state.displayScore = 0;
    state.scoreHistory = [];
    state.streak = 0;
    state.totalShots = 0;
    state.hits = 0;
    state.bullseyes = 0;
    state.particles.length = 0;
    state.shockwaves.length = 0;
    state.popups.length = 0;
    state.hitstopTimer = 0;
    state.lastCollision = null;
    state.curve = 0;
    state.aimX = GOAL.left + GOAL.width * 0.22;
    state.aimY = GOAL.top + GOAL.height * 0.38;

    startOverlay.hidden = true;
    if (levelCompleteOverlay) levelCompleteOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    roundBanner.hidden = true;

    loadTutorialLevel();
    state.phase = "aim";
    updateHUD();
  }

  function startChallengeArena() {
    sfx.unlock();
    sfx.playWhistle();
    loop.paused = false;
    state.challengeMode = true;

    state.score = 0;
    state.roundScore = 0;
    state.displayScore = 0;
    state.scoreHistory = [];
    state.streak = 0;
    state.totalShots = 0;
    state.hits = 0;
    state.bullseyes = 0;
    state.particles.length = 0;
    state.shockwaves.length = 0;
    state.popups.length = 0;
    state.hitstopTimer = 0;
    state.lastCollision = null;
    state.curve = 0;
    state.aimX = GOAL.centerX;
    state.aimY = GOAL.top + GOAL.height * 0.45;

    startOverlay.hidden = true;
    if (levelCompleteOverlay) levelCompleteOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    roundBanner.hidden = true;

    // Launch straight into fast multi-pattern Arena Round 3/6 style!
    loadRound(2);
    state.phase = "aim";
    updateHUD();
    showRoundBanner("CHALLENGE ARENA", "Fast Targets!");
    window.setTimeout(() => {
      if (state.phase === "aim") hideRoundBanner();
    }, 1150);
  }

  function restartAllGames() {
    sfx.unlock();
    sfx.playWhistle();
    loop.paused = false;
    clearAllKeys();

    state.tutorialMode = false;
    state.challengeMode = false;
    state.roundIndex = 0;
    state.score = 0;
    state.roundScore = 0;
    state.displayScore = 0;
    state.scoreHistory = [];
    state.bestScore = 0;
    saveBestScore(0);
    state.streak = 0;
    state.totalShots = 0;
    state.hits = 0;
    state.bullseyes = 0;
    state.particles.length = 0;
    state.shockwaves.length = 0;
    state.popups.length = 0;
    state.trail.length = 0;
    state.hitstopTimer = 0;
    state.lastCollision = null;
    state.lastLevelSummary = null;
    state.lastKick = null;
    state.curve = 0;
    state.aimX = GOAL.centerX;
    state.aimY = GOAL.top + GOAL.height * 0.44;
    state.blocker.active = false;
    state.obstacles = [];

    hideRoundBanner();
    if (levelCompleteOverlay) levelCompleteOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    startOverlay.hidden = false;

    loadRound(0);
    state.phase = "menu";
    updateHUD();
  }

  function startNewGame() {
    sfx.unlock();
    sfx.playWhistle();
    loop.paused = false;
    state.challengeMode = false;

    state.score = 0;
    state.roundScore = 0;
    state.displayScore = 0;
    state.scoreHistory = [];
    state.streak = 0;
    state.totalShots = 0;
    state.hits = 0;
    state.bullseyes = 0;
    state.particles.length = 0;
    state.shockwaves.length = 0;
    state.popups.length = 0;
    state.hitstopTimer = 0;
    state.lastCollision = null;
    state.aimX = GOAL.centerX;
    state.aimY = GOAL.top + GOAL.height * 0.45;

    startOverlay.hidden = true;
    if (levelCompleteOverlay) levelCompleteOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    roundBanner.hidden = true;

    loadRound(0);
    state.phase = "aim";
    updateHUD();
  }

  function showRoundBanner(sub, title) {
    bannerSub.textContent = sub;
    bannerTitle.textContent = title;
    roundBanner.hidden = false;
  }

  function hideRoundBanner() {
    roundBanner.hidden = true;
  }

  function advanceToNextLevel() {
    if (state.phase !== "roundTransition") return;
    hideRoundBanner();
    if (levelCompleteOverlay) levelCompleteOverlay.hidden = true;
    if (state.tutorialMode) {
      loadRound(0);
    } else {
      loadRound(state.roundIndex + 1);
    }
    state.phase = "aim";
    showRoundBanner(
      state.roundIndex === 1 ? "LEVEL 2" : `LEVEL ${state.roundIndex + 1}`,
      ROUNDS[state.roundIndex % ROUNDS.length].label.replace(/^Round \d+:\s*/i, "")
    );
    window.setTimeout(() => {
      if (state.phase === "aim") hideRoundBanner();
    }, 1050);
  }

  function showLevelCompleteScreen({ badge, title, nextPreview, nextBtnLabel, roundPts, ballBonus, timeBonus }) {
    state.lastLevelSummary = {
      completedLevel: state.tutorialMode ? "Tutorial" : `Level ${state.roundIndex + 1}`,
      nextLevel: state.tutorialMode ? "Level 1" : `Level ${state.roundIndex + 2}`,
      roundScore: roundPts,
      ballBonus,
      timeBonus,
      totalScore: state.score,
    };

    hideRoundBanner();
    if (levelCompleteOverlay) {
      lvlCompleteBadge.textContent = badge;
      lvlCompleteTitle.textContent = title;
      lvlNextPreview.textContent = nextPreview;
      lvlStatRound.textContent = String(roundPts);
      lvlStatBall.textContent = `+${ballBonus}`;
      lvlStatTime.textContent = `+${timeBonus}`;
      lvlStatTotal.textContent = String(state.score);
      btnNextLevel.textContent = nextBtnLabel;
      autoNextBar.style.transform = "scaleX(1)";
      autoNextHint.textContent = `Auto-advancing in ${Math.ceil(state.transitionDuration)}s…`;
      levelCompleteOverlay.hidden = false;
    } else {
      showRoundBanner(badge, title);
    }
  }

  function retryCurrentLevel() {
    sfx.unlock();
    sfx.playWhistle();
    loop.paused = false;

    state.particles.length = 0;
    state.shockwaves.length = 0;
    state.popups.length = 0;
    state.hitstopTimer = 0;
    state.lastCollision = null;
    state.curve = 0;

    startOverlay.hidden = true;
    if (levelCompleteOverlay) levelCompleteOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    roundBanner.hidden = true;

    if (state.tutorialMode) {
      loadTutorialLevel();
    } else {
      loadRound(state.roundIndex);
    }
    state.phase = "aim";
    updateHUD();
  }

  function endGame(reason = "shots") {
    state.phase = "gameover";
    if (levelCompleteOverlay) levelCompleteOverlay.hidden = true;
    sfx.playWhistle();

    const lvlName = state.tutorialMode ? "Tutorial" : `Level ${state.roundIndex + 1}`;
    const remaining = state.targets.filter((t) => t.alive).length;
    const isRecord = state.score > state.bestScore;
    if (isRecord) {
      state.bestScore = state.score;
      saveBestScore(state.bestScore);
    }

    if (reason === "victory") {
      endBadge.textContent = isRecord ? "NEW RECORD • WIN" : "VICTORY";
      endTitle.textContent = "Champion Finish!";
      if (endSubtitle) endSubtitle.textContent = `You cleared all targets across ${lvlName}!`;
    } else if (reason === "timeout") {
      endBadge.textContent = `TIME UP • ${lvlName.toUpperCase()}`;
      endTitle.textContent = `${lvlName} Failed`;
      if (endSubtitle) {
        endSubtitle.textContent = `Clock expired with ${remaining} target${remaining === 1 ? "" : "s"} left.`;
      }
    } else {
      endBadge.textContent = `OUT OF SHOTS • ${lvlName.toUpperCase()}`;
      endTitle.textContent = `${lvlName} Failed`;
      if (endSubtitle) {
        endSubtitle.textContent = `Out of shots with ${remaining} target${remaining === 1 ? "" : "s"} left.`;
      }
    }

    const accuracy = state.totalShots > 0 ? Math.round((state.hits / state.totalShots) * 100) : 0;
    statScore.textContent = String(state.score);
    statBest.textContent = String(state.bestScore);
    statAccuracy.textContent = `${accuracy}%`;
    statBullseyes.textContent = String(state.bullseyes);

    updateHUD();
    gameOverOverlay.hidden = false;
  }

  function calculateShotPoints(hit, curveOffset) {
    const target = hit.target;
    const multiplier = getStreakMultiplier();
    const bonusBoost = target.isBonus ? 1.5 : 1;
    const curlBoost = Math.abs(curveOffset) >= 35 ? 1.25 : 1;
    const points = Math.round(hit.basePoints * target.bonus * bonusBoost * curlBoost * multiplier);

    return {
      points,
      basePoints: hit.basePoints,
      roundMultiplier: Number(target.bonus.toFixed(2)),
      bonusBoost,
      curlBoost,
      streakMultiplier: multiplier,
    };
  }

  function addPoints(amount, meta = {}) {
    if (amount <= 0) return;
    state.score += amount;
    state.roundScore += amount;
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
      saveBestScore(state.bestScore);
    }

    state.scoreHistory.push({
      points: amount,
      reason: meta.reason || "target",
      zone: meta.zone || null,
      streakMultiplier: meta.streakMultiplier || getStreakMultiplier(),
      curlBonus: Boolean(meta.curlBonus),
      isBonusTarget: Boolean(meta.isBonusTarget),
      round: state.roundIndex + 1,
      roundScoreAfter: state.roundScore,
      totalAfter: state.score,
    });
    if (state.scoreHistory.length > 50) {
      state.scoreHistory.shift();
    }

    // Trigger tactile scoreboard bounce animation
    hudScore.classList.remove("score-pop");
    void hudScore.offsetWidth;
    hudScore.classList.add("score-pop");
  }

  function formatTimer(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  function updateTimerHUD() {
    if (!hudTimer || !timerCard) return;
    hudTimer.textContent = formatTimer(state.timeLeft);
    const ceilSec = Math.ceil(state.timeLeft);
    timerCard.classList.toggle("warn", ceilSec <= 10 && ceilSec > 5);
    timerCard.classList.toggle("danger", ceilSec <= 5 && ceilSec >= 0);
  }

  function updateHUD() {
    hudRound.textContent = state.tutorialMode ? "TUT" : String(state.roundIndex + 1);
    hudScore.textContent = String(Math.round(state.displayScore));
    if (hudCurrentScore) hudCurrentScore.textContent = String(state.roundScore);
    hudBest.textContent = String(state.bestScore);
    updateTimerHUD();

    const multiplier = getStreakMultiplier();
    hudStreak.textContent = `x${multiplier}`;
    streakCard.classList.toggle("hot", multiplier >= 2);

    const def = getActiveLevelDef();
    const maxBalls = def.shots;
    hudBalls.innerHTML = "";
    for (let i = 0; i < maxBalls; i++) {
      const pip = document.createElement("span");
      pip.className = "ball-pip" + (i >= state.shotsLeft ? " used" : "");
      hudBalls.appendChild(pip);
    }
  }

  function getStreakMultiplier() {
    return Math.min(4, 1 + Math.floor(state.streak / 2));
  }

  // ---------------------------------------------------------------------------
  // Effects: Particles, Floating Score Popups, Screen Shake
  // ---------------------------------------------------------------------------
  function triggerShake(strength, duration) {
    state.shakeStrength = Math.max(state.shakeStrength, strength);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function spawnPopup(x, y, text, color = "#ffffff", scale = 1) {
    state.popups.push({
      x,
      y,
      text,
      color,
      scale,
      life: 1.0,
      maxLife: 1.05,
      vy: -56,
    });
  }

  function spawnShockwave(x, y, maxRadius, color = "#38f0a4") {
    state.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      life: 0.36,
      maxLife: 0.36,
    });
  }

  function spawnParticles(x, y, count, palette, speed = 260) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.3 + Math.random() * 0.85) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 70,
        size: 3 + Math.random() * 5,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        gravity: 480,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Input Handling (Pointer + Touch + Keyboard)
  // ---------------------------------------------------------------------------
  function pointerToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WIDTH,
      y: ((clientY - rect.top) / rect.height) * HEIGHT,
    };
  }

  function clampAim(x, y) {
    state.aimX = Math.max(BALL.minAimX, Math.min(BALL.maxAimX, x));
    state.aimY = Math.max(BALL.minAimY, Math.min(BALL.maxAimY, y));
  }

  function clearAllKeys() {
    for (const code of Object.keys(state.keys)) {
      state.keys[code] = false;
    }
  }

  function beginCharge(source = "mouse") {
    if (state.phase !== "aim" || loop.paused) return;
    sfx.unlock();
    state.phase = "charge";
    state.chargeSource = source;
    state.power = 0.08;
    state.powerDir = 1;
    state.powerOscillating = true;
  }

  function cancelCharge() {
    if (state.phase !== "charge") return;
    state.phase = "aim";
    state.chargeSource = null;
    state.powerOscillating = false;
    state.power = 0;
    state.powerDir = 1;
    state.player.pose = "idle";
    state.player.windup = 0;
    spawnPopup(state.aimX, state.aimY - 24, "CANCELLED", "#dbe7f0", 0.85);
  }

  function releaseShot() {
    if (state.phase !== "charge" || loop.paused) return;
    state.powerOscillating = false;
    state.chargeSource = null;

    const p = Math.max(0.18, Math.min(1.0, state.power));
    state.shotsLeft = Math.max(0, state.shotsLeft - 1);
    state.totalShots += 1;
    updateHUD();

    // Sweet-spot physics: 0.55 - 0.85 hits dead-on the reticle
    let offsetX = 0;
    let offsetY = 0;
    if (p < 0.50) {
      // Weak shot dips below the reticle
      const weakness = (0.50 - p) / 0.35;
      offsetY = weakness * 48;
    } else if (p > 0.88) {
      // Overpowered shot lifts slightly with small spread
      const excess = (p - 0.88) / 0.12;
      offsetY = -excess * 26;
      offsetX = (Math.random() - 0.5) * 26 * excess;
    }

    state.ball.active = true;
    state.ball.t = 0;
    state.ball.power = p;
    state.ball.duration = 0.78 - p * 0.34;
    state.ball.targetX = state.aimX + offsetX;
    state.ball.targetY = state.aimY + offsetY;
    state.ball.arcHeight = 68 - p * 38;
    state.ball.curveOffset = state.curve * (105 + p * 50);
    state.ball.resolved = false;
    state.ball.outcome = null;
    state.ball.spin = ((state.ball.targetX - BALL.startX) / 360) * (10 + p * 8) + state.curve * 18;
    state.trail.length = 0;

    // Record directional kick telemetry
    const dx = state.ball.targetX - BALL.startX;
    const dy = BALL.startY - state.ball.targetY;
    const angleDeg = Math.round((Math.atan2(dx, Math.max(1, dy)) * 180) / Math.PI);
    const powerPct = Math.round(p * 100);
    const speedKmh = Math.round(52 + p * 74);
    state.lastKick = {
      angleDeg,
      powerPct,
      curve: Number(state.curve.toFixed(2)),
      speedKmh,
    };

    const kickTag = Math.abs(state.curve) > 0.25 ? " • CURL" : p >= 0.55 && p <= 0.85 ? " • SWEET!" : "";
    const kickColor = p >= 0.55 && p <= 0.85 ? "#38e89e" : p > 0.88 ? "#ff5b6e" : "#ffcf4d";
    spawnPopup(BALL.startX, BALL.startY - 76, `${speedKmh} km/h${kickTag}`, kickColor, 0.82);

    state.phase = "flight";
    state.player.pose = "kick";
    state.player.kickTimer = 0;
    state.player.windup = p;
    sfx.playKick(p);
  }

  function setCurve(val) {
    state.curve = Math.max(-1, Math.min(1, val));
  }

  // Suppress right-click menu on the pitch so right-click can cancel a shot
  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  // Mouse wheel adjusts kick curl / swerve left or right
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (loop.paused || (state.phase !== "aim" && state.phase !== "charge")) return;
      e.preventDefault();
      const step = e.deltaY > 0 ? 0.14 : -0.14;
      setCurve(state.curve + step);
    },
    { passive: false }
  );

  canvas.addEventListener("pointermove", (e) => {
    if (loop.paused) return;
    if (state.phase === "aim" || state.phase === "charge") {
      state.inputMode = e.pointerType === "touch" ? "touch" : "mouse";
      const pt = pointerToCanvas(e.clientX, e.clientY);
      clampAim(pt.x, pt.y);
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (loop.paused) return;
    // Right-click cancels an active charge without wasting a ball
    if (e.button === 2 && e.pointerType === "mouse") {
      cancelCharge();
      return;
    }
    if (e.button !== 0 && e.pointerType === "mouse") return;
    state.inputMode = e.pointerType === "touch" ? "touch" : "mouse";
    if (state.phase === "aim") {
      const pt = pointerToCanvas(e.clientX, e.clientY);
      clampAim(pt.x, pt.y);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      beginCharge(state.inputMode);
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    if (e.button === 2 && e.pointerType === "mouse") return;
    if (state.phase === "charge" && state.chargeSource !== "keyboard") {
      releaseShot();
    }
  });

  canvas.addEventListener("pointercancel", () => {
    if (state.phase === "charge" && state.chargeSource !== "keyboard") {
      cancelCharge();
    }
  });

  // Toggle sound helper (shared by button and M key)
  function handleMuteToggle() {
    sfx.unlock();
    const muted = sfx.toggleMute();
    muteIcon.textContent = muted ? "🔇" : "🔊";
    btnMute.setAttribute("aria-pressed", String(muted));
  }

  window.addEventListener("keydown", (e) => {
    if (e.code in state.keys) {
      state.keys[e.code] = true;
      if (e.code.startsWith("Arrow") || e.code.startsWith("Key")) {
        state.inputMode = "keyboard";
      }
      e.preventDefault();
    }

    if ((e.code === "Space" || e.code === "Enter") && !e.repeat) {
      e.preventDefault();
      if (state.phase === "menu" || state.phase === "gameover") {
        startNewGame();
      } else if (state.phase === "roundTransition") {
        advanceToNextLevel();
      } else if (state.phase === "aim" && !loop.paused) {
        state.inputMode = "keyboard";
        beginCharge("keyboard");
      }
    }

    if (e.code === "Escape" && !e.repeat) {
      if (state.phase === "charge") {
        cancelCharge();
      } else if (state.phase !== "menu" && state.phase !== "gameover") {
        togglePause();
      }
    }

    if (e.code === "KeyR" && !e.repeat && state.phase !== "menu") {
      if (loop.paused) resumeLoop();
      startNewGame();
    }

    if (e.code === "KeyP" && !e.repeat && state.phase !== "menu" && state.phase !== "gameover") {
      togglePause();
    }

    if (e.code === "KeyM" && !e.repeat) {
      handleMuteToggle();
    }

    if (e.code === "KeyC" && !e.repeat && (state.phase === "aim" || state.phase === "charge")) {
      setCurve(0);
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code in state.keys) {
      state.keys[e.code] = false;
    }
    if ((e.code === "Space" || e.code === "Enter") && state.phase === "charge" && state.chargeSource === "keyboard") {
      e.preventDefault();
      releaseShot();
    }
  });

  // Prevent stuck keys or stuck power charge when window loses focus
  window.addEventListener("blur", () => {
    clearAllKeys();
    if (state.phase === "charge") {
      cancelCharge();
    }
  });

  btnStart.addEventListener("click", startNewGame);
  if (btnTutorial) btnTutorial.addEventListener("click", startTutorial);
  if (btnChallenge) btnChallenge.addEventListener("click", startChallengeArena);
  if (btnNextLevel) btnNextLevel.addEventListener("click", advanceToNextLevel);
  if (btnRetryLevel) btnRetryLevel.addEventListener("click", retryCurrentLevel);
  if (btnRestartAll) btnRestartAll.addEventListener("click", restartAllGames);
  btnPlayAgain.addEventListener("click", startNewGame);
  btnRestart.addEventListener("click", startNewGame);
  btnMute.addEventListener("click", handleMuteToggle);

  // ---------------------------------------------------------------------------
  // Physics & Collision Resolution
  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // Collision Detection Module (Goalposts, Goal Mouth & Concentric Targets)
  // ---------------------------------------------------------------------------
  function checkGoalpostCollision(bx, by, radius) {
    const postThreshold = GOAL.postWidth * 0.72 + radius * 0.45;
    const barThreshold = GOAL.crossbarHeight * 0.72 + radius * 0.45;

    if (Math.abs(bx - GOAL.left) < postThreshold && by >= GOAL.top - 8 && by <= GOAL.bottom + 8) {
      return { hit: true, part: "leftPost" };
    }
    if (Math.abs(bx - GOAL.right) < postThreshold && by >= GOAL.top - 8 && by <= GOAL.bottom + 8) {
      return { hit: true, part: "rightPost" };
    }
    if (Math.abs(by - GOAL.top) < barThreshold && bx >= GOAL.left - 8 && bx <= GOAL.right + 8) {
      return { hit: true, part: "crossbar" };
    }
    return { hit: false, part: null };
  }

  function classifyHitZone(ratio) {
    if (ratio <= 0.28) {
      return { zone: "bullseye", basePoints: 250, callout: "BULLSEYE!", color: "#ffcf4d", isBullseye: true };
    }
    if (ratio <= 0.56) {
      return { zone: "inner", basePoints: 150, callout: "GREAT SHOT!", color: "#38f0a4", isBullseye: false };
    }
    if (ratio <= 0.82) {
      return { zone: "middle", basePoints: 100, callout: "SOLID HIT!", color: "#7df8c4", isBullseye: false };
    }
    return { zone: "outer", basePoints: 50, callout: "EDGE HIT!", color: "#e8f4fa", isBullseye: false };
  }

  function detectBallTargetCollisions(bx, by, ballRadius) {
    const hitAllowance = ballRadius * 0.65;
    let bestHit = null;

    for (const target of state.targets) {
      if (!target.alive) continue;
      const dx = bx - target.x;
      const dy = by - target.y;
      const dist = Math.hypot(dx, dy);
      const hitRadius = target.radius + hitAllowance;

      if (dist <= hitRadius && (!bestHit || dist < bestHit.distance)) {
        const nx = dist > 0.001 ? dx / dist : 0;
        const ny = dist > 0.001 ? dy / dist : 0;
        const ratio = Math.min(1, dist / Math.max(1, target.radius));
        const grade = classifyHitZone(ratio);

        bestHit = {
          target,
          distance: dist,
          ratio,
          contactX: target.x + nx * Math.min(dist, target.radius),
          contactY: target.y + ny * Math.min(dist, target.radius),
          ...grade,
        };
      }
    }

    return bestHit;
  }

  function resolveGoalPlaneCrossing() {
    const b = state.ball;
    b.resolved = true;

    const bx = b.targetX;
    const by = b.targetY;
    const r = BALL.goalRadius;

    // 1. Check crossbar & goalpost collisions first
    const postHit = checkGoalpostCollision(bx, by, r);
    if (postHit.hit) {
      b.outcome = "post";
      b.postVx = (bx - GOAL.centerX) * 0.5 + (Math.random() - 0.5) * 160;
      b.postVy = postHit.part === "crossbar" ? -180 : -110;
      state.streak = 0;
      state.lastCollision = {
        type: "post",
        part: postHit.part,
        contactX: Math.round(bx),
        contactY: Math.round(by),
        points: 0,
        timestamp: Date.now(),
      };
      sfx.playPost();
      triggerShake(10, 0.24);
      spawnShockwave(bx, by, 54, "#ffcf4d");
      spawnParticles(bx, by, 18, ["#ffffff", "#ffcf4d", "#d8e6ef"], 280);
      spawnPopup(bx, by - 22, postHit.part === "crossbar" ? "CROSSBAR!" : "POST!", "#ffcf4d", 1.15);
      updateHUD();
      return;
    }

    // 2. Check if ball stayed inside goal mouth boundaries
    if (!isInsideGoal(bx, by)) {
      b.outcome = "miss";
      state.streak = 0;
      state.lastCollision = {
        type: "miss",
        contactX: Math.round(bx),
        contactY: Math.round(by),
        points: 0,
        timestamp: Date.now(),
      };
      spawnPopup(
        Math.max(120, Math.min(WIDTH - 120, bx)),
        Math.max(120, Math.min(HEIGHT - 120, by - 16)),
        by < GOAL.top ? "OVER!" : "WIDE!",
        "#ff7685",
        1.05
      );
      updateHUD();
      return;
    }

    // 2.5 Check moving goalie blocker shield (active in Challenge Arena & Round 6+)
    if (state.blocker.active) {
      const bl = state.blocker;
      const halfW = bl.width / 2;
      const topY = bl.y - bl.height / 2;
      const botY = bl.y + bl.height / 2;
      if (
        bx >= bl.x - halfW - r * 0.4 &&
        bx <= bl.x + halfW + r * 0.4 &&
        by >= topY - r * 0.3 &&
        by <= botY + r * 0.3
      ) {
        b.outcome = "post";
        b.postVx = (bx >= bl.x ? 1 : -1) * (190 + Math.random() * 90);
        b.postVy = -140;
        bl.hitFlash = 0.32;
        state.streak = 0;
        state.lastCollision = {
          type: "blocker",
          contactX: Math.round(bx),
          contactY: Math.round(by),
          points: 0,
          timestamp: Date.now(),
        };
        sfx.playPost();
        triggerShake(9, 0.2);
        spawnShockwave(bx, by, 58, "#ff5b6e");
        spawnParticles(bx, by, 20, ["#ff5b6e", "#ffcf4d", "#ffffff"], 290);
        spawnPopup(bx, by - 26, "BLOCKED!", "#ff5b6e", 1.18);
        updateHUD();
        return;
      }
    }

    // 2.6 Check arena obstacles & hazards (Level 2 walls & moving bumpers)
    for (const obs of state.obstacles) {
      if (obs.type === "wall") {
        const hw = obs.width / 2;
        const hh = obs.height / 2;
        if (
          bx >= obs.x - hw - r * 0.4 &&
          bx <= obs.x + hw + r * 0.4 &&
          by >= obs.y - hh - r * 0.3 &&
          by <= obs.y + hh + r * 0.3
        ) {
          b.outcome = "post";
          b.postVx = (bx >= obs.x ? 1 : -1) * (170 + Math.random() * 80);
          b.postVy = -130;
          obs.hitFlash = 0.3;
          state.streak = 0;
          state.lastCollision = {
            type: "obstacle",
            obstacleType: "wall",
            contactX: Math.round(bx),
            contactY: Math.round(by),
            points: 0,
            timestamp: Date.now(),
          };
          sfx.playPost();
          triggerShake(7, 0.18);
          spawnShockwave(bx, by, 48, "#ffcf4d");
          spawnParticles(bx, by, 16, ["#ffcf4d", "#ffffff", "#d8e6ef"], 250);
          spawnPopup(bx, by - 24, "WALL BLOCK!", "#ffcf4d", 1.1);
          updateHUD();
          return;
        }
      } else if (obs.type === "hazard") {
        const dist = Math.hypot(bx - obs.x, by - obs.y);
        if (dist <= obs.radius + r * 0.55) {
          b.outcome = "post";
          b.postVx = (bx >= obs.x ? 1 : -1) * (200 + Math.random() * 90);
          b.postVy = -150;
          obs.hitFlash = 0.38;
          state.streak = 0;
          const deduction = Math.min(state.score, obs.penalty);
          state.score = Math.max(0, state.score - obs.penalty);
          state.roundScore = Math.max(0, state.roundScore - obs.penalty);
          state.lastCollision = {
            type: "hazard",
            obstacleType: "hazard",
            contactX: Math.round(bx),
            contactY: Math.round(by),
            points: -deduction,
            timestamp: Date.now(),
          };
          sfx.playPost();
          triggerShake(10, 0.24);
          spawnShockwave(bx, by, 60, "#ff5b6e");
          spawnParticles(bx, by, 22, ["#ff5b6e", "#ffcf4d", "#ff8c42"], 300);
          spawnPopup(bx, by - 26, `HAZARD -${obs.penalty}!`, "#ff5b6e", 1.2);
          updateHUD();
          return;
        }
      }
    }

    // 3. Ball crossed inside the goal mouth — ripple the net
    b.outcome = "goal";
    sfx.playNet();
    state.netRipple.x = bx;
    state.netRipple.y = by;
    state.netRipple.strength = 14 + b.power * 10;
    state.netRipple.time = 0;

    // 4. Check circle-circle collision against living targets
    const hit = detectBallTargetCollisions(bx, by, r);

    if (hit) {
      const hitTarget = hit.target;
      hitTarget.alive = false;
      hitTarget.shatterTimer = 0.01;
      state.hits += 1;
      state.streak += 1;
      if (hit.isBullseye) state.bullseyes += 1;

      const scoreInfo = calculateShotPoints(hit, b.curveOffset);
      const awarded = scoreInfo.points;
      const multiplier = scoreInfo.streakMultiplier;
      addPoints(awarded, {
        reason: "target",
        zone: hit.zone,
        streakMultiplier: multiplier,
        curlBonus: scoreInfo.curlBoost > 1,
        isBonusTarget: hitTarget.isBonus,
      });

      state.lastCollision = {
        type: "target",
        zone: hit.zone,
        targetId: hitTarget.id,
        targetPattern: hitTarget.pattern,
        isBonus: hitTarget.isBonus,
        distancePx: Number(hit.distance.toFixed(1)),
        ratio: Number(hit.ratio.toFixed(2)),
        contactX: Math.round(hit.contactX),
        contactY: Math.round(hit.contactY),
        points: awarded,
        timestamp: Date.now(),
      };

      const bigHit = hit.isBullseye || hitTarget.isBonus;
      if (bigHit) {
        state.hitstopTimer = 0.045;
      }

      sfx.playTargetHit(bigHit);
      triggerShake(bigHit ? 9 : 5, bigHit ? 0.22 : 0.14);
      spawnShockwave(hit.contactX, hit.contactY, hitTarget.radius * (bigHit ? 2.1 : 1.7), bigHit ? "#ffcf4d" : hit.color);
      spawnParticles(
        hitTarget.x,
        hitTarget.y,
        bigHit ? 38 : 22,
        bigHit ? ["#ffcf4d", "#fff1a8", "#38e89e", "#ffffff"] : ["#38e89e", "#ff5b6e", "#ffffff"],
        bigHit ? 340 : 260
      );
      const label = hitTarget.isBonus ? `BONUS ${hit.callout}` : hit.callout;
      spawnPopup(
        hitTarget.x,
        hitTarget.y - 26,
        `${label} +${awarded}`,
        hitTarget.isBonus ? "#ffcf4d" : hit.color,
        bigHit ? 1.25 : 1.05
      );
      const bonusTags = [];
      if (multiplier >= 2) bonusTags.push(`STREAK x${multiplier}`);
      if (scoreInfo.curlBoost > 1) bonusTags.push("CURL +25%");
      if (bonusTags.length > 0) {
        spawnPopup(hitTarget.x, hitTarget.y - 60, bonusTags.join(" • "), "#ffcf4d", 0.88);
      }
      updateObjectiveText();
    } else {
      // Ball hit the net without colliding with any target
      state.streak = 0;
      state.lastCollision = {
        type: "net",
        contactX: Math.round(bx),
        contactY: Math.round(by),
        points: 0,
        timestamp: Date.now(),
      };
      spawnShockwave(bx, by, 38, "rgba(255, 255, 255, 0.7)");
      spawnPopup(bx, by - 20, "NO TARGET", "#dbe7f0", 0.95);
    }

    updateHUD();
  }

  function finishShotSequence() {
    const aliveCount = state.targets.filter((t) => t.alive).length;

    if (aliveCount === 0) {
      const roundPtsBeforeBonus = state.roundScore;
      state.transitionDuration = 4.0;
      state.transitionTimer = state.transitionDuration;
      state.phase = "roundTransition";
      state.player.pose = "celebrate";

      if (state.tutorialMode) {
        const tutBonus = 150;
        addPoints(tutBonus, { reason: "tutorialClear" });
        const nextLabel = ROUNDS[0].label.replace(/^Round \d+:\s*/i, "");
        showLevelCompleteScreen({
          badge: "TUTORIAL COMPLETE",
          title: "Ready for Kickoff!",
          nextPreview: `Up Next: Level 1 — ${nextLabel}`,
          nextBtnLabel: "START LEVEL 1 →",
          roundPts: roundPtsBeforeBonus,
          ballBonus: tutBonus,
          timeBonus: 0,
        });
        sfx.playTargetHit(true);
        updateHUD();
        return;
      }

      // Bonus points for unused balls & remaining countdown seconds!
      const ballBonus = state.shotsLeft * 75;
      const timeBonus = Math.ceil(Math.max(0, state.timeLeft)) * 10;
      const bonus = ballBonus + timeBonus;
      if (bonus > 0) {
        addPoints(bonus, { reason: "clearBonus" });
      }
      const completedNum = state.roundIndex + 1;
      const nextNum = completedNum + 1;
      const nextDef = ROUNDS[(state.roundIndex + 1) % ROUNDS.length];
      const nextTitle = nextDef.label.replace(/^Round \d+:\s*/i, "");
      const isOvertime = state.roundIndex + 1 >= ROUNDS.length;

      showLevelCompleteScreen({
        badge: isOvertime ? "OVERTIME CLEAR" : `LEVEL ${completedNum} CLEAR`,
        title: `Level ${completedNum} Complete!`,
        nextPreview: isOvertime
          ? `Up Next: Overtime Level ${nextNum} — ${nextTitle}`
          : `Up Next: Level ${nextNum} — ${nextTitle}`,
        nextBtnLabel: `START LEVEL ${nextNum} →`,
        roundPts: roundPtsBeforeBonus,
        ballBonus,
        timeBonus,
      });
      sfx.playTargetHit(true);
      updateHUD();
      return;
    }

    if (state.shotsLeft <= 0) {
      endGame("shots");
      return;
    }

    if (state.timeLeft <= 0) {
      endGame("timeout");
      return;
    }

    resetBall();
    state.phase = "aim";
  }

  // ---------------------------------------------------------------------------
  // Update Loop
  // ---------------------------------------------------------------------------
  function update(dt) {
    // Brief impact freeze-frame (hitstop) for bullseyes & bonus collisions
    if (state.hitstopTimer > 0) {
      state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
      return;
    }

    state.elapsed += dt;

    // Smoothly roll displayed HUD score upward when points are awarded
    if (state.displayScore !== state.score) {
      const diff = state.score - state.displayScore;
      const step = diff * Math.min(1, dt * 11);
      state.displayScore = Math.abs(diff) < 1 ? state.score : state.displayScore + step;
      hudScore.textContent = String(Math.round(state.displayScore));
    }

    // Round countdown timer (ticks only during active play)
    if (state.phase === "aim" || state.phase === "charge" || state.phase === "flight") {
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      const ceilSec = Math.ceil(state.timeLeft);
      if (ceilSec < state.lastTickSecond) {
        state.lastTickSecond = ceilSec;
        if (ceilSec <= 5 && ceilSec > 0) {
          sfx.playTick();
        }
      }
      updateTimerHUD();

      if (state.timeLeft <= 0 && state.phase !== "flight") {
        endGame("timeout");
        return;
      }
    }

    // Keyboard reticle aiming (hold Shift for fine precision)
    if (state.phase === "aim" || state.phase === "charge") {
      const fineAim = state.keys.ShiftLeft || state.keys.ShiftRight;
      const aimSpeed = fineAim ? 190 : 440;
      let dx = 0;
      let dy = 0;
      if (state.keys.ArrowLeft || state.keys.KeyA) dx -= 1;
      if (state.keys.ArrowRight || state.keys.KeyD) dx += 1;
      if (state.keys.ArrowUp || state.keys.KeyW) dy -= 1;
      if (state.keys.ArrowDown || state.keys.KeyS) dy += 1;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        clampAim(state.aimX + (dx / len) * aimSpeed * dt, state.aimY + (dy / len) * aimSpeed * dt);
      }

      // Keyboard curve / swerve adjustment (Q = curl left, E = curl right)
      const curveSpeed = fineAim ? 0.85 : 1.75;
      if (state.keys.KeyQ) setCurve(state.curve - curveSpeed * dt);
      if (state.keys.KeyE) setCurve(state.curve + curveSpeed * dt);
    }

    // Power bar oscillation while holding click/Space
    if (state.phase === "charge" && state.powerOscillating) {
      const chargeSpeed = 1.18;
      state.power += state.powerDir * chargeSpeed * dt;
      if (state.power >= 1) {
        state.power = 1;
        state.powerDir = -1;
      } else if (state.power <= 0.1) {
        state.power = 0.1;
        state.powerDir = 1;
      }
    }

    // Moving targets update (horizontal, vertical, ellipse, figure-8)
    for (const target of state.targets) {
      if (target.alive && target.pattern !== "static") {
        target.prevX = target.x;
        target.prevY = target.y;
        const pos = computeTargetPosition(target, state.elapsed);
        target.x = pos.x;
        target.y = pos.y;
      }
      if (!target.alive && target.shatterTimer > 0) {
        target.shatterTimer += dt;
      }
    }

    // Update moving goalie blocker (Challenge Arena & Round 6+)
    if (state.blocker.active) {
      state.blocker.x = GOAL.centerX + Math.sin(state.elapsed * state.blocker.speed) * state.blocker.ampX;
      if (state.blocker.hitFlash > 0) {
        state.blocker.hitFlash = Math.max(0, state.blocker.hitFlash - dt);
      }
    }

    // Update arena obstacles & multi-pattern moving hazards
    for (const obs of state.obstacles) {
      if (obs.type === "hazard" && obs.pattern !== "static") {
        const minX = GOAL.left + obs.radius + 20;
        const maxX = GOAL.right - obs.radius - 20;
        const minY = GOAL.top + obs.radius + 16;
        const maxY = GOAL.bottom - obs.radius - 16;
        let x = obs.baseX;
        let y = obs.baseY;

        if (obs.pattern === "horizontal") {
          x += Math.sin(state.elapsed * obs.speedX + obs.phase) * obs.ampX;
        } else if (obs.pattern === "vertical") {
          y += Math.sin(state.elapsed * obs.speedY + obs.phase) * obs.ampY;
        } else if (obs.pattern === "diagonal") {
          const a = state.elapsed * obs.speedX + obs.phase;
          x += Math.sin(a) * obs.ampX;
          y += Math.sin(a) * obs.ampY;
        } else if (obs.pattern === "ellipse") {
          x += Math.sin(state.elapsed * obs.speedX + obs.phase) * obs.ampX;
          y += Math.cos(state.elapsed * obs.speedY + obs.phase) * obs.ampY;
        } else if (obs.pattern === "figure8") {
          const a = state.elapsed * obs.speedX + obs.phase;
          x += Math.sin(a) * obs.ampX;
          y += Math.sin(a * 2) * obs.ampY;
        }

        obs.x = Math.max(minX, Math.min(maxX, x));
        obs.y = Math.max(minY, Math.min(maxY, y));
      }
      if (obs.hitFlash > 0) {
        obs.hitFlash = Math.max(0, obs.hitFlash - dt);
      }
    }

    // Net ripple decay
    if (state.netRipple.strength > 0.05) {
      state.netRipple.time += dt;
      state.netRipple.strength *= Math.pow(0.08, dt);
    }

    // Screen shake decay
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeStrength = 0;
    }

    // Player (striker) movement & kick animation
    const pl = state.player;
    const aimNorm = Math.max(-1, Math.min(1, (state.aimX - GOAL.centerX) / (GOAL.width * 0.5)));
    pl.targetX = PLAYER.baseX + aimNorm * 16;
    const fieldEdges = getTouchlineXAtY(pl.y);
    pl.targetX = Math.max(fieldEdges.left + 44, Math.min(fieldEdges.right - 44, pl.targetX));
    pl.x += (pl.targetX - pl.x) * Math.min(1, dt * 8);
    pl.lean += (aimNorm * 0.11 - pl.lean) * Math.min(1, dt * 9);

    if (state.phase === "charge") {
      pl.pose = "windup";
      pl.windup = state.power;
    } else if (state.phase === "flight") {
      pl.pose = "kick";
      pl.kickTimer = Math.min(pl.kickDuration, pl.kickTimer + dt);
    } else if (state.phase === "roundTransition") {
      pl.pose = "celebrate";
    } else {
      pl.pose = "idle";
      pl.windup += (0 - pl.windup) * Math.min(1, dt * 10);
    }

    // Ball flight simulation (perspective projection)
    if (state.phase === "flight" && state.ball.active) {
      const b = state.ball;
      b.t += dt / b.duration;

      if (b.t < 1) {
        const z0 = 1.0;
        const z1 = 2.6;
        const z = z0 + (z1 - z0) * b.t;
        const s = (1 / z0 - 1 / z) / (1 / z0 - 1 / z1);

        const groundX = BALL.startX + (b.targetX - BALL.startX) * s;
        const groundY = BALL.startY + (GOAL.bottom - BALL.startY) * s;
        const targetLift = (GOAL.bottom - b.targetY) * s;
        const arc = 4 * b.t * (1 - b.t) * b.arcHeight;
        const lateralCurve = 4 * b.t * (1 - b.t) * b.curveOffset;

        b.x = groundX + lateralCurve;
        b.y = groundY - targetLift - arc;
        b.shadowY = groundY + 4;
        b.radius = BALL.startRadius + (BALL.goalRadius - BALL.startRadius) * s;

        state.trail.push({ x: b.x, y: b.y, r: b.radius, alpha: 0.65 });
        if (state.trail.length > 14) state.trail.shift();
      } else {
        if (!b.resolved) {
          b.x = b.targetX;
          b.y = b.targetY;
          b.radius = BALL.goalRadius;
          resolveGoalPlaneCrossing();
        }

        b.settleTimer += dt;

        if (b.outcome === "post") {
          b.x += b.postVx * dt;
          b.y += b.postVy * dt;
          b.postVy += 680 * dt;
          b.radius = Math.min(22, b.radius + 12 * dt);
        } else if (b.outcome === "goal") {
          // Ball eases into the net and settles down onto goal turf
          const settleT = Math.min(1, b.settleTimer / 0.35);
          b.y += (GOAL.bottom - 10 - b.y) * Math.min(1, dt * 8);
          b.radius = BALL.goalRadius * (1 - 0.14 * settleT);
        } else {
          // Wide shot continues shrinking beyond the goal
          b.y += 120 * dt;
          b.radius = Math.max(6, b.radius - 10 * dt);
        }

        if (b.settleTimer >= 0.72) {
          b.active = false;
          finishShotSequence();
        }
      }
    }

    // Level complete auto-transition timer & progress bar
    if (state.phase === "roundTransition") {
      state.transitionTimer = Math.max(0, state.transitionTimer - dt);
      if (autoNextBar && autoNextHint) {
        const ratio = state.transitionTimer / Math.max(0.01, state.transitionDuration);
        autoNextBar.style.transform = `scaleX(${ratio.toFixed(3)})`;
        autoNextHint.textContent = `Auto-advancing in ${Math.max(1, Math.ceil(state.transitionTimer))}s…`;
      }
      if (state.transitionTimer <= 0) {
        advanceToNextLevel();
      }
    }

    // Trail decay
    for (let i = state.trail.length - 1; i >= 0; i--) {
      state.trail[i].alpha -= dt * 2.2;
      if (state.trail[i].alpha <= 0) state.trail.splice(i, 1);
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
    }

    // Expanding collision shockwaves
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        state.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = 8 + (sw.maxRadius - 8) * (1 - Math.pow(1 - progress, 2));
    }

    // Score popups
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        state.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= Math.pow(0.25, dt);
    }
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function drawSkyAndStadium() {
    // Night sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 290);
    sky.addColorStop(0, "#050f19");
    sky.addColorStop(0.55, "#0d2233");
    sky.addColorStop(1, "#183649");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, 310);

    // Subtle stadium floodlight cones
    const drawBeam = (ox, oy, tx, ty, spread) => {
      const grad = ctx.createLinearGradient(ox, oy, tx, ty);
      grad.addColorStop(0, "rgba(255, 250, 224, 0.20)");
      grad.addColorStop(1, "rgba(255, 250, 224, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(tx - spread, ty);
      ctx.lineTo(tx + spread, ty);
      ctx.closePath();
      ctx.fill();
    };
    drawBeam(110, 0, 460, 460, 280);
    drawBeam(1170, 0, 820, 460, 280);

    // Distant tiered stadium stands silhouette
    ctx.fillStyle = "#0b1a26";
    ctx.beginPath();
    ctx.moveTo(0, 250);
    ctx.lineTo(0, 105);
    ctx.quadraticCurveTo(WIDTH / 2, 52, WIDTH, 105);
    ctx.lineTo(WIDTH, 250);
    ctx.closePath();
    ctx.fill();

    // Stand deck horizontal lines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 2;
    for (let y = 128; y <= 215; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    // Crowd bokeh lights / camera flashes
    for (const light of state.crowdLights) {
      const twinkle = 0.72 + 0.28 * Math.sin(state.elapsed * light.twinkleSpeed + light.twinkleOffset);
      ctx.globalAlpha = light.alpha * twinkle;
      ctx.fillStyle = light.hue;
      ctx.beginPath();
      ctx.arc(light.x, light.y, light.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // LED perimeter advertising boards behind goal (crimson-gold in Challenge Arena!)
    const boardY = 236;
    const boardH = 26;
    const boardGrad = ctx.createLinearGradient(0, boardY, WIDTH, boardY);
    if (state.challengeMode) {
      boardGrad.addColorStop(0, "#3b0c16");
      boardGrad.addColorStop(0.5, "#6b1526");
      boardGrad.addColorStop(1, "#3b0c16");
    } else {
      boardGrad.addColorStop(0, "#0b2e26");
      boardGrad.addColorStop(0.5, "#114d3d");
      boardGrad.addColorStop(1, "#0b2e26");
    }
    ctx.fillStyle = boardGrad;
    ctx.fillRect(0, boardY, WIDTH, boardH);

    // Board stripe accents
    ctx.fillStyle = state.challengeMode ? "rgba(255, 91, 110, 0.28)" : "rgba(56, 232, 158, 0.22)";
    for (let x = 20; x < WIDTH; x += 160) {
      ctx.fillRect(x, boardY + 4, 84, boardH - 8);
    }
    ctx.fillStyle = state.challengeMode ? "rgba(255, 224, 178, 0.85)" : "rgba(255, 255, 255, 0.65)";
    ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const boardText = state.challengeMode ? "CHALLENGE ARENA" : "TARGET SOCCER";
    for (let x = 140; x < WIDTH; x += 320) {
      ctx.fillText(boardText, x, boardY + boardH / 2 + 1);
    }
  }

  function drawCornerFlag(x, y, side) {
    // Flag pole shadow
    ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * 18, y + 6);
    ctx.stroke();

    // Pole
    const topY = y - 42;
    ctx.strokeStyle = "#f2f6f8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, topY);
    ctx.stroke();

    // Pole base ring
    ctx.fillStyle = "#162630";
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 5, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated pennant flag fluttering in stadium breeze
    const wave = Math.sin(state.elapsed * 5.2 + side) * 4;
    ctx.fillStyle = "#ff5b6e";
    ctx.beginPath();
    ctx.moveTo(x, topY + 2);
    ctx.quadraticCurveTo(x + side * 12, topY + wave * 0.5, x + side * 22, topY + 8 + wave);
    ctx.quadraticCurveTo(x + side * 11, topY + 14 + wave * 0.4, x, topY + 15);
    ctx.closePath();
    ctx.fill();

    // Bright tip highlight
    ctx.fillStyle = "#ffcf4d";
    ctx.beginPath();
    ctx.arc(x, topY, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function strokeChalk(drawPath, width = 4, alpha = 0.84) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Subtle chalk bloom on turf
    ctx.strokeStyle = `rgba(210, 255, 225, ${alpha * 0.22})`;
    ctx.lineWidth = width + 4;
    ctx.beginPath();
    drawPath();
    ctx.stroke();
    // Crisp painted line core
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    drawPath();
    ctx.stroke();
    ctx.restore();
  }

  function drawPitch() {
    const pitchTop = FIELD.horizonY;
    const glY = FIELD.goalLineY;
    const ga = FIELD.goalArea;
    const pa = FIELD.penaltyArea;

    // 1. Outer turf surround / stadium run-off apron
    const surroundGrad = ctx.createLinearGradient(0, pitchTop, 0, HEIGHT);
    surroundGrad.addColorStop(0, "#124227");
    surroundGrad.addColorStop(0.35, "#15502e");
    surroundGrad.addColorStop(1, "#0f3d23");
    ctx.fillStyle = surroundGrad;
    ctx.fillRect(0, pitchTop, WIDTH, HEIGHT - pitchTop);

    // Subtle track border trim behind the goal line
    ctx.fillStyle = "rgba(10, 28, 36, 0.26)";
    ctx.fillRect(0, pitchTop, WIDTH, 14);

    // 2. Playable field surface clipped inside the outer boundaries + goal apron
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(FIELD.topLeftX, glY);
    ctx.lineTo(FIELD.topRightX, glY);
    ctx.lineTo(FIELD.bottomRightX, FIELD.bottomY);
    ctx.lineTo(FIELD.bottomLeftX, FIELD.bottomY);
    ctx.closePath();

    const grassGrad = ctx.createLinearGradient(0, glY, 0, HEIGHT);
    grassGrad.addColorStop(0, "#1f7540");
    grassGrad.addColorStop(0.42, "#25874a");
    grassGrad.addColorStop(1, "#196636");
    ctx.fillStyle = grassGrad;
    ctx.fill();

    // Clip mowing stripes inside playable pitch boundaries
    ctx.clip();

    // Horizontal mowing stripes with perspective growth
    const bands = [glY, 468, 504, 548, 602, 666, HEIGHT];
    ctx.fillStyle = "rgba(255, 255, 255, 0.055)";
    for (let i = 0; i < bands.length - 1; i += 2) {
      ctx.fillRect(0, bands[i], WIDTH, bands[i + 1] - bands[i]);
    }

    // Subtle vertical mowing sheen across the penalty box
    ctx.fillStyle = "rgba(255, 255, 255, 0.025)";
    for (let i = 0; i < 10; i += 2) {
      const f0 = i / 10;
      const f1 = (i + 1) / 10;
      ctx.beginPath();
      ctx.moveTo(FIELD.topLeftX + (FIELD.topRightX - FIELD.topLeftX) * f0, glY);
      ctx.lineTo(FIELD.topLeftX + (FIELD.topRightX - FIELD.topLeftX) * f1, glY);
      ctx.lineTo(FIELD.bottomLeftX + (FIELD.bottomRightX - FIELD.bottomLeftX) * f1, HEIGHT);
      ctx.lineTo(FIELD.bottomLeftX + (FIELD.bottomRightX - FIELD.bottomLeftX) * f0, HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle highlighted turf inside the 6-yard goal area
    ctx.fillStyle = "rgba(180, 255, 210, 0.06)";
    ctx.beginPath();
    ctx.moveTo(ga.topLeftX, glY);
    ctx.lineTo(ga.topRightX, glY);
    ctx.lineTo(ga.bottomRightX, ga.bottomY);
    ctx.lineTo(ga.bottomLeftX, ga.bottomY);
    ctx.closePath();
    ctx.fill();

    // Subtle goal-mouth target zone glow right inside the posts
    const mouthGlow = ctx.createLinearGradient(0, glY, 0, glY + 34);
    mouthGlow.addColorStop(0, "rgba(56, 240, 164, 0.14)");
    mouthGlow.addColorStop(1, "rgba(56, 240, 164, 0)");
    ctx.fillStyle = mouthGlow;
    ctx.fillRect(GOAL.left, glY, GOAL.width, 34);

    ctx.restore();

    // Lighter grass strip behind the goal line (between boards and goal line)
    const backApronGrad = ctx.createLinearGradient(0, pitchTop, 0, glY);
    backApronGrad.addColorStop(0, "#175632");
    backApronGrad.addColorStop(1, "#1e6e3e");
    ctx.fillStyle = backApronGrad;
    ctx.fillRect(0, pitchTop, WIDTH, glY - pitchTop);

    // Subtle mowing stripes behind goal line
    const backBands = [262, 286, 314, 348, 390, glY];
    ctx.fillStyle = "rgba(255, 255, 255, 0.032)";
    for (let i = 0; i < backBands.length - 1; i += 2) {
      ctx.fillRect(0, backBands[i], WIDTH, backBands[i + 1] - backBands[i]);
    }

    // Center stadium floodlight pool across pitch and goal area
    const lightPool = ctx.createRadialGradient(WIDTH / 2, 468, 90, WIDTH / 2, 468, 640);
    lightPool.addColorStop(0, "rgba(195, 255, 218, 0.12)");
    lightPool.addColorStop(1, "rgba(0, 0, 0, 0.24)");
    ctx.fillStyle = lightPool;
    ctx.fillRect(0, pitchTop, WIDTH, HEIGHT - pitchTop);

    // 3. Painted Pitch Boundaries & Goal Area Markings
    // Outer touchlines (left & right sidelines)
    strokeChalk(() => {
      ctx.moveTo(FIELD.topLeftX, glY);
      ctx.lineTo(FIELD.bottomLeftX, FIELD.bottomY);
      ctx.moveTo(FIELD.topRightX, glY);
      ctx.lineTo(FIELD.bottomRightX, FIELD.bottomY);
    }, 4.5, 0.88);

    // Goal line (full touchline-to-touchline span)
    strokeChalk(() => {
      ctx.moveTo(FIELD.topLeftX, glY);
      ctx.lineTo(FIELD.topRightX, glY);
    }, 4.5, 0.9);

    // 18-yard penalty area boundary
    strokeChalk(() => {
      ctx.moveTo(pa.topLeftX, glY);
      ctx.lineTo(pa.bottomLeftX, pa.bottomY);
      ctx.lineTo(pa.bottomRightX, pa.bottomY);
      ctx.lineTo(pa.topRightX, glY);
    }, 3.6, 0.82);

    // 6-yard goal area boundary
    strokeChalk(() => {
      ctx.moveTo(ga.topLeftX, glY);
      ctx.lineTo(ga.bottomLeftX, ga.bottomY);
      ctx.lineTo(ga.bottomRightX, ga.bottomY);
      ctx.lineTo(ga.topRightX, glY);
    }, 3.6, 0.85);

    // Penalty arc ("D") curving cleanly behind the penalty area edge
    strokeChalk(() => {
      ctx.ellipse(BALL.startX, pa.bottomY, 108, 22, 0, 0, Math.PI, false);
    }, 3.2, 0.72);

    // Left & right corner arcs
    strokeChalk(() => {
      ctx.ellipse(FIELD.topLeftX, glY, FIELD.cornerArcRx, FIELD.cornerArcRy, 0, 0, Math.PI * 0.5);
    }, 3, 0.78);
    strokeChalk(() => {
      ctx.ellipse(FIELD.topRightX, glY, FIELD.cornerArcRx, FIELD.cornerArcRy, 0, Math.PI * 0.5, Math.PI);
    }, 3, 0.78);

    // Penalty spot (outer chalk halo + solid white center)
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.ellipse(BALL.startX, FIELD.penaltySpotY, 22, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.beginPath();
    ctx.ellipse(BALL.startX, FIELD.penaltySpotY, 16, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle ground crease highlight directly between the goalposts
    ctx.strokeStyle = "rgba(56, 240, 164, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(GOAL.left + 6, glY);
    ctx.lineTo(GOAL.right - 6, glY);
    ctx.stroke();

    // 4. Corner flags at touchline / goal-line intersections
    drawCornerFlag(FIELD.topLeftX, glY, 1);
    drawCornerFlag(FIELD.topRightX, glY, -1);
  }

  function drawGoalBackAndNet() {
    const bl = GOAL.left + GOAL.backInsetX;
    const br = GOAL.right - GOAL.backInsetX;
    const bt = GOAL.top + GOAL.backInsetY;
    const bb = GOAL.bottom - 18;

    // Soft shadow inside goal mouth
    const shade = ctx.createLinearGradient(0, GOAL.top, 0, GOAL.bottom);
    shade.addColorStop(0, "rgba(0, 0, 0, 0.42)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0.14)");
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(GOAL.left, GOAL.top);
    ctx.lineTo(GOAL.right, GOAL.top);
    ctx.lineTo(GOAL.right, GOAL.bottom);
    ctx.lineTo(GOAL.left, GOAL.bottom);
    ctx.closePath();
    ctx.fill();

    // Inner back frame stanchions
    ctx.strokeStyle = "rgba(215, 230, 238, 0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(GOAL.left, GOAL.top);
    ctx.lineTo(bl, bt);
    ctx.lineTo(br, bt);
    ctx.lineTo(GOAL.right, GOAL.top);
    ctx.moveTo(bl, bt);
    ctx.lineTo(bl, bb);
    ctx.lineTo(GOAL.left, GOAL.bottom);
    ctx.moveTo(br, bt);
    ctx.lineTo(br, bb);
    ctx.lineTo(GOAL.right, GOAL.bottom);
    ctx.moveTo(bl, bb);
    ctx.lineTo(br, bb);
    ctx.stroke();

    // Animated back net mesh aligned to the back frame (bl..br, bt..bb)
    const cols = 22;
    const rows = 8;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.30)";
    ctx.lineWidth = 1.25;

    const ripplePoint = (x, y) => {
      if (state.netRipple.strength < 0.2) return { x, y };
      const dist = Math.hypot(x - state.netRipple.x, y - state.netRipple.y);
      const falloff = Math.exp(-dist / 130);
      const wave = Math.sin(dist * 0.08 - state.netRipple.time * 18);
      const disp = wave * falloff * state.netRipple.strength;
      return { x: x + disp * 0.35, y: y + disp };
    };

    // Vertical back-net mesh lines
    for (let i = 0; i <= cols; i++) {
      const f = i / cols;
      const bx = bl + (br - bl) * f;
      ctx.beginPath();
      for (let j = 0; j <= rows; j++) {
        const g = j / rows;
        const py = bt + (bb - bt) * g;
        const warped = ripplePoint(bx, py);
        if (j === 0) ctx.moveTo(warped.x, warped.y);
        else ctx.lineTo(warped.x, warped.y);
      }
      ctx.stroke();
    }

    // Horizontal back-net mesh lines
    for (let j = 0; j <= rows; j++) {
      const g = j / rows;
      const py = bt + (bb - bt) * g;
      ctx.beginPath();
      for (let i = 0; i <= cols; i++) {
        const f = i / cols;
        const bx = bl + (br - bl) * f;
        const warped = ripplePoint(bx, py);
        if (i === 0) ctx.moveTo(warped.x, warped.y);
        else ctx.lineTo(warped.x, warped.y);
      }
      ctx.stroke();
    }

    // Top roof net lines connecting crossbar to back frame
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    for (let i = 0; i <= cols; i++) {
      const f = i / cols;
      const fx = GOAL.left + (GOAL.right - GOAL.left) * f;
      const bx = bl + (br - bl) * f;
      ctx.beginPath();
      ctx.moveTo(fx, GOAL.top);
      ctx.lineTo(bx, bt);
      ctx.stroke();
    }
    for (let j = 1; j <= 3; j++) {
      const f = j / 4;
      ctx.beginPath();
      ctx.moveTo(GOAL.left + (bl - GOAL.left) * f, GOAL.top + (bt - GOAL.top) * f);
      ctx.lineTo(GOAL.right + (br - GOAL.right) * f, GOAL.top + (bt - GOAL.top) * f);
      ctx.stroke();
    }

    // Side net grids
    for (let i = 1; i <= 5; i++) {
      const f = i / 6;
      // Left side net
      ctx.beginPath();
      ctx.moveTo(GOAL.left + (bl - GOAL.left) * f, GOAL.top + (bt - GOAL.top) * f);
      ctx.lineTo(GOAL.left + (bl - GOAL.left) * f, GOAL.bottom + (bb - GOAL.bottom) * f);
      ctx.stroke();
      // Right side net
      ctx.beginPath();
      ctx.moveTo(GOAL.right + (br - GOAL.right) * f, GOAL.top + (bt - GOAL.top) * f);
      ctx.lineTo(GOAL.right + (br - GOAL.right) * f, GOAL.bottom + (bb - GOAL.bottom) * f);
      ctx.stroke();
    }
    for (let j = 1; j <= rows - 1; j++) {
      const g = j / rows;
      // Left side horizontal
      ctx.beginPath();
      ctx.moveTo(GOAL.left, GOAL.top + (GOAL.bottom - GOAL.top) * g);
      ctx.lineTo(bl, bt + (bb - bt) * g);
      ctx.stroke();
      // Right side horizontal
      ctx.beginPath();
      ctx.moveTo(GOAL.right, GOAL.top + (GOAL.bottom - GOAL.top) * g);
      ctx.lineTo(br, bt + (bb - bt) * g);
      ctx.stroke();
    }
  }

  function drawTargetTrack(target) {
    if (target.pattern === "static") return;

    const minX = GOAL.left + target.radius + 14;
    const maxX = GOAL.right - target.radius - 14;
    const minY = GOAL.top + target.radius + 12;
    const maxY = GOAL.bottom - target.radius - 12;
    const clampPt = (px, py) => ({
      x: Math.max(minX, Math.min(maxX, px)),
      y: Math.max(minY, Math.min(maxY, py)),
    });

    ctx.save();
    ctx.strokeStyle = target.isBonus
      ? "rgba(255, 207, 77, 0.28)"
      : "rgba(255, 255, 255, 0.19)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();

    const drawEndDots = (a, b) => {
      ctx.setLineDash([]);
      ctx.fillStyle = target.isBonus ? "rgba(255, 207, 77, 0.58)" : "rgba(255, 255, 255, 0.36)";
      ctx.beginPath();
      ctx.arc(a.x, a.y, 3, 0, Math.PI * 2);
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
    };

    if (target.pattern === "horizontal") {
      const a = clampPt(target.baseX - target.ampX, target.baseY);
      const b = clampPt(target.baseX + target.ampX, target.baseY);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      drawEndDots(a, b);
    } else if (target.pattern === "vertical") {
      const a = clampPt(target.baseX, target.baseY - target.ampY);
      const b = clampPt(target.baseX, target.baseY + target.ampY);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      drawEndDots(a, b);
    } else if (target.pattern === "diagonal") {
      const a = clampPt(target.baseX - target.ampX, target.baseY - target.ampY);
      const b = clampPt(target.baseX + target.ampX, target.baseY + target.ampY);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      drawEndDots(a, b);
    } else if (target.pattern === "pendulum") {
      const pivotY = GOAL.top + 8;
      const armLen = Math.max(48, target.baseY - pivotY);
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const theta = -target.maxAngle + (i / steps) * target.maxAngle * 2;
        const pt = clampPt(target.baseX + Math.sin(theta) * armLen, pivotY + Math.cos(theta) * armLen);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      // Crossbar pivot anchor pin
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      ctx.beginPath();
      ctx.arc(target.baseX, pivotY, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (target.pattern === "patrol") {
      const lx = Math.max(minX, target.baseX - target.ampX);
      const rx = Math.min(maxX, target.baseX + target.ampX);
      const ty = Math.max(minY, target.baseY - target.ampY);
      const by = Math.min(maxY, target.baseY + target.ampY);
      ctx.rect(lx, ty, rx - lx, by - ty);
      ctx.stroke();
    } else if (target.pattern === "zigzag") {
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const pt = clampPt(
          target.baseX + triangleWave(a) * target.ampX,
          target.baseY + triangleWave(a * 3) * target.ampY
        );
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    } else if (target.pattern === "ellipse" || target.pattern === "figure8") {
      const steps = 44;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const pt = clampPt(
          target.baseX + Math.sin(a) * target.ampX,
          target.baseY + (target.pattern === "figure8" ? Math.sin(a * 2) : Math.cos(a)) * target.ampY
        );
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawTargets() {
    // Draw subtle patrol rails behind active moving targets first
    for (const target of state.targets) {
      if (target.alive) drawTargetTrack(target);
    }

    // Highlight target whose collision hitbox currently aligns with the reticle
    const aimPreviewHit =
      state.phase === "aim" || state.phase === "charge"
        ? detectBallTargetCollisions(state.aimX, state.aimY, BALL.goalRadius)
        : null;

    for (const target of state.targets) {
      if (!target.alive) {
        // Brief flash fade on shatter
        if (target.shatterTimer > 0 && target.shatterTimer < 0.24) {
          const alpha = 1 - target.shatterTimer / 0.24;
          const expand = 1 + target.shatterTimer * 2.4;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = target.isBonus ? "#ffcf4d" : "#38e89e";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(target.x, target.y, target.radius * expand, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        continue;
      }

      const pulse = 1 + Math.sin(state.elapsed * (target.isBonus ? 6.5 : 4) + target.id) * 0.035;
      const r = target.radius * pulse;

      // Subtle motion echo ring for moving targets
      if (target.pattern !== "static") {
        const vx = target.x - target.prevX;
        const vy = target.y - target.prevY;
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = target.isBonus ? "#ffcf4d" : "#ff5b6e";
        ctx.beginPath();
        ctx.arc(target.x - vx * 2.8, target.y - vy * 2.8, r * 0.86, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Hanging strap (real pivoting rope for pendulum targets!)
      if (target.pattern === "pendulum") {
        ctx.strokeStyle = target.isBonus ? "rgba(255, 207, 77, 0.55)" : "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(target.baseX, GOAL.top + 8);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
      } else if (target.pattern === "static" || target.pattern === "horizontal") {
        ctx.strokeStyle = target.isBonus ? "rgba(255, 207, 77, 0.32)" : "rgba(255, 255, 255, 0.24)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(target.x, GOAL.top + 4);
        ctx.lineTo(target.x, target.y - r);
        ctx.stroke();
      }

      // Target glow
      const glow = ctx.createRadialGradient(target.x, target.y, r * 0.2, target.x, target.y, r * 1.55);
      if (target.isBonus) {
        glow.addColorStop(0, "rgba(255, 207, 77, 0.5)");
        glow.addColorStop(1, "rgba(255, 207, 77, 0)");
      } else {
        glow.addColorStop(0, "rgba(255, 91, 110, 0.35)");
        glow.addColorStop(1, "rgba(255, 91, 110, 0)");
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(target.x, target.y, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Concentric bullseye rings (golden palette for bonus targets)
      const rings = target.isBonus
        ? [
            { scale: 1.0, color: "#ffcf4d" },
            { scale: 0.72, color: "#14222c" },
            { scale: 0.46, color: "#ffcf4d" },
            { scale: 0.22, color: "#ffffff" },
          ]
        : [
            { scale: 1.0, color: "#e6394d" },
            { scale: 0.72, color: "#ffffff" },
            { scale: 0.44, color: "#e6394d" },
            { scale: 0.20, color: "#ffcf4d" },
          ];
      for (const ring of rings) {
        ctx.fillStyle = ring.color;
        ctx.beginPath();
        ctx.arc(target.x, target.y, r * ring.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp outer rim
      ctx.strokeStyle = target.isBonus ? "rgba(255, 241, 168, 0.85)" : "rgba(10, 20, 28, 0.55)";
      ctx.lineWidth = target.isBonus ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(target.x, target.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle collision lock-on ring when aim reticle overlaps this target's hitbox
      if (aimPreviewHit && aimPreviewHit.target.id === target.id) {
        ctx.save();
        ctx.strokeStyle = aimPreviewHit.isBullseye ? "#ffcf4d" : "#38f0a4";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(target.x, target.y, r + 7, state.elapsed * 2.5, state.elapsed * 2.5 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Friendly "AIM HERE" coaching ring on the first living target in Tutorial mode
      if (state.tutorialMode && state.phase === "aim") {
        const firstAlive = state.targets.find((t) => t.alive);
        if (firstAlive && firstAlive.id === target.id) {
          const cuePulse = 1 + Math.sin(state.elapsed * 5) * 0.14;
          ctx.save();
          ctx.strokeStyle = "rgba(105, 220, 255, 0.85)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(target.x, target.y, r + 10 * cuePulse, 0, Math.PI * 2);
          ctx.stroke();

          ctx.font = "900 10px 'Segoe UI', system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillStyle = "#69dcff";
          ctx.strokeStyle = "rgba(8, 16, 24, 0.85)";
          ctx.lineWidth = 3;
          ctx.strokeText("AIM HERE", target.x, target.y - r - 12);
          ctx.fillText("AIM HERE", target.x, target.y - r - 12);
          ctx.restore();
        }
      }

      // Small "x1.5" bonus tag above golden targets
      if (target.isBonus) {
        ctx.save();
        ctx.font = "900 10px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = "#ffcf4d";
        ctx.strokeStyle = "rgba(8, 16, 24, 0.85)";
        ctx.lineWidth = 3;
        ctx.strokeText("★ BONUS", target.x, target.y - r - 4);
        ctx.fillText("★ BONUS", target.x, target.y - r - 4);
        ctx.restore();
      }
    }
  }

  function drawObstaclesAndHazards() {
    if (!state.obstacles.length) return;

    for (const obs of state.obstacles) {
      const flash = obs.hitFlash > 0;
      ctx.save();

      if (obs.type === "wall") {
        const hw = obs.width / 2;
        const topY = obs.y - obs.height / 2;

        // Ground shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
        ctx.beginPath();
        ctx.ellipse(obs.x, GOAL.bottom + 2, hw + 5, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Striped training dummy wall barrier
        const wGrad = ctx.createLinearGradient(obs.x - hw, topY, obs.x + hw, topY + obs.height);
        if (flash) {
          wGrad.addColorStop(0, "#ffffff");
          wGrad.addColorStop(1, "#ffcf4d");
        } else {
          wGrad.addColorStop(0, "#2c3e50");
          wGrad.addColorStop(0.5, "#1b2836");
          wGrad.addColorStop(1, "#101a24");
        }
        ctx.fillStyle = wGrad;
        ctx.strokeStyle = flash ? "#fff6c2" : "rgba(255, 207, 77, 0.72)";
        ctx.lineWidth = 2.5;
        roundRect(ctx, obs.x - hw, topY, obs.width, obs.height, 10);
        ctx.fill();
        ctx.stroke();

        // Hazard diagonal yellow warning bands
        ctx.save();
        roundRect(ctx, obs.x - hw + 3, topY + 3, obs.width - 6, obs.height - 6, 8);
        ctx.clip();
        ctx.fillStyle = flash ? "rgba(255, 91, 110, 0.65)" : "rgba(255, 207, 77, 0.78)";
        for (let sy = topY - 20; sy < topY + obs.height + 20; sy += 24) {
          ctx.beginPath();
          ctx.moveTo(obs.x - hw, sy);
          ctx.lineTo(obs.x + hw, sy - 14);
          ctx.lineTo(obs.x + hw, sy - 5);
          ctx.lineTo(obs.x - hw, sy + 9);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (obs.type === "hazard") {
        // Dashed patrol track guide matching the hazard's movement pattern
        ctx.strokeStyle = "rgba(255, 91, 110, 0.30)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        if (obs.pattern === "horizontal") {
          ctx.moveTo(obs.baseX - obs.ampX, obs.baseY);
          ctx.lineTo(obs.baseX + obs.ampX, obs.baseY);
        } else if (obs.pattern === "vertical") {
          ctx.moveTo(obs.baseX, obs.baseY - obs.ampY);
          ctx.lineTo(obs.baseX, obs.baseY + obs.ampY);
        } else if (obs.pattern === "diagonal") {
          ctx.moveTo(obs.baseX - obs.ampX, obs.baseY - obs.ampY);
          ctx.lineTo(obs.baseX + obs.ampX, obs.baseY + obs.ampY);
        } else if (obs.pattern === "ellipse" || obs.pattern === "figure8") {
          const steps = 40;
          for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const px = obs.baseX + Math.sin(a) * obs.ampX;
            const py = obs.baseY + (obs.pattern === "figure8" ? Math.sin(a * 2) : Math.cos(a)) * obs.ampY;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Warning glow
        const r = obs.radius;
        const glow = ctx.createRadialGradient(obs.x, obs.y, r * 0.2, obs.x, obs.y, r * 1.6);
        glow.addColorStop(0, "rgba(255, 91, 110, 0.45)");
        glow.addColorStop(1, "rgba(255, 91, 110, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, r * 1.6, 0, Math.PI * 2);
        ctx.fill();

        // Rotating spiked bumper core
        ctx.translate(obs.x, obs.y);
        ctx.rotate(state.elapsed * 2.8);
        ctx.fillStyle = flash ? "#ffffff" : "#ff5b6e";
        ctx.strokeStyle = flash ? "#ffcf4d" : "#220a10";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        const spikes = 8;
        for (let i = 0; i < spikes * 2; i++) {
          const ang = (i * Math.PI) / spikes;
          const rad = i % 2 === 0 ? r : r * 0.72;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Center badge
        ctx.rotate(-state.elapsed * 2.8);
        ctx.fillStyle = "#180a10";
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffcf4d";
        ctx.font = "900 11px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", 0, 1);
      }

      ctx.restore();
    }
  }

  function drawBlocker() {
    if (!state.blocker.active) return;
    const bl = state.blocker;
    const x = bl.x;
    const y = bl.y;
    const hw = bl.width / 2;
    const topY = y - bl.height / 2;
    const flash = bl.hitFlash > 0;

    // Ground rail track along goal line
    ctx.save();
    ctx.strokeStyle = "rgba(255, 91, 110, 0.35)";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(GOAL.centerX - bl.ampX - 18, GOAL.bottom - 2);
    ctx.lineTo(GOAL.centerX + bl.ampX + 18, GOAL.bottom - 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Contact shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.beginPath();
    ctx.ellipse(x, GOAL.bottom + 2, hw + 6, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Defender / goalkeeper blocker cutout silhouette
    const bodyGrad = ctx.createLinearGradient(x - hw, topY, x + hw, GOAL.bottom);
    if (flash) {
      bodyGrad.addColorStop(0, "#ffffff");
      bodyGrad.addColorStop(1, "#ffcf4d");
    } else {
      bodyGrad.addColorStop(0, "#ff5b6e");
      bodyGrad.addColorStop(0.55, "#b32238");
      bodyGrad.addColorStop(1, "#52101d");
    }
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = flash ? "#fff6c2" : "rgba(255, 224, 228, 0.72)";
    ctx.lineWidth = 2.5;
    roundRect(ctx, x - hw, topY + 24, bl.width, bl.height - 24, 14);
    ctx.fill();
    ctx.stroke();

    // Helmet / head top
    ctx.beginPath();
    ctx.arc(x, topY + 14, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp warning chevron stripe across torso
    ctx.fillStyle = flash ? "#ff5b6e" : "#ffcf4d";
    ctx.fillRect(x - hw + 8, topY + 52, bl.width - 16, 8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.font = "900 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("GK", x, topY + 80);

    ctx.restore();
  }

  function drawGoalFrame() {
    const pw = GOAL.postWidth;
    const ch = GOAL.crossbarHeight;

    // Ground contact shadows under posts
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.beginPath();
    ctx.ellipse(GOAL.left, GOAL.bottom + 2, 16, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(GOAL.right, GOAL.bottom + 2, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left post gradient
    const leftGrad = ctx.createLinearGradient(GOAL.left - pw / 2, 0, GOAL.left + pw / 2, 0);
    leftGrad.addColorStop(0, "#cfdce3");
    leftGrad.addColorStop(0.5, "#ffffff");
    leftGrad.addColorStop(1, "#9fb2bc");
    ctx.fillStyle = leftGrad;
    ctx.fillRect(GOAL.left - pw / 2, GOAL.top - ch / 2, pw, GOAL.height + ch / 2);

    // Right post gradient
    const rightGrad = ctx.createLinearGradient(GOAL.right - pw / 2, 0, GOAL.right + pw / 2, 0);
    rightGrad.addColorStop(0, "#9fb2bc");
    rightGrad.addColorStop(0.5, "#ffffff");
    rightGrad.addColorStop(1, "#cfdce3");
    ctx.fillStyle = rightGrad;
    ctx.fillRect(GOAL.right - pw / 2, GOAL.top - ch / 2, pw, GOAL.height + ch / 2);

    // Crossbar gradient
    const barGrad = ctx.createLinearGradient(0, GOAL.top - ch / 2, 0, GOAL.top + ch / 2);
    barGrad.addColorStop(0, "#ffffff");
    barGrad.addColorStop(0.6, "#eef4f7");
    barGrad.addColorStop(1, "#a2b5bf");
    ctx.fillStyle = barGrad;
    ctx.fillRect(GOAL.left - pw / 2, GOAL.top - ch / 2, GOAL.width + pw, ch);
  }

  function detectShotInterception(bx, by, radius = BALL.goalRadius) {
    if (state.blocker.active) {
      const bl = state.blocker;
      const halfW = bl.width / 2;
      const topY = bl.y - bl.height / 2;
      const botY = bl.y + bl.height / 2;
      if (
        bx >= bl.x - halfW - radius * 0.4 &&
        bx <= bl.x + halfW + radius * 0.4 &&
        by >= topY - radius * 0.3 &&
        by <= botY + radius * 0.3
      ) {
        return { type: "blocker", label: "BLOCKED", color: "#ff5b6e" };
      }
    }

    for (const obs of state.obstacles) {
      if (obs.type === "wall") {
        const hw = obs.width / 2;
        const hh = obs.height / 2;
        if (
          bx >= obs.x - hw - radius * 0.4 &&
          bx <= obs.x + hw + radius * 0.4 &&
          by >= obs.y - hh - radius * 0.3 &&
          by <= obs.y + hh + radius * 0.3
        ) {
          return { type: "wall", label: "WALL", color: "#ffcf4d" };
        }
      } else if (obs.type === "hazard") {
        const dist = Math.hypot(bx - obs.x, by - obs.y);
        if (dist <= obs.radius + radius * 0.55) {
          return { type: "hazard", label: `HAZARD -${obs.penalty}`, color: "#ff5b6e" };
        }
      }
    }

    return null;
  }

  function drawAimPreviewAndReticle() {
    if (state.phase !== "aim" && state.phase !== "charge") return;

    const isCharging = state.phase === "charge";
    const activePower = isCharging ? state.power : 0.68;
    const inSweetSpot = state.power >= 0.55 && state.power <= 0.85;
    const zoneColor = isCharging
      ? inSweetSpot
        ? "#38e89e"
        : state.power > 0.88
          ? "#ff5b6e"
          : "#ffcf4d"
      : "#38e89e";

    // Preview trajectory curve (bends visibly with state.curve & power)
    const previewCurveOffset = state.curve * (105 + activePower * 50);
    const previewArc = 68 - activePower * 38;
    const previewYOffset = isCharging
      ? state.power < 0.50
        ? ((0.50 - state.power) / 0.35) * 48
        : state.power > 0.88
          ? -((state.power - 0.88) / 0.12) * 26
          : 0
      : 0;
    const endX = state.aimX;
    const endY = state.aimY + previewYOffset;

    // Live combined check: will this shot hit a blocker, wall, or moving hazard?
    const intercept = detectShotInterception(endX, endY, BALL.goalRadius);

    ctx.save();
    ctx.strokeStyle = intercept
      ? "rgba(255, 91, 110, 0.72)"
      : isCharging
        ? "rgba(255, 207, 77, 0.58)"
        : "rgba(56, 232, 158, 0.38)";
    ctx.lineWidth = isCharging || intercept ? 3 : 2.5;
    ctx.setLineDash([7, 9]);
    ctx.beginPath();
    const steps = 22;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const z0 = 1.0;
      const z1 = 2.6;
      const z = z0 + (z1 - z0) * t;
      const s = (1 / z0 - 1 / z) / (1 / z0 - 1 / z1);
      const px = BALL.startX + (endX - BALL.startX) * s + 4 * t * (1 - t) * previewCurveOffset;
      const py =
        BALL.startY +
        (GOAL.bottom - BALL.startY) * s -
        (GOAL.bottom - endY) * s -
        4 * t * (1 - t) * previewArc;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Small warning chip right above the reticle when shot line is blocked/hazardous
    if (intercept) {
      ctx.setLineDash([]);
      ctx.font = "900 10px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = intercept.color;
      ctx.strokeStyle = "rgba(8, 16, 24, 0.88)";
      ctx.lineWidth = 3.5;
      ctx.strokeText(`⚠ ${intercept.label}`, endX, endY - 26);
      ctx.fillText(`⚠ ${intercept.label}`, endX, endY - 26);
    }
    ctx.restore();

    // Directional kick launch arrow anchored at the ball (scales with power)
    const launchDx = endX - BALL.startX + previewCurveOffset * 0.65;
    const launchDy = endY - BALL.startY;
    const launchLen = Math.hypot(launchDx, launchDy) || 1;
    const dirX = launchDx / launchLen;
    const dirY = launchDy / launchLen;
    const arrowLen = isCharging ? 46 + state.power * 78 : 58;
    const ax0 = BALL.startX + dirX * (BALL.startRadius + 4);
    const ay0 = BALL.startY + dirY * (BALL.startRadius + 4);
    const ax1 = BALL.startX + dirX * (BALL.startRadius + arrowLen);
    const ay1 = BALL.startY + dirY * (BALL.startRadius + arrowLen);

    ctx.save();
    ctx.strokeStyle = zoneColor;
    ctx.fillStyle = zoneColor;
    ctx.lineWidth = isCharging ? 4.5 : 3.5;
    ctx.lineCap = "round";
    ctx.globalAlpha = isCharging ? 0.92 : 0.68;
    ctx.beginPath();
    ctx.moveTo(ax0, ay0);
    ctx.lineTo(ax1, ay1);
    ctx.stroke();

    // Arrowhead
    const angle = Math.atan2(dirY, dirX);
    const headLen = isCharging ? 13 : 10;
    ctx.beginPath();
    ctx.moveTo(ax1, ay1);
    ctx.lineTo(ax1 - Math.cos(angle - 0.5) * headLen, ay1 - Math.sin(angle - 0.5) * headLen);
    ctx.lineTo(ax1 - Math.cos(angle + 0.5) * headLen, ay1 - Math.sin(angle + 0.5) * headLen);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Crosshair reticle
    const rx = state.aimX;
    const ry = state.aimY;
    const r = isCharging ? 20 - state.power * 6 : 19;
    const reticleColor = zoneColor;

    ctx.save();
    ctx.strokeStyle = reticleColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.stroke();

    // Cross ticks
    const tick = 8;
    ctx.beginPath();
    ctx.moveTo(rx - r - tick, ry);
    ctx.lineTo(rx - r + 4, ry);
    ctx.moveTo(rx + r - 4, ry);
    ctx.lineTo(rx + r + tick, ry);
    ctx.moveTo(rx, ry - r - tick);
    ctx.lineTo(rx, ry - r + 4);
    ctx.moveTo(rx, ry + r - 4);
    ctx.lineTo(rx, ry + r + tick);
    ctx.stroke();

    ctx.fillStyle = reticleColor;
    ctx.beginPath();
    ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Compact Curve Indicator Bar positioned clear of the ball & bottom controls hint
    if (isCharging || Math.abs(state.curve) > 0.03) {
      const cw = 88;
      const ch = 10;
      const cx = BALL.startX + 46;
      const cy = BALL.startY + 4;
      ctx.save();
      ctx.fillStyle = "rgba(8, 18, 26, 0.82)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, cx, cy, cw, ch, 5);
      ctx.fill();
      ctx.stroke();

      // Center straight tick
      const midX = cx + cw / 2;
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(midX - 1, cy + 1, 2, ch - 2);

      // Active curve fill from center
      const half = cw / 2 - 2;
      const fillW = Math.abs(state.curve) * half;
      if (fillW > 1) {
        ctx.fillStyle = "#5ad4ff";
        if (state.curve < 0) {
          roundRect(ctx, midX - fillW, cy + 2, fillW, ch - 4, 3);
        } else {
          roundRect(ctx, midX, cy + 2, fillW, ch - 4, 3);
        }
        ctx.fill();
      }

      ctx.font = "800 9px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "rgba(243, 247, 250, 0.9)";
      ctx.textAlign = "center";
      ctx.fillText(
        Math.abs(state.curve) < 0.03 ? "STRAIGHT" : state.curve < 0 ? "CURL L" : "CURL R",
        midX,
        cy + ch + 11
      );
      ctx.restore();
    }

    // Power gauge next to the ball when charging (sits cleanly above the curve bar)
    if (isCharging) {
      const gx = BALL.startX + 58;
      const gy = BALL.startY - 118;
      const gw = 20;
      const gh = 104;

      ctx.save();
      ctx.fillStyle = "rgba(8, 18, 26, 0.84)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.38)";
      ctx.lineWidth = 2;
      roundRect(ctx, gx, gy, gw, gh, 9);
      ctx.fill();
      ctx.stroke();

      // Sweet-spot band (0.55 - 0.85)
      const sweetBottom = gy + gh * (1 - 0.55);
      const sweetTop = gy + gh * (1 - 0.85);
      ctx.fillStyle = "rgba(56, 232, 158, 0.28)";
      ctx.fillRect(gx + 2, sweetTop, gw - 4, sweetBottom - sweetTop);

      // Filled power level
      const fillH = Math.max(4, (gh - 4) * state.power);
      const pGrad = ctx.createLinearGradient(0, gy + gh, 0, gy);
      pGrad.addColorStop(0, "#ffcf4d");
      pGrad.addColorStop(0.65, "#38e89e");
      pGrad.addColorStop(1, "#ff5b6e");
      ctx.fillStyle = pGrad;
      roundRect(ctx, gx + 3, gy + gh - 2 - fillH, gw - 6, fillH, 6);
      ctx.fill();

      // Zone side label & live percentage
      ctx.font = "800 10px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = zoneColor;
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(state.power * 100)}%`, gx + gw / 2, gy - 10);

      ctx.textAlign = "left";
      ctx.font = "800 9px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "rgba(255, 91, 110, 0.9)";
      ctx.fillText("MAX", gx + gw + 6, gy + 8);
      ctx.fillStyle = "rgba(56, 232, 158, 0.95)";
      ctx.fillText("SWEET", gx + gw + 6, (sweetTop + sweetBottom) / 2 + 3);
      ctx.fillStyle = "rgba(255, 207, 77, 0.9)";
      ctx.fillText("LOW", gx + gw + 6, gy + gh - 6);
      ctx.restore();
    }
  }

  function drawBallTrail() {
    for (const pt of state.trail) {
      ctx.fillStyle = `rgba(255, 255, 255, ${pt.alpha * 0.28})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * 0.86, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer() {
    const pl = state.player;
    const isKick = pl.pose === "kick";
    const isWindup = pl.pose === "windup";
    const isCelebrate = pl.pose === "celebrate";

    // Kick progress 0 -> 1 (snappy forward swing + soft follow-through)
    const kp = isKick ? Math.min(1, pl.kickTimer / pl.kickDuration) : 0;
    const swing = isKick ? Math.sin(Math.min(1, kp * 1.45) * Math.PI * 0.5) : 0;

    // Gentle idle breathing / celebration hop
    const breath = Math.sin(state.elapsed * 3.1) * 2.2;
    const hop = isCelebrate ? Math.abs(Math.sin(state.elapsed * 9.5)) * 16 : 0;
    const stepForward = isKick ? swing * 22 : isWindup ? -pl.windup * 10 : 0;
    const bodyX = pl.x + (isKick ? swing * 28 : 0);
    const bodyY = pl.y - hop - stepForward * 0.55;

    // Ground contact shadow
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
    ctx.beginPath();
    ctx.ellipse(
      bodyX + 2,
      pl.y + 8,
      Math.max(18, 34 - hop * 0.45),
      Math.max(6, 11 - hop * 0.16),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(bodyX, bodyY);

    // Subtle body tilt toward aim direction (and leaning into shot)
    const torsoTilt = pl.lean + (isKick ? 0.16 * swing : isWindup ? -0.1 * pl.windup : 0);
    ctx.rotate(torsoTilt);

    // Compute leg offsets
    const leftFootX = -15;
    const leftFootY = 6;
    const rightFootX = isKick
      ? 14 + swing * 26
      : isWindup
        ? 12 - pl.windup * 10
        : 15;
    const rightFootY = isKick
      ? 2 - swing * 28
      : isWindup
        ? 10 + pl.windup * 16
        : 6;

    // Helper for crisp cleats
    const drawCleat = (fx, fy, angle) => {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(angle);
      ctx.fillStyle = "#101b24";
      roundRect(ctx, -9, -5, 19, 10, 4);
      ctx.fill();
      ctx.fillStyle = PLAYER.accentColor;
      ctx.fillRect(-3, -4, 5, 8);
      ctx.restore();
    };

    // Left (plant) leg: skin -> striped sock -> cleat
    ctx.strokeStyle = "#d9a27b";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, -46);
    ctx.lineTo(leftFootX, leftFootY - 22);
    ctx.stroke();

    ctx.strokeStyle = "#f2f7f9";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(leftFootX, leftFootY - 24);
    ctx.lineTo(leftFootX, leftFootY - 4);
    ctx.stroke();
    ctx.strokeStyle = PLAYER.jerseyColor;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(leftFootX, leftFootY - 22);
    ctx.lineTo(leftFootX, leftFootY - 17);
    ctx.stroke();
    drawCleat(leftFootX, leftFootY, -0.08);

    // Right (kicking) leg
    ctx.strokeStyle = "#d9a27b";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(12, -46);
    ctx.lineTo(rightFootX, rightFootY - 22);
    ctx.stroke();

    ctx.strokeStyle = "#f2f7f9";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(rightFootX, rightFootY - 24);
    ctx.lineTo(rightFootX, rightFootY - 4);
    ctx.stroke();
    ctx.strokeStyle = PLAYER.jerseyColor;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(rightFootX, rightFootY - 22);
    ctx.lineTo(rightFootX, rightFootY - 17);
    ctx.stroke();
    drawCleat(rightFootX, rightFootY, isKick ? -0.35 * swing : isWindup ? 0.35 * pl.windup : 0.1);

    // Shorts
    ctx.fillStyle = PLAYER.shortsColor;
    roundRect(ctx, -23, -64 + breath * 0.3, 46, 26, 7);
    ctx.fill();
    ctx.fillStyle = PLAYER.jerseyColor;
    ctx.fillRect(-23, -44 + breath * 0.3, 4, 5);
    ctx.fillRect(19, -44 + breath * 0.3, 4, 5);

    // Arms (spread for balance, raise to cheer on round clear)
    const armLift = isCelebrate
      ? -34 - Math.sin(state.elapsed * 12) * 6
      : isKick
        ? -14 * swing
        : isWindup
          ? -8 * pl.windup
          : breath * 0.8;

    ctx.strokeStyle = "#d9a27b";
    ctx.lineWidth = 9.5;
    ctx.lineCap = "round";
    // Left arm
    ctx.beginPath();
    ctx.moveTo(-24, -104 + breath * 0.5);
    ctx.lineTo(-42 - (isWindup ? pl.windup * 6 : 0), -74 + armLift);
    ctx.stroke();
    // Right arm
    ctx.beginPath();
    ctx.moveTo(24, -104 + breath * 0.5);
    ctx.lineTo(42 + (isKick ? swing * 6 : 0), -72 + armLift * (isCelebrate ? 1 : 0.7));
    ctx.stroke();

    // Jersey torso (back view with #10)
    const torsoTop = -114 + breath * 0.5;
    const jGrad = ctx.createLinearGradient(-26, torsoTop, 26, -60);
    jGrad.addColorStop(0, "#1cd18c");
    jGrad.addColorStop(0.55, PLAYER.jerseyColor);
    jGrad.addColorStop(1, PLAYER.jerseyDark);
    ctx.fillStyle = jGrad;
    roundRect(ctx, -26, torsoTop, 52, 54, 12);
    ctx.fill();

    // Jersey shoulders / sleeves
    ctx.fillStyle = PLAYER.jerseyDark;
    ctx.beginPath();
    ctx.ellipse(-25, torsoTop + 12, 9, 13, 0.35, 0, Math.PI * 2);
    ctx.ellipse(25, torsoTop + 12, 9, 13, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Subtle jersey collar & side stripes
    ctx.strokeStyle = "#f4f9fc";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, torsoTop + 2, 10, 0, Math.PI);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    ctx.fillRect(-26, torsoTop + 20, 4, 30);
    ctx.fillRect(22, torsoTop + 20, 4, 30);

    // Jersey number "10"
    ctx.fillStyle = "#f8fcfe";
    ctx.font = "900 22px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(PLAYER.number, 0, torsoTop + 29);

    // Neck & head (back-facing, subtly looking toward aim)
    const lookX = Math.max(-4, Math.min(4, (state.aimX - GOAL.centerX) / 100));
    ctx.fillStyle = "#d9a27b";
    ctx.fillRect(-6 + lookX * 0.4, torsoTop - 10, 12, 12);

    ctx.beginPath();
    ctx.arc(lookX * 0.5, torsoTop - 22, 16, 0, Math.PI * 2);
    ctx.fill();

    // Hair cap silhouette
    ctx.fillStyle = "#1b242c";
    ctx.beginPath();
    ctx.arc(lookX * 0.5, torsoTop - 25, 16.5, Math.PI * 0.92, Math.PI * 2.08);
    ctx.quadraticCurveTo(lookX * 0.5 + 16, torsoTop - 14, lookX * 0.5 + 9, torsoTop - 13);
    ctx.quadraticCurveTo(lookX * 0.5, torsoTop - 10, lookX * 0.5 - 9, torsoTop - 13);
    ctx.quadraticCurveTo(lookX * 0.5 - 16, torsoTop - 14, lookX * 0.5 - 16, torsoTop - 25);
    ctx.closePath();
    ctx.fill();

    // Subtle rim light along shoulders from stadium floodlights
    ctx.strokeStyle = "rgba(210, 255, 232, 0.35)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-22, torsoTop + 2);
    ctx.lineTo(22, torsoTop + 2);
    ctx.stroke();

    ctx.restore();
  }

  function drawSoccerBall() {
    const b = state.ball;

    // Ready halo around the penalty-spot ball when awaiting kick
    if (!b.active && (state.phase === "aim" || state.phase === "charge")) {
      const pulse = 0.55 + 0.45 * Math.sin(state.elapsed * 4.5);
      ctx.save();
      ctx.strokeStyle =
        state.phase === "charge"
          ? `rgba(255, 207, 77, ${0.35 + state.power * 0.45})`
          : `rgba(56, 240, 164, ${0.22 + pulse * 0.25})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(BALL.startX, FIELD.penaltySpotY, 34 + pulse * 6, 11 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ground shadow
    const shadowScale = b.radius / BALL.startRadius;
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.beginPath();
    ctx.ellipse(
      b.x,
      b.active ? b.shadowY : BALL.startY + 23,
      b.radius * 0.92,
      Math.max(3, 9 * shadowScale),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Ball body sphere shading
    ctx.save();
    ctx.translate(b.x, b.y);

    const sphere = ctx.createRadialGradient(-b.radius * 0.3, -b.radius * 0.35, b.radius * 0.12, 0, 0, b.radius);
    sphere.addColorStop(0, "#ffffff");
    sphere.addColorStop(0.7, "#e4ecf0");
    sphere.addColorStop(1, "#9aaab5");
    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating pentagon panels clipped inside ball
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.clip();

    const rot = b.active ? b.t * b.spin * Math.PI : state.elapsed * 0.25;
    ctx.rotate(rot);
    ctx.fillStyle = "#16212b";

    const drawPatch = (px, py, pr) => {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const ang = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const x = px + Math.cos(ang) * pr;
        const y = py + Math.sin(ang) * pr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    };

    drawPatch(0, 0, b.radius * 0.32);
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      drawPatch(Math.cos(ang) * b.radius * 0.85, Math.sin(ang) * b.radius * 0.85, b.radius * 0.28);
    }

    ctx.restore();

    // Crisp rim outline
    ctx.strokeStyle = "rgba(18, 28, 36, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawParticlesAndPopups() {
    // Expanding collision shockwaves
    for (const sw of state.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 1.5 + alpha * 4.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of state.popups) {
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(24 * pop.scale)}px 'Segoe UI', system-ui, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(8, 16, 24, 0.82)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  function roundRect(context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + w - r, y);
    context.quadraticCurveTo(x + w, y, x + w, y + r);
    context.lineTo(x + w, y + h - r);
    context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    context.lineTo(x + r, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function render() {
    // Re-apply DPR transform and clear full logical canvas every frame
    ctx.setTransform(canvasMetrics.scaleX, 0, 0, canvasMetrics.scaleY, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    ctx.save();
    if (state.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * 2 * state.shakeStrength;
      const sy = (Math.random() - 0.5) * 2 * state.shakeStrength;
      ctx.translate(sx, sy);
    }

    drawSkyAndStadium();
    drawPitch();
    drawGoalBackAndNet();
    drawTargets();
    drawObstaclesAndHazards();
    drawBlocker();
    drawGoalFrame();
    drawAimPreviewAndReticle();
    drawBallTrail();
    if (state.ball.active) {
      drawSoccerBall();
      drawPlayer();
    } else {
      drawPlayer();
      drawSoccerBall();
    }
    drawParticlesAndPopups();

    ctx.restore();
  }

  function drawPausedBadge() {
    ctx.save();
    ctx.fillStyle = "rgba(4, 12, 19, 0.45)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const bw = 240;
    const bh = 74;
    const bx = (WIDTH - bw) / 2;
    const by = (HEIGHT - bh) / 2;
    ctx.fillStyle = "rgba(8, 22, 32, 0.9)";
    ctx.strokeStyle = "rgba(56, 240, 164, 0.65)";
    ctx.lineWidth = 2.5;
    roundRect(ctx, bx, by, bw, bh, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#38f0a4";
    ctx.font = "900 28px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PAUSED", WIDTH / 2, by + 30);

    ctx.fillStyle = "rgba(226, 238, 246, 0.78)";
    ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Press P to resume", WIDTH / 2, by + 56);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Game Animation Loop (requestAnimationFrame + delta time + pause/visibility)
  // ---------------------------------------------------------------------------
  const MAX_DT = 0.05;
  const loop = {
    rafId: null,
    running: false,
    paused: false,
    pausedByVisibility: false,
    lastTime: 0,
    lastDt: 0,
    fps: 0,
    avgFrameMs: 0,
    frameCount: 0,
    _fpsSamples: 0,
    _fpsTimer: 0,
  };

  function tick(now) {
    if (!loop.running) return;

    const rawDt = (now - loop.lastTime) / 1000;
    loop.lastTime = now;
    const dt = Math.max(0, Math.min(MAX_DT, rawDt));
    loop.lastDt = dt;

    loop.frameCount += 1;
    loop._fpsSamples += 1;
    loop._fpsTimer += rawDt;
    if (loop._fpsTimer >= 0.5) {
      loop.fps = Math.round(loop._fpsSamples / loop._fpsTimer);
      loop.avgFrameMs = Number(((loop._fpsTimer / loop._fpsSamples) * 1000).toFixed(2));
      loop._fpsSamples = 0;
      loop._fpsTimer = 0;
    }

    if (!loop.paused) {
      update(dt);
    }
    render();
    if (loop.paused) {
      drawPausedBadge();
    }

    loop.rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (loop.running) return;
    loop.running = true;
    loop.lastTime = performance.now();
    loop.rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    loop.running = false;
    if (loop.rafId !== null) {
      cancelAnimationFrame(loop.rafId);
      loop.rafId = null;
    }
  }

  function pauseLoop() {
    loop.paused = true;
    render();
    drawPausedBadge();
  }

  function resumeLoop() {
    loop.paused = false;
    loop.lastTime = performance.now();
  }

  function togglePause() {
    if (loop.paused) resumeLoop();
    else pauseLoop();
  }

  // Pause animation loop when browser tab is hidden to prevent delta spikes
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (loop.running) {
        loop.pausedByVisibility = true;
        stopLoop();
      }
    } else if (loop.pausedByVisibility) {
      loop.pausedByVisibility = false;
      startLoop();
    }
  });

  // Inspection handle for canvas, animation loop, field, player & ball state
  window.TargetSoccerEngine = {
    getCanvasMetrics: () => ({ ...canvasMetrics }),
    getLoopStats: () => ({
      running: loop.running,
      paused: loop.paused,
      fps: loop.fps,
      avgFrameMs: loop.avgFrameMs,
      lastDt: Number(loop.lastDt.toFixed(4)),
      frameCount: loop.frameCount,
      logicalSize: { width: WIDTH, height: HEIGHT },
    }),
    getFieldBounds: () => ({
      horizonY: FIELD.horizonY,
      goalLineY: FIELD.goalLineY,
      bottomY: FIELD.bottomY,
      topLeftX: FIELD.topLeftX,
      topRightX: FIELD.topRightX,
      bottomLeftX: FIELD.bottomLeftX,
      bottomRightX: FIELD.bottomRightX,
      goalArea: { ...FIELD.goalArea },
      penaltyArea: { ...FIELD.penaltyArea },
      goal: {
        left: GOAL.left,
        right: GOAL.right,
        top: GOAL.top,
        bottom: GOAL.bottom,
      },
    }),
    isInsideField,
    isInsideGoal,
    isTutorialMode: () => state.tutorialMode,
    isChallengeMode: () => state.challengeMode,
    startTutorial,
    startChallengeArena,
    advanceToNextLevel,
    retryCurrentLevel,
    restartAllGames,
    triggerWin: () => endGame("victory"),
    triggerLose: (reason = "shots") => endGame(reason),
    getLastLevelSummary: () => (state.lastLevelSummary ? { ...state.lastLevelSummary } : null),
    getPlayerState: () => ({ ...state.player }),
    getBallState: () => ({ ...state.ball }),
    getInputState: () => ({
      mode: state.inputMode,
      chargeSource: state.chargeSource,
      aimX: Math.round(state.aimX),
      aimY: Math.round(state.aimY),
      keys: { ...state.keys },
    }),
    getKickState: () => ({
      power: Number(state.power.toFixed(2)),
      curve: Number(state.curve.toFixed(2)),
      aimX: Math.round(state.aimX),
      aimY: Math.round(state.aimY),
      lastKick: state.lastKick ? { ...state.lastKick } : null,
    }),
    getTargetsState: () =>
      state.targets.map((t) => ({
        id: t.id,
        x: Math.round(t.x),
        y: Math.round(t.y),
        radius: Math.round(t.radius),
        pattern: t.pattern,
        isBonus: t.isBonus,
        alive: t.alive,
      })),
    getScoreState: () => ({
      score: state.score,
      roundScore: state.roundScore,
      displayScore: Math.round(state.displayScore),
      bestScore: state.bestScore,
      streak: state.streak,
      multiplier: getStreakMultiplier(),
      history: state.scoreHistory.slice(-10),
    }),
    getTimerState: () => ({
      timeLeft: Number(state.timeLeft.toFixed(2)),
      roundTimeLimit: state.roundTimeLimit,
      formatted: formatTimer(state.timeLeft),
    }),
    getLastCollision: () => (state.lastCollision ? { ...state.lastCollision } : null),
    getObstaclesState: () =>
      state.obstacles.map((o) => ({
        id: o.id,
        type: o.type,
        x: Math.round(o.x),
        y: Math.round(o.y),
        width: o.width,
        height: o.height,
        radius: o.radius,
      })),
    previewShot: () => {
      const intercept = detectShotInterception(state.aimX, state.aimY, BALL.goalRadius);
      const targetHit = detectBallTargetCollisions(state.aimX, state.aimY, BALL.goalRadius);
      return {
        aimX: Math.round(state.aimX),
        aimY: Math.round(state.aimY),
        curve: Number(state.curve.toFixed(2)),
        intercept,
        targetHit: targetHit
          ? { targetId: targetHit.target.id, zone: targetHit.zone, basePoints: targetHit.basePoints }
          : null,
      };
    },
    checkCollisionAt: (x, y, radius = BALL.goalRadius) => {
      const hit = detectBallTargetCollisions(x, y, radius);
      if (!hit) return null;
      return {
        targetId: hit.target.id,
        zone: hit.zone,
        distancePx: Number(hit.distance.toFixed(1)),
        ratio: Number(hit.ratio.toFixed(2)),
        contactX: Math.round(hit.contactX),
        contactY: Math.round(hit.contactY),
        basePoints: hit.basePoints,
      };
    },
    setCurve,
    cancelCharge,
    resizeCanvas,
    startLoop,
    stopLoop,
    pauseLoop,
    resumeLoop,
    togglePause,
  };

  // Initialize canvas, load initial round, and launch animation loop
  initCanvas();
  loadRound(0);
  updateHUD();
  render();
  startLoop();
})();
