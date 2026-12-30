/**
 * Orchestrates:
 *   - Page 1: Aurora -> Red/Gold Gift Box interaction & burst transition
 *   - Page 2: Faithful 3D point-cloud Christmas Tree with controls & scroll cue
 *   - Page 3: Center Note + Left & Right interactive Polaroid photo frames
 */
(function () {
  const cfg = window.CHRISTMAS_CONFIG;
  const { GlyphGrid, CW, CH } = window.GlyphEngine;
  const { IntroAuroraGiftScene, ChristmasTreeScene } = window.ChristmasScenes;

  const STORAGE_KEY_PHOTOS = "christmas_gift_polaroids_v1";
  const STORAGE_KEY_CAPTIONS = "christmas_gift_captions_v1";

  // DOM references
  const introStage = document.getElementById("intro-stage");
  const introCanvas = document.getElementById("intro-canvas");
  const giftHitbox = document.getElementById("gift-hitbox");
  const giftHint = document.getElementById("gift-hint");
  const skipIntroBtn = document.getElementById("skip-intro-btn");

  const giftContent = document.getElementById("gift-content");
  const treeStage = document.getElementById("tree-stage");
  const treeCanvas = document.getElementById("tree-canvas");
  const treeGoldToggle = document.getElementById("tree-gold-toggle");
  const treeCaption = document.getElementById("tree-caption");
  const scrollCue = document.getElementById("scroll-down-cue");
  const scrollHintText = document.getElementById("scroll-hint-text");

  const btnBackGift = document.getElementById("btn-back-gift");
  const btnReplayTree = document.getElementById("btn-replay-tree");
  const btnPauseTree = document.getElementById("btn-pause-tree");
  const btnMusic = document.getElementById("btn-music");

  const memoriesStage = document.getElementById("memories-stage");
  const snowOverlay = document.getElementById("snow-overlay");
  const fileInput = document.getElementById("polaroid-file-input");

  const music = new Audio(cfg.music?.src || "");
  music.loop = cfg.music?.loop !== false;
  music.volume = cfg.music?.volume ?? 0.55;
  music.preload = "auto";
  let musicStarted = false;

  // Apply text config
  document.title = cfg.pageTitle || document.title;
  giftHint.textContent = cfg.giftHint || "Klik kotak kado untuk membuka ✦";
  treeCaption.textContent = cfg.treeCaption || "Merry Christmas ✦";
  scrollHintText.textContent = cfg.scrollHint || "Gulir ke bawah untuk melihat catatan";

  // Helper: compute crisp cell grid matching christmas_tree.py aspect feel
  function computeGridSize(vw, vh, targetRows) {
    const aspect = vw / Math.max(1, vh);
    const rows = Math.max(76, Math.min(122, targetRows));
    // Each cell is CW x CH (5 x 7 px), so cols = rows * (CH/CW) * aspect
    let cols = Math.round(rows * (CH / CW) * aspect);
    cols = Math.max(82, Math.min(250, cols));
    return { cols, rows };
  }

  function initialTargetRows() {
    if (window.innerWidth < 640) return 92;
    return 112;
  }

  // Build glyph grids & scenes
  const gSize = computeGridSize(window.innerWidth, window.innerHeight, initialTargetRows());
  const introGrid = new GlyphGrid(introCanvas, gSize.cols, gSize.rows);
  const treeGrid = new GlyphGrid(treeCanvas, gSize.cols, gSize.rows);

  const introScene = new IntroAuroraGiftScene();
  const treeScene = new ChristmasTreeScene();

  let activeMode = "intro"; // "intro" | "opening" | "tree"
  let treeVisible = true;
  let memoriesVisible = false;
  let lastTime = performance.now();

  function handleResize() {
    const size = computeGridSize(window.innerWidth, window.innerHeight, initialTargetRows());
    if (size.cols !== introGrid.cols || size.rows !== introGrid.rows) {
      introGrid.resize(size.cols, size.rows);
      treeGrid.resize(size.cols, size.rows);
    }
    resizeSnowOverlay();
  }

  window.addEventListener("resize", handleResize);

  function playMusic() {
    if (!music.src) return;
    music.play().then(() => {
      musicStarted = true;
      btnMusic.textContent = "🔊 Lagu";
      btnMusic.setAttribute("aria-pressed", "true");
    }).catch(() => {
      musicStarted = false;
      btnMusic.textContent = "▶ Lagu";
      btnMusic.setAttribute("aria-pressed", "false");
    });
  }

  /* ======================================================================
   *  Page 1 <-> Page 2 Interactions
   * ====================================================================== */
  function openGift() {
    if (activeMode !== "intro") return;
    if (!introScene.triggerOpen()) return;
    activeMode = "opening";
    playMusic();
    giftHitbox.disabled = true;
    giftHitbox.classList.remove("is-ready");
    giftHint.textContent = cfg.giftOpeningLabel || "Membuka kado...";
    giftHint.classList.add("is-visible");
  }

  function enterTreeStage() {
    activeMode = "tree";
    treeScene.reset();
    treeScene.paused = false;
    btnPauseTree.textContent = "❚❚ Pause";
    playMusic();

    // Unlock scroll and show main content
    document.body.classList.remove("locked");
    giftContent.setAttribute("aria-hidden", "false");
    giftContent.classList.add("is-active");
    introStage.classList.add("is-hidden");
    window.scrollTo({ top: 0, behavior: "instant" });
    scrollCue.classList.remove("is-visible");
  }

  function returnToGift() {
    activeMode = "intro";
    music.pause();
    musicStarted = false;
    btnMusic.textContent = "♪ Lagu";
    btnMusic.setAttribute("aria-pressed", "false");
    introScene.reset();
    giftHint.textContent = cfg.giftHint || "Klik kotak kado untuk membuka ✦";
    giftHint.classList.remove("is-visible");
    giftHitbox.disabled = true;
    giftHitbox.classList.remove("is-ready");

    introStage.classList.remove("is-hidden");
    giftContent.classList.remove("is-active");
    giftContent.setAttribute("aria-hidden", "true");
    document.body.classList.add("locked");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  giftHitbox.addEventListener("mouseenter", () => {
    introScene.hovered = true;
  });
  giftHitbox.addEventListener("mouseleave", () => {
    introScene.hovered = false;
  });
  giftHitbox.addEventListener("click", openGift);

  // Also allow clicking anywhere on intro stage once gift is ready (convenient on mobile)
  introStage.addEventListener("click", (e) => {
    if (e.target === skipIntroBtn || e.target === giftHitbox) return;
    if (activeMode === "intro" && introScene.readyToOpen) {
      openGift();
    }
  });

  skipIntroBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    introScene.reset();
    giftHint.textContent = cfg.giftHint || "Klik kotak kado untuk membuka ✦";
    giftHint.classList.remove("is-visible");
    giftHitbox.disabled = true;
    giftHitbox.classList.remove("is-ready");
  });

  btnBackGift.addEventListener("click", returnToGift);
  btnReplayTree.addEventListener("click", () => {
    treeScene.reset();
    scrollCue.classList.remove("is-visible");
  });
  btnPauseTree.addEventListener("click", () => {
    treeScene.paused = !treeScene.paused;
    btnPauseTree.textContent = treeScene.paused ? "▶ Play" : "❚❚ Pause";
  });

  btnMusic.addEventListener("click", () => {
    if (!music.paused) {
      music.pause();
      musicStarted = false;
      btnMusic.textContent = "▶ Lagu";
      btnMusic.setAttribute("aria-pressed", "false");
    } else {
      playMusic();
    }
  });

  treeGoldToggle.addEventListener("click", () => {
    treeScene.goldMode = !treeScene.goldMode;
    treeStage.classList.toggle("is-gold", treeScene.goldMode);
    treeGoldToggle.setAttribute("aria-pressed", String(treeScene.goldMode));
    treeGoldToggle.setAttribute(
      "aria-label",
      treeScene.goldMode
        ? "Kembalikan warna asli pohon Natal"
        : "Buat pohon Natal berwarna emas dan bercahaya"
    );
    treeGoldToggle.title = treeScene.goldMode
      ? "Klik lagi untuk mengembalikan warna asli"
      : "Klik pohon untuk membuatnya berkilau";
  });

  // Keyboard shortcuts matching original repo
  window.addEventListener("keydown", (e) => {
    // Ignore shortcuts while editing a Polaroid caption
    if (document.activeElement && document.activeElement.isContentEditable) return;

    if (activeMode === "intro") {
      if ((e.key === "Enter" || e.key === " ") && introScene.readyToOpen) {
        e.preventDefault();
        openGift();
      } else if (e.key.toLowerCase() === "r") {
        introScene.reset();
        giftHint.classList.remove("is-visible");
        giftHitbox.disabled = true;
        giftHitbox.classList.remove("is-ready");
      }
      return;
    }

    if (activeMode === "tree") {
      if (e.key === " ") {
        e.preventDefault();
        treeScene.paused = !treeScene.paused;
        btnPauseTree.textContent = treeScene.paused ? "▶ Play" : "❚❚ Pause";
      } else if (e.key.toLowerCase() === "r") {
        treeScene.reset();
        scrollCue.classList.remove("is-visible");
      }
    }
  });

  /* ======================================================================
   *  Page 3: Populate Note Card & Interactive Polaroid Photo Frames
   * ====================================================================== */
  function populateNote() {
    const note = cfg.note || {};
    document.getElementById("note-eyebrow").textContent = note.eyebrow || "";
    document.getElementById("note-title").textContent = note.title || "";
    document.getElementById("note-date").textContent = note.date || "";
    document.getElementById("note-greeting").textContent = note.greeting || "";
    document.getElementById("note-closing").textContent = note.closing || "";
    document.getElementById("note-signature").textContent = note.signature || "";

    const container = document.getElementById("note-paragraphs");
    container.innerHTML = "";
    (note.paragraphs || []).forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      container.appendChild(p);
    });
  }

  function loadJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "{}");
    } catch {
      return {};
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage quota full or blocked — ignore gracefully
    }
  }

  const savedPhotos = loadJson(STORAGE_KEY_PHOTOS);
  const savedCaptions = loadJson(STORAGE_KEY_CAPTIONS);
  let activeUploadTargetId = null;

  function compressImageToDataUrl(file, maxSize, callback) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const off = document.createElement("canvas");
        off.width = w;
        off.height = h;
        const ctx = off.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        callback(off.toDataURL("image/jpeg", 0.84));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function updatePolaroidView(card, slot, clearBtn, src) {
    const existingImg = slot.querySelector("img");
    const placeholder = slot.querySelector(".polaroid-placeholder");

    if (src) {
      if (existingImg) {
        existingImg.src = src;
      } else {
        const img = document.createElement("img");
        img.src = src;
        img.alt = card.querySelector(".polaroid-caption").textContent || "Foto polaroid";
        img.onerror = () => {
          img.remove();
          card.classList.remove("has-photo");
          if (placeholder) placeholder.style.display = "flex";
        };
        slot.appendChild(img);
      }
      if (placeholder) placeholder.style.display = "none";
      card.classList.add("has-photo");
    } else {
      if (existingImg) existingImg.remove();
      if (placeholder) placeholder.style.display = "flex";
      card.classList.remove("has-photo");
    }
    if (clearBtn) {
      clearBtn.title = "Hapus foto";
    }
  }

  function createPolaroidCard(item, index) {
    const card = document.createElement("figure");
    card.className = "polaroid reveal";
    card.dataset.polaroidId = item.id;
    card.style.setProperty("--rot", `${item.rotate || 0}deg`);
    card.style.setProperty("--tape-color", item.tapeColor || "rgba(255, 224, 130, 0.52)");
    card.style.transitionDelay = `${index * 110}ms`;

    const tape = document.createElement("div");
    tape.className = "polaroid-tape";
    tape.setAttribute("aria-hidden", "true");
    card.appendChild(tape);

    const slot = document.createElement("div");
    slot.className = "polaroid-photo-slot";

    const placeholder = document.createElement("div");
    placeholder.className = "polaroid-placeholder";
    placeholder.innerHTML =
      `<span class="polaroid-placeholder-icon" aria-hidden="true">✦</span>` +
      `<span class="polaroid-placeholder-text">Taruh foto di sini</span>` +
      `<span class="polaroid-placeholder-sub">Klik atau seret gambar</span>`;
    slot.appendChild(placeholder);

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "polaroid-clear-btn";
    clearBtn.textContent = "×";
    clearBtn.setAttribute("aria-label", "Hapus foto");
    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      delete savedPhotos[item.id];
      saveJson(STORAGE_KEY_PHOTOS, savedPhotos);
      updatePolaroidView(card, slot, clearBtn, "");
    });
    slot.appendChild(clearBtn);

    card.appendChild(slot);

    const caption = document.createElement("figcaption");
    caption.className = "polaroid-caption";
    caption.contentEditable = "true";
    caption.spellcheck = false;
    caption.textContent = savedCaptions[item.id] !== undefined ? savedCaptions[item.id] : (item.caption || "");
    caption.addEventListener("click", (e) => e.stopPropagation());
    caption.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        caption.blur();
      }
    });
    caption.addEventListener("blur", () => {
      savedCaptions[item.id] = caption.textContent.trim();
      saveJson(STORAGE_KEY_CAPTIONS, savedCaptions);
    });
    card.appendChild(caption);

    // Load initial photo (localStorage takes precedence over config.js src)
    const initialSrc = savedPhotos[item.id] || item.src || "";
    updatePolaroidView(card, slot, clearBtn, initialSrc);

    // Click polaroid frame to pick a photo
    card.addEventListener("click", () => {
      activeUploadTargetId = item.id;
      fileInput.value = "";
      fileInput.click();
    });

    // Drag-and-drop image support
    card.addEventListener("dragover", (e) => {
      e.preventDefault();
      card.classList.add("is-dragover");
    });
    card.addEventListener("dragleave", () => {
      card.classList.remove("is-dragover");
    });
    card.addEventListener("drop", (e) => {
      e.preventDefault();
      card.classList.remove("is-dragover");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file || !file.type.startsWith("image/")) return;
      compressImageToDataUrl(file, 960, (dataUrl) => {
        savedPhotos[item.id] = dataUrl;
        saveJson(STORAGE_KEY_PHOTOS, savedPhotos);
        updatePolaroidView(card, slot, clearBtn, dataUrl);
      });
    });

    return card;
  }

  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file || !activeUploadTargetId) return;
    const id = activeUploadTargetId;
    compressImageToDataUrl(file, 960, (dataUrl) => {
      savedPhotos[id] = dataUrl;
      saveJson(STORAGE_KEY_PHOTOS, savedPhotos);
      const card = document.querySelector(`.polaroid[data-polaroid-id="${id}"]`);
      if (card) {
        updatePolaroidView(
          card,
          card.querySelector(".polaroid-photo-slot"),
          card.querySelector(".polaroid-clear-btn"),
          dataUrl
        );
      }
    });
  });

  function populatePolaroids() {
    const leftCol = document.getElementById("polaroid-left");
    const rightCol = document.getElementById("polaroid-right");
    leftCol.innerHTML = "";
    rightCol.innerHTML = "";

    const pCfg = cfg.polaroids || {};
    (pCfg.left || []).forEach((item, idx) => leftCol.appendChild(createPolaroidCard(item, idx)));
    (pCfg.right || []).forEach((item, idx) => rightCol.appendChild(createPolaroidCard(item, idx + 2)));
  }

  populateNote();
  populatePolaroids();

  /* ======================================================================
   *  Ambient Falling Snow Canvas for Page 3 (Note + Polaroids)
   * ====================================================================== */
  const snowCtx = snowOverlay.getContext("2d");
  const flakes = [];
  for (let i = 0; i < 85; i++) {
    flakes.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.9 + Math.random() * 2.1,
      vy: 0.025 + Math.random() * 0.045,
      drift: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.55
    });
  }

  function resizeSnowOverlay() {
    const rect = memoriesStage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    snowOverlay.width = Math.max(1, Math.floor(rect.width * dpr));
    snowOverlay.height = Math.max(1, Math.floor(rect.height * dpr));
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeSnowOverlay();

  function renderSnowOverlay(dt, timeSec) {
    const rect = memoriesStage.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w <= 0 || h <= 0) return;

    snowCtx.clearRect(0, 0, w, h);
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy * dt;
      f.x += Math.sin(timeSec * 0.7 + f.drift) * 0.008 * dt;
      if (f.y > 1.03) {
        f.y = -0.03;
        f.x = Math.random();
      }
      if (f.x < -0.02) f.x = 1.02;
      if (f.x > 1.02) f.x = -0.02;
      snowCtx.fillStyle = `rgba(240, 248, 255, ${f.alpha})`;
      snowCtx.fillRect(f.x * w, f.y * h, f.r, f.r);
    }
  }

  /* ======================================================================
   *  IntersectionObservers for Performance & Scroll Reveal
   * ====================================================================== */
  const stageObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.target === treeStage) treeVisible = entry.isIntersecting;
        if (entry.target === memoriesStage) {
          memoriesVisible = entry.isIntersecting;
          if (entry.isIntersecting) resizeSnowOverlay();
        }
      }
    },
    { threshold: 0.05 }
  );
  stageObserver.observe(treeStage);
  stageObserver.observe(memoriesStage);

  const revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.14 }
  );
  document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

  /* ======================================================================
   *  Main Animation Loop (30-60 fps smooth)
   * ====================================================================== */
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (activeMode === "intro" || activeMode === "opening") {
      introScene.update(dt);
      introScene.render(introGrid);

      if (activeMode === "intro" && introScene.readyToOpen && giftHitbox.disabled) {
        giftHitbox.disabled = false;
        giftHitbox.classList.add("is-ready");
        giftHint.classList.add("is-visible");
      }

      if (activeMode === "opening" && introScene.openT >= 1.15) {
        enterTreeStage();
      }
    } else if (activeMode === "tree") {
      if (treeVisible) {
        treeScene.update(dt);
        treeScene.render(treeGrid);
        if (treeScene.t >= 3.2 && !scrollCue.classList.contains("is-visible")) {
          scrollCue.classList.add("is-visible");
        }
      }
      if (memoriesVisible) {
        renderSnowOverlay(dt, now / 1000);
      }
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
