(() => {
  "use strict";

  // =========================================================================
  // SUPABASE CONFIG (Project: esperanza workshop)
  // =========================================================================
  const SUPABASE_URL = "https://sbdwadeoucrawajqchyn.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNiZHdhZGVvdWNyYXdhanFjaHluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNzA1MjAsImV4cCI6MjExMjg0NjUyMH0.PnEta2aO9TOy6Hh47P29V-1f_kP7uW0qnp85jD8DN_g";
  const TABLE_NAME = "design_suggestions";
  const VOICE_BUCKET = "design-voice-notes";
  const LOCAL_FEED_KEY = "esperanza-supabase-feed-cache-v1";

  const sbHeaders = (extra = {}) => ({
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...extra
  });

  // =========================================================================
  // 1. Snackbar Helper
  // =========================================================================
  const snackbar = document.getElementById("snackbar");
  const snackbarText = document.getElementById("snackbarText");
  let snackTimer = null;

  const toast = (msg) => {
    if (!snackbar || !snackbarText) return;
    snackbarText.textContent = msg;
    snackbar.classList.add("is-visible");
    snackbar.setAttribute("aria-hidden", "false");
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => {
      snackbar.classList.remove("is-visible");
      snackbar.setAttribute("aria-hidden", "true");
    }, 3800);
  };

  // =========================================================================
  // 2. Preview Controls: Browse vs Draw Mode, Device Size & Section Jump
  // =========================================================================
  const previewShell = document.getElementById("previewShell");
  const siteFrame = document.getElementById("siteFrame");
  const modeBrowse = document.getElementById("modeBrowse");
  const modeDraw = document.getElementById("modeDraw");
  const quickCircleBtn = document.getElementById("quickCircleBtn");
  const fSection = document.getElementById("fSection");
  const jumpChips = document.querySelectorAll(".jump-chip");

  const SECTION_MAP = {
    hero: "Hero",
    about: "About",
    departments: "Departments",
    events: "Events",
    projects: "Projects",
    partners: "Partners",
    faq: "FAQ",
    contact: "Contact",
    footer: "Footer"
  };

  let isDrawingMode = false;
  let currentJumpId = "hero";
  let currentDevice = "desktop";

  const setMode = (drawMode) => {
    isDrawingMode = drawMode;
    previewShell?.classList.toggle("is-drawing", drawMode);
    modeBrowse?.classList.toggle("is-active", !drawMode);
    modeBrowse?.setAttribute("aria-selected", String(!drawMode));
    modeDraw?.classList.toggle("is-active", drawMode);
    modeDraw?.setAttribute("aria-selected", String(drawMode));
    if (drawMode) resizeCanvas();
  };

  const setDevice = (dev) => {
    const valid = ["desktop", "tablet", "mobile"].includes(dev) ? dev : "desktop";
    currentDevice = valid;
    document.querySelectorAll(".device-btn").forEach((b) => {
      b.classList.toggle("is-active", b.getAttribute("data-device") === valid);
    });
    previewShell?.setAttribute("data-device", valid);
    setTimeout(resizeCanvas, 280);
  };

  modeBrowse?.addEventListener("click", () => setMode(false));
  modeDraw?.addEventListener("click", () => setMode(true));
  quickCircleBtn?.addEventListener("click", () => {
    setMode(true);
    toast("Draw circles, arrows, or pins directly on the preview.");
  });

  let frameReady = false;
  let pendingJumpId = null;

  siteFrame?.addEventListener("load", () => {
    frameReady = true;
    if (pendingJumpId) {
      siteFrame.contentWindow?.postMessage({ type: "esperanza-jump", sectionId: pendingJumpId, instant: true }, "*");
      pendingJumpId = null;
    }
  });

  const jumpToSection = (sectionId, instant = false) => {
    const id = SECTION_MAP[sectionId] ? sectionId : "hero";
    currentJumpId = id;

    jumpChips.forEach((chip) => {
      chip.classList.toggle("is-active", chip.getAttribute("data-jump") === id);
    });
    if (fSection && SECTION_MAP[id]) {
      fSection.value = SECTION_MAP[id];
    }

    if (siteFrame && frameReady && siteFrame.contentWindow) {
      siteFrame.contentWindow.postMessage({ type: "esperanza-jump", sectionId: id, instant }, "*");
    } else if (siteFrame) {
      pendingJumpId = id;
      siteFrame.src = `./index.html?review=1#${id}`;
    }
  };

  jumpChips.forEach((chip) => {
    chip.addEventListener("click", () => jumpToSection(chip.getAttribute("data-jump")));
  });

  // Also jump the live preview whenever the reviewer picks a section in the Section dropdown
  fSection?.addEventListener("change", () => {
    const val = fSection.value;
    if (val === "Navbar") {
      jumpToSection("hero");
      return;
    }
    const matchedId = Object.keys(SECTION_MAP).find((k) => SECTION_MAP[k] === val);
    if (matchedId) jumpToSection(matchedId);
  });

  const params = new URLSearchParams(window.location.search);
  const initialSec = (params.get("section") || "hero").toLowerCase();
  if (SECTION_MAP[initialSec]) {
    jumpToSection(initialSec, true);
  }

  document.querySelectorAll(".device-btn").forEach((btn) => {
    btn.addEventListener("click", () => setDevice(btn.getAttribute("data-device")));
  });

  // =========================================================================
  // 3. Vector HTML5 Drawing & Pin Engine (Circle/Pen, Arrow, Box, Pin + Replay)
  // =========================================================================
  const canvas = document.getElementById("drawCanvas");
  const ctx = canvas?.getContext("2d");
  const markupCountBadge = document.getElementById("markupCountBadge");
  const markupHint = document.getElementById("markupHint");

  let activeTool = "pen";
  let activeColor = "#FF4D6D";
  let marks = [];
  let currentMark = null;

  const resizeCanvas = () => {
    if (!canvas || !previewShell) return;
    const rect = previewShell.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawMarks();
  };

  const getNormPoint = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    };
  };

  const drawSingleMark = (m, w, h) => {
    if (!ctx) return;
    ctx.save();
    ctx.strokeStyle = m.color;
    ctx.fillStyle = m.color;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 6;

    if (m.type === "pen" && m.points && m.points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(m.points[0].x * w, m.points[0].y * h);
      for (let i = 1; i < m.points.length; i++) {
        ctx.lineTo(m.points[i].x * w, m.points[i].y * h);
      }
      ctx.stroke();
    } else if (m.type === "box" && m.start && m.end) {
      const x = Math.min(m.start.x, m.end.x) * w;
      const y = Math.min(m.start.y, m.end.y) * h;
      const bw = Math.abs(m.end.x - m.start.x) * w;
      const bh = Math.abs(m.end.y - m.start.y) * h;
      ctx.fillStyle = `${m.color}22`;
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeRect(x, y, bw, bh);
    } else if (m.type === "arrow" && m.start && m.end) {
      const x1 = m.start.x * w;
      const y1 = m.start.y * h;
      const x2 = m.end.x * w;
      const y2 = m.end.y * h;
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headLen = 14;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
    } else if (m.type === "pin" && m.point) {
      const px = m.point.x * w;
      const py = m.point.y * h;
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#090204";
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#090204";
      ctx.font = "700 12px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(m.num || 1), px, py + 0.5);
    }
    ctx.restore();
  };

  const redrawMarks = () => {
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    marks.forEach((m) => drawSingleMark(m, rect.width, rect.height));
    if (currentMark) drawSingleMark(currentMark, rect.width, rect.height);
    updateMarkupSummary();
  };

  const updateMarkupSummary = () => {
    const n = marks.length;
    if (markupCountBadge) markupCountBadge.textContent = `${n} ${n === 1 ? "mark" : "marks"}`;
    if (markupHint) {
      if (n === 0) {
        markupHint.textContent = "No circles or pins drawn yet";
      } else {
        const pins = marks.filter((m) => m.type === "pin").length;
        const shapes = n - pins;
        const parts = [];
        if (shapes) parts.push(`${shapes} visual markup${shapes > 1 ? "s" : ""}`);
        if (pins) parts.push(`${pins} pin${pins > 1 ? "s" : ""}`);
        markupHint.textContent = `Attached: ${parts.join(" + ")}`;
      }
    }
  };

  canvas?.addEventListener("pointerdown", (e) => {
    if (!isDrawingMode) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getNormPoint(e);

    if (activeTool === "pin") {
      const pinNum = marks.filter((m) => m.type === "pin").length + 1;
      marks.push({ type: "pin", color: activeColor, point: pt, num: pinNum });
      redrawMarks();
      return;
    }

    if (activeTool === "pen") {
      currentMark = { type: "pen", color: activeColor, points: [pt] };
    } else {
      currentMark = { type: activeTool, color: activeColor, start: pt, end: pt };
    }
    redrawMarks();
  });

  canvas?.addEventListener("pointermove", (e) => {
    if (!currentMark) return;
    const pt = getNormPoint(e);
    if (currentMark.type === "pen") {
      const last = currentMark.points[currentMark.points.length - 1];
      if (Math.hypot(pt.x - last.x, pt.y - last.y) > 0.004) {
        currentMark.points.push(pt);
      }
    } else {
      currentMark.end = pt;
    }
    redrawMarks();
  });

  const finishStroke = () => {
    if (!currentMark) return;
    if (currentMark.type === "pen" && currentMark.points.length < 2) {
      currentMark = null;
      return;
    }
    marks.push(currentMark);
    currentMark = null;
    redrawMarks();
  };

  canvas?.addEventListener("pointerup", finishStroke);
  canvas?.addEventListener("pointercancel", finishStroke);

  document.querySelectorAll(".tool-btn[data-tool]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTool = btn.getAttribute("data-tool") || "pen";
      document.querySelectorAll(".tool-btn[data-tool]").forEach((b) => b.classList.toggle("is-active", b === btn));
      setMode(true);
    });
  });

  document.querySelectorAll(".color-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      activeColor = dot.getAttribute("data-color") || "#FF4D6D";
      document.querySelectorAll(".color-dot").forEach((d) => d.classList.toggle("is-active", d === dot));
      setMode(true);
    });
  });

  document.getElementById("undoMarkBtn")?.addEventListener("click", () => {
    if (!marks.length) return;
    marks.pop();
    redrawMarks();
  });

  document.getElementById("clearMarkBtn")?.addEventListener("click", () => {
    marks = [];
    redrawMarks();
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && isDrawingMode) {
      if (marks.length) {
        marks.pop();
        redrawMarks();
      }
    }
  });

  window.addEventListener("resize", resizeCanvas);
  setTimeout(resizeCanvas, 120);

  // =========================================================================
  // 4. Voice Note Recorder -> Uploads Real Audio File to Supabase Storage!
  // =========================================================================
  const voiceCard = document.getElementById("voiceCard");
  const recordBtn = document.getElementById("recordBtn");
  const recordBtnLabel = document.getElementById("recordBtnLabel");
  const voiceTimer = document.getElementById("voiceTimer");
  const waveCanvas = document.getElementById("waveCanvas");
  const waveCtx = waveCanvas?.getContext("2d");
  const voicePlayback = document.getElementById("voicePlayback");
  const voiceAudio = document.getElementById("voiceAudio");
  const downloadVoiceLink = document.getElementById("downloadVoiceLink");
  const clearVoiceBtn = document.getElementById("clearVoiceBtn");
  const voiceHint = document.getElementById("voiceHint");
  const fText = document.getElementById("fText");

  let mediaRecorder = null;
  let audioStream = null;
  let audioChunks = [];
  let audioCtx = null;
  let analyser = null;
  let waveRaf = null;
  let recInterval = null;
  let recSeconds = 0;
  let recordedBlob = null;
  let recordedObjectUrl = null;
  let recordedDuration = 0;
  let recordedMime = "audio/webm";
  let recognition = null;

  const formatSecs = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const drawWaveform = () => {
    if (!analyser || !waveCtx || !waveCanvas) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    const w = waveCanvas.width;
    const h = waveCanvas.height;
    waveCtx.clearRect(0, 0, w, h);

    const bars = 32;
    const step = Math.floor(data.length / bars);
    const barW = w / bars - 2;
    waveCtx.fillStyle = "#D06878";
    for (let i = 0; i < bars; i++) {
      const v = data[i * step] / 255;
      const barH = Math.max(4, v * (h - 6));
      const x = i * (barW + 2) + 1;
      waveCtx.fillRect(x, (h - barH) / 2, barW, barH);
    }
    waveRaf = requestAnimationFrame(drawWaveform);
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    if (recognition) {
      try { recognition.stop(); } catch { /* ignore */ }
      recognition = null;
    }
    cancelAnimationFrame(waveRaf);
    clearInterval(recInterval);
    audioStream?.getTracks().forEach((t) => t.stop());
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    voiceCard?.classList.remove("is-recording");
    if (recordBtnLabel) recordBtnLabel.textContent = "Record voice";
    if (waveCanvas) waveCanvas.hidden = true;
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast("Voice recording is not supported in this browser.");
      return;
    }
    try {
      audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/webm";

      mediaRecorder = new MediaRecorder(audioStream, { mimeType: recordedMime, audioBitsPerSecond: 32000 });
      audioChunks = [];
      recSeconds = 0;
      if (voiceTimer) voiceTimer.textContent = "0:00";

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        if (recordedObjectUrl) URL.revokeObjectURL(recordedObjectUrl);
        recordedBlob = new Blob(audioChunks, { type: recordedMime });
        recordedDuration = Math.max(1, recSeconds);
        recordedObjectUrl = URL.createObjectURL(recordedBlob);
        if (voiceAudio && voicePlayback && downloadVoiceLink) {
          voiceAudio.src = recordedObjectUrl;
          downloadVoiceLink.href = recordedObjectUrl;
          voicePlayback.hidden = false;
          if (voiceHint) voiceHint.textContent = `Voice note ready (${formatSecs(recordedDuration)}) — uploads to Supabase Storage.`;
        }
      };

      // Live waveform visualizer
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextCtor && waveCanvas) {
        audioCtx = new AudioContextCtor();
        const src = audioCtx.createMediaStreamSource(audioStream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        waveCanvas.hidden = false;
        drawWaveform();
      }

      // Live speech-to-text helper
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          recognition = new SpeechRec();
          recognition.continuous = true;
          recognition.interimResults = false;
          recognition.onresult = (event) => {
            let transcript = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
              if (event.results[i].isFinal) transcript += event.results[i][0].transcript + " ";
            }
            if (transcript.trim() && fText) {
              fText.value = (fText.value.trim() ? `${fText.value.trim()} ` : "") + transcript.trim();
            }
          };
          recognition.start();
        } catch {
          recognition = null;
        }
      }

      mediaRecorder.start();
      voiceCard?.classList.add("is-recording");
      if (recordBtnLabel) recordBtnLabel.textContent = "Stop";
      if (voiceHint) voiceHint.textContent = "Recording... speak clearly (max 60s).";

      recInterval = setInterval(() => {
        recSeconds += 1;
        if (voiceTimer) voiceTimer.textContent = formatSecs(recSeconds);
        if (recSeconds >= 60) stopRecording();
      }, 1000);
    } catch {
      toast("Microphone permission denied or unavailable.");
    }
  };

  recordBtn?.addEventListener("click", () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      stopRecording();
    } else {
      startRecording();
    }
  });

  const clearVoice = () => {
    if (recordedObjectUrl) URL.revokeObjectURL(recordedObjectUrl);
    recordedBlob = null;
    recordedObjectUrl = null;
    recordedDuration = 0;
    if (voiceAudio) voiceAudio.src = "";
    if (voicePlayback) voicePlayback.hidden = true;
    if (voiceTimer) voiceTimer.textContent = "0:00";
    if (voiceHint) voiceHint.textContent = "Tap record to speak your suggestion (auto-transcribes in Chrome/Edge).";
  };

  clearVoiceBtn?.addEventListener("click", clearVoice);

  // Upload voice Blob directly to Supabase Storage bucket & return public URL
  const uploadVoiceToSupabase = async (blob, mime) => {
    const ext = mime.includes("mp4") ? "m4a" : "webm";
    const filePath = `voice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${VOICE_BUCKET}/${filePath}`;

    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: sbHeaders({
        "Content-Type": mime,
        "x-upsert": "true"
      }),
      body: blob
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Voice upload failed (${res.status}): ${errText}`);
    }

    return `${SUPABASE_URL}/storage/v1/object/public/${VOICE_BUCKET}/${filePath}`;
  };

  // =========================================================================
  // 5. Sentiment Chips, Supabase Feed & Live Mark/Voice Replay
  // =========================================================================
  let selectedVibe = "Needs tweak";
  document.querySelectorAll(".vibe-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      selectedVibe = chip.getAttribute("data-vibe") || "Needs tweak";
      document.querySelectorAll(".vibe-chip").forEach((c) => c.classList.toggle("is-active", c === chip));
    });
  });

  const syncPill = document.getElementById("syncPill");
  const syncText = document.getElementById("syncText");
  const feedList = document.getElementById("feedList");
  const feedCount = document.getElementById("feedCount");
  const submitBtn = document.getElementById("submitBtn");

  let feedItems = [];

  const renderFeed = () => {
    if (feedCount) feedCount.textContent = String(feedItems.length);
    if (!feedList) return;

    if (!feedItems.length) {
      feedList.innerHTML = '<li class="feed-empty">No recommendations yet. Circle something on the left or record a voice note!</li>';
      return;
    }

    feedList.innerHTML = "";
    feedItems.forEach((item) => {
      const li = document.createElement("li");
      li.className = "feed-item";

      const itemMarks = Array.isArray(item.marks) ? item.marks : [];
      const itemVoice = item.voice_url || null;
      const itemJump = item.jump_id || Object.keys(SECTION_MAP).find((k) => SECTION_MAP[k] === item.section) || "hero";

      const triggerReplay = () => {
        if (item.device) setDevice(item.device);
        jumpToSection(itemJump);
        marks = JSON.parse(JSON.stringify(itemMarks));
        setMode(true);
        redrawMarks();
        setTimeout(redrawMarks, 320);
        toast(`Replaying ${marks.length} mark(s) on ${item.section}.`);
      };

      if (itemMarks.length) {
        li.classList.add("has-replay");
        li.title = "Click to jump to section and replay visual marks";
        li.addEventListener("click", (e) => {
          if (e.target.closest("audio") || e.target.closest("button")) return;
          triggerReplay();
        });
      }

      const tags = document.createElement("div");
      tags.className = "feed-tags";

      const addTag = (label, accent = false) => {
        const s = document.createElement("span");
        s.className = `feed-tag${accent ? " is-accent" : ""}`;
        s.textContent = label;
        tags.appendChild(s);
      };

      addTag(item.section || "Hero", true);
      addTag(item.area || "Layout");
      if (item.status && item.status !== "pending") {
        addTag(item.status === "done" ? "Implemented" : item.status === "approved" ? "Approved" : "Dismissed", item.status === "approved" || item.status === "done");
      }
      if (item.vibe) addTag(item.vibe);
      if (itemMarks.length) addTag(`${itemMarks.length} mark${itemMarks.length > 1 ? "s" : ""}`, true);
      if (itemVoice) addTag(`Voice ${item.voice_duration ? formatSecs(item.voice_duration) : ""}`.trim(), true);

      const p = document.createElement("p");
      p.className = "feed-text";
      p.textContent = item.recommendation;

      const meta = document.createElement("div");
      meta.className = "feed-meta";
      const authorSpan = document.createElement("span");
      authorSpan.textContent = item.author && item.author !== "Anonymous" ? `By ${item.author}` : "Club member";
      meta.appendChild(authorSpan);

      if (itemMarks.length) {
        const replayBtn = document.createElement("button");
        replayBtn.type = "button";
        replayBtn.className = "text-link replay-marks-btn";
        replayBtn.textContent = "Replay marks";
        replayBtn.addEventListener("click", triggerReplay);
        meta.appendChild(replayBtn);
      } else {
        const syncedSpan = document.createElement("span");
        syncedSpan.textContent = "Saved in Supabase";
        meta.appendChild(syncedSpan);
      }

      li.append(tags, p);

      if (itemVoice) {
        const audio = document.createElement("audio");
        audio.className = "feed-audio";
        audio.controls = true;
        audio.preload = "metadata";
        audio.src = itemVoice;
        li.appendChild(audio);
      }

      li.appendChild(meta);
      feedList.appendChild(li);
    });
  };

  const loadFeedFromSupabase = async (notify = false) => {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/${TABLE_NAME}?select=*&order=created_at.desc&limit=50`,
        { method: "GET", headers: sbHeaders() }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      if (Array.isArray(rows)) {
        feedItems = rows;
        localStorage.setItem(LOCAL_FEED_KEY, JSON.stringify(feedItems));
        syncPill?.classList.add("is-online");
        if (syncText) syncText.textContent = "Supabase live";
        renderFeed();
        if (notify) toast(`Synced ${feedItems.length} item(s) from Supabase.`);
      }
    } catch {
      syncPill?.classList.remove("is-online");
      if (syncText) syncText.textContent = "Offline cache";
      try {
        feedItems = JSON.parse(localStorage.getItem(LOCAL_FEED_KEY) || "[]");
      } catch {
        feedItems = [];
      }
      renderFeed();
    }
  };

  document.getElementById("refreshFeedBtn")?.addEventListener("click", () => loadFeedFromSupabase(true));
  loadFeedFromSupabase(false);

  // Submit recommendation (marks JSONB + real voice Storage URL) to Supabase
  document.getElementById("studioForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const rawNote = fText?.value.trim() || "";
    const hasMarks = marks.length > 0;
    const hasVoice = Boolean(recordedBlob);

    if (!rawNote && !hasMarks && !hasVoice) {
      toast("Circle something, record a voice note, or type a recommendation first.");
      fText?.focus();
      return;
    }

    const section = fSection?.value || "Hero";
    const area = document.getElementById("fArea")?.value || "Layout";
    const author = document.getElementById("fAuthor")?.value.trim() || "Anonymous";

    const recommendation =
      rawNote ||
      (hasVoice
        ? `Voice note on ${section} (${formatSecs(recordedDuration)})`
        : `Visual markup on ${section} (${marks.length} mark${marks.length > 1 ? "s" : ""})`);

    const compactMarks = marks.map((m) =>
      m.type === "pen"
        ? {
            type: "pen",
            color: m.color,
            points: m.points
              .filter((_, i) => i % 2 === 0 || i === m.points.length - 1)
              .map((p) => ({ x: +p.x.toFixed(3), y: +p.y.toFixed(3) }))
          }
        : m
    );

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = hasVoice ? "Uploading voice & saving..." : "Saving to Supabase...";
    }

    try {
      let voiceUrl = null;
      if (hasVoice && recordedBlob) {
        voiceUrl = await uploadVoiceToSupabase(recordedBlob, recordedMime);
      }

      const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}`, {
        method: "POST",
        headers: sbHeaders({
          "Content-Type": "application/json",
          Prefer: "return=representation"
        }),
        body: JSON.stringify({
          section,
          jump_id: currentJumpId,
          area,
          vibe: selectedVibe,
          recommendation,
          author,
          device: currentDevice,
          marks: compactMarks,
          voice_url: voiceUrl,
          voice_duration: recordedDuration
        })
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`Insert failed (${res.status}): ${errText}`);
      }

      const [savedRow] = await res.json();
      if (savedRow) {
        feedItems.unshift(savedRow);
        localStorage.setItem(LOCAL_FEED_KEY, JSON.stringify(feedItems));
        renderFeed();
      }

      // Reset form cleanly
      if (fText) fText.value = "";
      marks = [];
      redrawMarks();
      clearVoice();
      setMode(false);
      toast(voiceUrl ? "Saved marks & voice note to Supabase!" : "Saved to Supabase!");
    } catch (err) {
      console.error(err);
      toast("Could not save to Supabase — check connection and try again.");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send recommendation";
      }
    }
  });
})();
