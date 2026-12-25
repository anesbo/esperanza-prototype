(() => {
  "use strict";

  const SUPABASE_URL = "https://sbdwadeoucrawajqchyn.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNiZHdhZGVvdWNyYXdhanFjaHluIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNzA1MjAsImV4cCI6MjExMjg0NjUyMH0.PnEta2aO9TOy6Hh47P29V-1f_kP7uW0qnp85jD8DN_g";
  const TABLE_NAME = "design_suggestions";
  const VOICE_BUCKET = "design-voice-notes";

  const sbHeaders = (extra = {}) => ({
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...extra
  });

  // Elements
  const syncPill = document.getElementById("syncPill");
  const syncText = document.getElementById("syncText");
  const queueList = document.getElementById("queueList");
  const sectionFilter = document.getElementById("sectionFilter");
  const searchInput = document.getElementById("searchInput");
  const snackbar = document.getElementById("snackbar");
  const snackbarText = document.getElementById("snackbarText");

  const kpiTotal = document.getElementById("kpiTotal");
  const kpiPending = document.getElementById("kpiPending");
  const kpiApproved = document.getElementById("kpiApproved");
  const kpiDone = document.getElementById("kpiDone");
  const kpiVoice = document.getElementById("kpiVoice");

  // Inspector modal elements
  const inspectorModal = document.getElementById("inspectorModal");
  const inspectorTitle = document.getElementById("inspectorTitle");
  const inspectorMeta = document.getElementById("inspectorMeta");
  const inspectorDeviceBadge = document.getElementById("inspectorDeviceBadge");
  const inspectorStage = document.getElementById("inspectorStage");
  const inspectorShell = document.getElementById("inspectorShell");
  const inspectorFrame = document.getElementById("inspectorFrame");
  const inspectorCanvas = document.getElementById("inspectorCanvas");
  const inspectorCtx = inspectorCanvas?.getContext("2d");

  let allRows = [];
  let activeStatusFilter = "all";
  let currentInspectorMarks = [];
  let currentInspectorSection = "hero";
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
    }, 3400);
  };

  const formatDate = (iso) => {
    if (!iso) return "";
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const STATUS_LABELS = {
    pending: "Pending",
    approved: "Approved",
    done: "Implemented",
    rejected: "Rejected"
  };

  // =========================================================================
  // 1. Visual Mark Inspector Drawing Helper
  // =========================================================================
  const drawMarksOnInspector = () => {
    if (!inspectorCanvas || !inspectorCtx || !inspectorShell) return;
    const rect = inspectorShell.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    inspectorCanvas.width = Math.max(1, Math.round(rect.width * dpr));
    inspectorCanvas.height = Math.max(1, Math.round(rect.height * dpr));
    inspectorCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    inspectorCtx.clearRect(0, 0, rect.width, rect.height);

    const w = rect.width;
    const h = rect.height;

    currentInspectorMarks.forEach((m) => {
      inspectorCtx.save();
      inspectorCtx.strokeStyle = m.color || "#FF4D6D";
      inspectorCtx.fillStyle = m.color || "#FF4D6D";
      inspectorCtx.lineWidth = 3.2;
      inspectorCtx.lineCap = "round";
      inspectorCtx.lineJoin = "round";
      inspectorCtx.shadowColor = "rgba(0, 0, 0, 0.55)";
      inspectorCtx.shadowBlur = 6;

      if (m.type === "pen" && m.points && m.points.length > 1) {
        inspectorCtx.beginPath();
        inspectorCtx.moveTo(m.points[0].x * w, m.points[0].y * h);
        for (let i = 1; i < m.points.length; i++) {
          inspectorCtx.lineTo(m.points[i].x * w, m.points[i].y * h);
        }
        inspectorCtx.stroke();
      } else if (m.type === "box" && m.start && m.end) {
        const x = Math.min(m.start.x, m.end.x) * w;
        const y = Math.min(m.start.y, m.end.y) * h;
        const bw = Math.abs(m.end.x - m.start.x) * w;
        const bh = Math.abs(m.end.y - m.start.y) * h;
        inspectorCtx.fillStyle = `${m.color || "#FF4D6D"}22`;
        inspectorCtx.fillRect(x, y, bw, bh);
        inspectorCtx.strokeRect(x, y, bw, bh);
      } else if (m.type === "arrow" && m.start && m.end) {
        const x1 = m.start.x * w;
        const y1 = m.start.y * h;
        const x2 = m.end.x * w;
        const y2 = m.end.y * h;
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const len = 14;
        inspectorCtx.beginPath();
        inspectorCtx.moveTo(x1, y1);
        inspectorCtx.lineTo(x2, y2);
        inspectorCtx.stroke();
        inspectorCtx.beginPath();
        inspectorCtx.moveTo(x2, y2);
        inspectorCtx.lineTo(x2 - len * Math.cos(ang - Math.PI / 6), y2 - len * Math.sin(ang - Math.PI / 6));
        inspectorCtx.moveTo(x2, y2);
        inspectorCtx.lineTo(x2 - len * Math.cos(ang + Math.PI / 6), y2 - len * Math.sin(ang + Math.PI / 6));
        inspectorCtx.stroke();
      } else if (m.type === "pin" && m.point) {
        const px = m.point.x * w;
        const py = m.point.y * h;
        inspectorCtx.beginPath();
        inspectorCtx.arc(px, py, 14, 0, Math.PI * 2);
        inspectorCtx.fill();
        inspectorCtx.lineWidth = 2;
        inspectorCtx.strokeStyle = "#090204";
        inspectorCtx.stroke();
        inspectorCtx.shadowBlur = 0;
        inspectorCtx.fillStyle = "#090204";
        inspectorCtx.font = "700 12px 'Space Grotesk', sans-serif";
        inspectorCtx.textAlign = "center";
        inspectorCtx.textBaseline = "middle";
        inspectorCtx.fillText(String(m.num || 1), px, py + 0.5);
      }
      inspectorCtx.restore();
    });
  };

  const setInspectorDevice = (dev) => {
    const valid = ["desktop", "tablet", "mobile"].includes(dev) ? dev : "desktop";
    inspectorShell?.setAttribute("data-device", valid);
    inspectorStage?.classList.toggle("is-framed", valid !== "desktop");
    document.querySelectorAll("[data-inspector-device]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-inspector-device") === valid);
    });
    setTimeout(drawMarksOnInspector, 260);
  };

  inspectorFrame?.addEventListener("load", () => {
    if (!inspectorModal?.classList.contains("is-open")) return;
    inspectorFrame.contentWindow?.postMessage(
      { type: "esperanza-jump", sectionId: currentInspectorSection, instant: true },
      "*"
    );
    setTimeout(drawMarksOnInspector, 180);
  });

  document.querySelectorAll("[data-inspector-device]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setInspectorDevice(btn.getAttribute("data-inspector-device"));
      inspectorFrame?.contentWindow?.postMessage(
        { type: "esperanza-jump", sectionId: currentInspectorSection, instant: true },
        "*"
      );
    });
  });

  const openInspector = (item) => {
    const dev = ["desktop", "tablet", "mobile"].includes(item.device) ? item.device : "desktop";
    const devLabel = dev === "desktop" ? "Full screen (Desktop)" : dev === "tablet" ? "Tablet" : "Mobile";
    currentInspectorMarks = Array.isArray(item.marks) ? item.marks : [];
    currentInspectorSection = item.jump_id || "hero";

    if (inspectorTitle) inspectorTitle.textContent = `${item.section} — ${currentInspectorMarks.length} visual mark(s)`;
    if (inspectorDeviceBadge) inspectorDeviceBadge.textContent = `Suggested on ${devLabel}`;
    if (inspectorMeta) inspectorMeta.textContent = `${item.recommendation} · By ${item.author || "Anonymous"}`;

    setInspectorDevice(dev);

    if (inspectorFrame) {
      inspectorFrame.src = `./index.html?review=1#${encodeURIComponent(currentInspectorSection)}`;
    }
    inspectorModal?.classList.add("is-open");
    inspectorModal?.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setTimeout(drawMarksOnInspector, 280);
  };

  const closeInspector = () => {
    inspectorModal?.classList.remove("is-open");
    inspectorModal?.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (inspectorFrame) inspectorFrame.src = "about:blank";
  };

  document.querySelectorAll("[data-close-inspector]").forEach((el) => {
    el.addEventListener("click", closeInspector);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeInspector();
  });
  window.addEventListener("resize", () => {
    if (inspectorModal?.classList.contains("is-open")) drawMarksOnInspector();
  });

  // =========================================================================
  // 2. Supabase CRUD Actions (Fetch, Update Status, Delete Row + Voice File)
  // =========================================================================
  const updateKPIs = () => {
    const counts = { total: allRows.length, pending: 0, approved: 0, done: 0, voice: 0 };
    allRows.forEach((r) => {
      const st = r.status || "pending";
      if (st === "pending") counts.pending += 1;
      if (st === "approved") counts.approved += 1;
      if (st === "done") counts.done += 1;
      if (r.voice_url) counts.voice += 1;
    });
    if (kpiTotal) kpiTotal.textContent = String(counts.total);
    if (kpiPending) kpiPending.textContent = String(counts.pending);
    if (kpiApproved) kpiApproved.textContent = String(counts.approved);
    if (kpiDone) kpiDone.textContent = String(counts.done);
    if (kpiVoice) kpiVoice.textContent = String(counts.voice);
  };

  const updateRowStatus = async (id, nextStatus, btnEl) => {
    const row = allRows.find((r) => r.id === id);
    const prevStatus = row ? row.status : "pending";

    // Optimistic instant UI feedback (Doherty threshold < 100ms)
    if (row) {
      row.status = nextStatus;
      updateKPIs();
      renderQueue();
    }
    if (btnEl) btnEl.disabled = true;

    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: sbHeaders({
          "Content-Type": "application/json",
          Prefer: "return=representation"
        }),
        body: JSON.stringify({ status: nextStatus })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast(`Marked as ${STATUS_LABELS[nextStatus] || nextStatus}.`);
    } catch {
      // Rollback cleanly if network/DB fails
      if (row) {
        row.status = prevStatus;
        updateKPIs();
        renderQueue();
      }
      toast("Failed to update status in Supabase.");
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  };

  const deleteRow = async (item, btnEl) => {
    if (btnEl) btnEl.disabled = true;
    try {
      // Remove voice audio file from Supabase Storage first if present
      if (item.voice_url && item.voice_url.includes(`/object/public/${VOICE_BUCKET}/`)) {
        const fileName = item.voice_url.split(`/object/public/${VOICE_BUCKET}/`)[1];
        if (fileName) {
          await fetch(`${SUPABASE_URL}/storage/v1/object/${VOICE_BUCKET}/${fileName}`, {
            method: "DELETE",
            headers: sbHeaders()
          }).catch(() => {});
        }
      }

      const res = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}?id=eq.${encodeURIComponent(item.id)}`, {
        method: "DELETE",
        headers: sbHeaders()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      allRows = allRows.filter((r) => r.id !== item.id);
      updateKPIs();
      renderQueue();
      toast("Recommendation deleted permanently.");
    } catch {
      toast("Could not delete row from Supabase.");
      if (btnEl) btnEl.disabled = false;
    }
  };

  // =========================================================================
  // 3. Render Queue
  // =========================================================================
  const renderQueue = () => {
    if (!queueList) return;
    const secVal = sectionFilter?.value || "all";
    const query = (searchInput?.value || "").trim().toLowerCase();

    const filtered = allRows.filter((item) => {
      const st = item.status || "pending";
      if (activeStatusFilter !== "all" && st !== activeStatusFilter) return false;
      if (secVal !== "all" && item.section !== secVal) return false;
      if (query) {
        const hay = `${item.recommendation} ${item.author} ${item.section} ${item.area} ${item.vibe}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      queueList.innerHTML = '<div class="empty-state">No feedback matches the current filter.</div>';
      return;
    }

    queueList.innerHTML = "";
    filtered.forEach((item) => {
      const status = item.status || "pending";
      const marksArr = Array.isArray(item.marks) ? item.marks : [];

      const card = document.createElement("article");
      card.className = "item-card";

      // Top metadata row
      const top = document.createElement("div");
      top.className = "item-top";

      const badges = document.createElement("div");
      badges.className = "item-badges";

      const addBadge = (text, cls = "") => {
        const s = document.createElement("span");
        s.className = `badge ${cls}`.trim();
        s.textContent = text;
        badges.appendChild(s);
      };

      addBadge(STATUS_LABELS[status] || status, `badge-${status}`);
      addBadge(item.section || "Hero", "badge-section");
      addBadge(item.area || "Layout");
      if (item.vibe) addBadge(item.vibe);
      if (item.device) addBadge(item.device);

      const time = document.createElement("span");
      time.className = "item-time";
      time.textContent = formatDate(item.created_at);

      top.append(badges, time);

      // Recommendation text
      const body = document.createElement("p");
      body.className = "item-body";
      body.textContent = item.recommendation;

      card.append(top, body);

      // Media row (Voice audio player & Visual Marks Inspector button)
      if (item.voice_url || marksArr.length) {
        const media = document.createElement("div");
        media.className = "item-media";

        if (item.voice_url) {
          const audioWrap = document.createElement("div");
          audioWrap.className = "item-audio-wrap";
          const audio = document.createElement("audio");
          audio.controls = true;
          audio.preload = "metadata";
          audio.src = item.voice_url;
          const dl = document.createElement("a");
          dl.href = item.voice_url;
          dl.target = "_blank";
          dl.rel = "noopener";
          dl.className = "act-btn";
          dl.textContent = "Download audio";
          audioWrap.append(audio, dl);
          media.appendChild(audioWrap);
        }

        if (marksArr.length) {
          const inspectBtn = document.createElement("button");
          inspectBtn.type = "button";
          inspectBtn.className = "btn btn-secondary";
          inspectBtn.textContent = `Inspect ${marksArr.length} visual mark${marksArr.length > 1 ? "s" : ""}`;
          inspectBtn.addEventListener("click", () => openInspector(item));
          media.appendChild(inspectBtn);
        }

        card.appendChild(media);
      }

      // Footer: Author + Action Buttons
      const footer = document.createElement("div");
      footer.className = "item-footer";

      const author = document.createElement("span");
      author.className = "item-author";
      author.textContent = `Submitted by ${item.author && item.author !== "Anonymous" ? item.author : "Anonymous member"}`;

      const actions = document.createElement("div");
      actions.className = "item-actions";

      const makeBtn = (label, cls, onClick) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `act-btn ${cls}`;
        b.textContent = label;
        b.addEventListener("click", () => onClick(b));
        return b;
      };

      actions.append(
        makeBtn("Approve", `act-approve ${status === "approved" ? "is-current" : ""}`, (b) => updateRowStatus(item.id, "approved", b)),
        makeBtn("Mark done", `act-done ${status === "done" ? "is-current" : ""}`, (b) => updateRowStatus(item.id, "done", b)),
        makeBtn("Reject", `act-reject ${status === "rejected" ? "is-current" : ""}`, (b) => updateRowStatus(item.id, "rejected", b))
      );

      if (status !== "pending") {
        actions.append(
          makeBtn("Reset pending", "", (b) => updateRowStatus(item.id, "pending", b))
        );
      }

      actions.append(
        makeBtn("Delete", "act-delete", (b) => deleteRow(item, b))
      );

      footer.append(author, actions);
      card.appendChild(footer);
      queueList.appendChild(card);
    });
  };

  // =========================================================================
  // 4. Load Data & Wire Controls
  // =========================================================================
  const loadRows = async (notify = false) => {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/${TABLE_NAME}?select=*&order=created_at.desc&limit=200`,
        { method: "GET", headers: sbHeaders() }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      allRows = await res.json();
      syncPill?.classList.add("is-online");
      if (syncText) syncText.textContent = "Supabase live";
      updateKPIs();
      renderQueue();
      if (notify) toast(`Loaded ${allRows.length} recommendation(s).`);
    } catch {
      syncPill?.classList.remove("is-online");
      if (syncText) syncText.textContent = "Connection error";
      if (queueList) queueList.innerHTML = '<div class="empty-state">Could not connect to Supabase. Click Refresh to retry.</div>';
    }
  };

  document.querySelectorAll(".status-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      activeStatusFilter = tab.getAttribute("data-status") || "all";
      document.querySelectorAll(".status-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      renderQueue();
    });
  });

  sectionFilter?.addEventListener("change", renderQueue);
  searchInput?.addEventListener("input", renderQueue);
  document.getElementById("refreshBtn")?.addEventListener("click", () => loadRows(true));

  document.getElementById("copyApprovedBtn")?.addEventListener("click", async () => {
    const approved = allRows.filter((r) => r.status === "approved");
    if (!approved.length) {
      toast("No approved suggestions to copy yet.");
      return;
    }
    const md = approved
      .map((r, i) => `${i + 1}. **[${r.section} · ${r.area}]** ${r.recommendation} _(${r.author})_`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(md);
      toast(`Copied ${approved.length} approved suggestion(s).`);
    } catch {
      toast("Clipboard unavailable in this context.");
    }
  });

  loadRows(false);
})();
