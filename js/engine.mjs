// Generic interactive-lesson engine (single-lesson player).
// Adapted from the approved floorplanning-studio player pattern:
//  - audio.currentTime drives renderAt(time); no separate visual timer
//  - seek gestures keep prior play intent; explicit pause/hide/trial cancel it
//  - question clock: 10s no-action reveal, then 4s reading, then continue
//  - trial copies the current scene state; undo/reset touch the copy only
// Lesson-specific rendering, metrics and controls live in stage.mjs.

const CACHE = "mmm-3.1";

export function mountInteractive({ data, audioUrl, adapter, lang }) {
  const $ = (s) => document.querySelector(s);
  const languageKey=(new URLSearchParams(location.search).get("qa")==="1"?"qa:":"")+"lesson-lang:"+data.id;
  const state = { time: 0, trial: null, savedTime: null, trialSel: null, history: [] };

  const stage = $("#stage");
  const audio = new Audio(audioUrl);
  audio.id = "interactive-audio";
  audio.preload = "metadata";
  audio.hidden = true;
  $(".player").append(audio);

  let playing = false, raf = 0, epoch = 0, disposed = false, languageRequest = 0;
  let q = null, qKey = null, qTimer = 0, qLast = 0, lastQ = undefined;
  let captionOn = true;
  const asked = new Set(), answers = new Map();
  let seekController = null;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const ui = () => data.ui;
  const sceneAt = (t) => data.scenes.find((s) => t >= s.start && t < s.end) || data.scenes[data.scenes.length - 1];

  function stopQ() { clearInterval(qTimer); qTimer = 0; }

  function holdQ() {
    stopQ();
    const scene = sceneAt(state.time);
    if (!q && scene.question) { q = questionClock(); qKey = scene.key; }
    if (q) q.held = true;
    $("#countdown").textContent = ui().question.held;
  }

  function renderQuestion(scene) {
    const key = !state.trial && !state.exercise && scene.question && state.time >= scene.end - 0.06 ? scene.key : null;
    if (key === lastQ) return;
    lastQ = key;
    $("#question").hidden = !key;
    if (!key) {
      $("#choices").replaceChildren();
      $("#question-title").textContent = "";
      $("#answer").textContent = "";
      $("#countdown").textContent = "";
      return;
    }
    const item = scene.question;
    $("#question-title").textContent = item.prompt;
    $("#choices").replaceChildren();
    $("#answer").textContent = "";
    item.choices.forEach((text, index) => {
      const b = document.createElement("button");
      b.textContent = text;
      b.setAttribute("aria-pressed", String(answers.get(key) === index));
      if (answers.get(key) === index) b.dataset.answer = index === item.answer ? "correct" : "wrong";
      b.onclick = () => {
        const held = !!q?.held;
        pause();
        answers.set(key, index);
        asked.add(key);
        if (!q || qKey !== key) { q = questionClock(); qKey = key; }
        stopQ();
        if (held) { q.phase = "explanation"; q.left = 4; q.held = true; }
        else { revealQuestion(q); qLast = performance.now(); qTimer = setInterval(advanceQ, 200); }
        lastQ = undefined;
        render();
        $("#choices").children[index]?.focus({preventScroll:true});
      };
      $("#choices").append(b);
    });
    if (answers.has(key)) $("#answer").textContent = item.replies[answers.get(key)];
  }

  function render() {
    const focused = stage.contains(document.activeElement)
      ? document.activeElement.closest("[data-hit], [data-cell]") : null;
    const focusAttribute = focused?.hasAttribute("data-cell") ? "data-cell" : "data-hit";
    const focusKey = focused?.getAttribute(focusAttribute);
    const scene = sceneAt(state.time);
    state.qPhase = q && qKey === scene.key ? q.phase : null;
    state.qAnswered = answers.has(scene.key);
    stage.dataset.lesson = data.id;
    stage.dataset.lang = data.lang;
    stage.dataset.questionPhase = state.qPhase || "";
    stage.dataset.trial = String(!!state.trial);
    stage.dataset.scene = scene.key;
    stage.dataset.time = state.time.toFixed(3);
    stage.innerHTML = adapter.renderScene(scene, state.time, state, data);
    adapter.wireDynamic?.(stage, api, scene);
    const action = $("#stage-action");
    if (action) {
      const draggable = !!stage.querySelector('[data-hit="point"], [data-cell][role="button"]');
      action.hidden = !state.trial && scene.params?.allowTrial===false;
      action.textContent = state.trial ? ui().return : data.lang === "zh"
        ? (draggable ? "拖动或点此尝试" : "点此试一试")
        : (draggable ? "Drag or tap to try" : "Tap to try");
      action.dataset.mode = state.trial ? "trial" : "ready";
    }

    $("#clock").textContent = clock(state.time) + " / " + clock(data.duration);
    if (!seekController?.active) $("#seek").value = state.time;
    $("#play").textContent = playing ? ui().pause : qTimer ? ui().holdPlay : ui().play;
    $("#play").setAttribute("aria-label", $("#play").textContent);
    const cue = data.captions.find((c) => state.time >= c.start && state.time < c.end);
    $("#caption").textContent = state.trial || state.exercise ? "" : cue?.text ?? "";
    $("#caption").hidden = !captionOn;
    const noteEl = $("#stage-note");
    if (noteEl) noteEl.textContent = adapter.stageNote?.(scene, state, data) || "";

    $("#trial-banner").hidden = !state.trial;
    if (state.trial) {
      const at = clock(state.savedTime ?? state.time);
      $("#trial-description").textContent = data.lang === "zh" ? `讲解已停在 ${at}` : `Lecture paused at ${at}`;
    }
    const metrics = $("#metrics");
    metrics.textContent = state.trial ? adapter.reportTrial(state, scene, data) : ui().trialIdle;
    metrics.classList.toggle("bad", !!(state.trial && adapter.trialBad?.(state, scene)));

    if ($("#undo")) $("#undo").disabled = !state.history.length;
    for (const b of document.querySelectorAll("[data-chapter]")) {
      b.setAttribute("aria-current", String(Number(b.dataset.chapter) === scene.chapter));
    }
    adapter.syncBench?.(state, scene, data);
    if($("#start-trial"))$("#start-trial").disabled=!state.trial && scene.params?.allowTrial===false;
    renderQuestion(scene);
    if (focusKey != null) {
      stage.querySelector(`[${focusAttribute}="${focusKey}"]`)?.focus({ preventScroll: true });
    }
  }


  // ---- trial lifecycle (copy of the verified semantics) ----
  function beginTrial(scene, sel) {
    if(scene.params?.allowTrial===false && !state.trial)return;
    // Entering a trial always freezes the narration: audio, clock, question timers.
    holdQ();
    pause();
    state.exercise = false;
    if (!state.trial) {
      state.savedTime = state.time;
      state.trial = adapter.trialBaseline(scene, state, data);
      state.trialSel = adapter.defaultSel?.(scene, state) ?? null;
      state.history = [];
    }
    if (sel != null) state.trialSel = sel;
    lastQ = undefined;
    render();
  }
  function endTrial() {
    state.time = state.savedTime ?? state.time;
    audio.currentTime = state.time;
    state.trial = null; state.savedTime = null; state.trialSel = null; state.history = [];
    if ($("#bench-msg")) $("#bench-msg").textContent = "";
    lastQ = undefined;
    render();
  }
  function editTrial(f, {record = true} = {}) {
    if (!state.trial) return;
    if ($("#bench-msg")) $("#bench-msg").textContent = "";
    if (record) state.history.push(structuredClone(state.trial));
    f(state.trial);
    render();
  }
  function undoTrial() {
    if ($("#bench-msg")) $("#bench-msg").textContent = "";
    if (state.history.length) state.trial = state.history.pop();
    render();
  }
  function resetTrial() {
    if (!state.trial) return;
    if ($("#bench-msg")) $("#bench-msg").textContent = "";
    const scene = sceneAt(state.savedTime ?? state.time);
    state.trial = adapter.trialBaseline(scene, { time: state.savedTime ?? state.time }, data);
    state.history = [];
    render();
  }

  // ---- playback ----
  function pause({ keepSeek = false } = {}) {
    if (!keepSeek) seekController?.cancel();
    playing = false;
    epoch++;
    audio.pause();
    cancelAnimationFrame(raf); raf = 0;
    render();
  }
  function locate(t, { keepTrial = false } = {}) {
    holdQ(); q = null; qKey = null;
    state.time = Math.max(0, Math.min(data.duration, t));
    state.exercise = false;
    if (!keepTrial) { state.trial = null; state.savedTime = null; state.trialSel = null; state.history = []; }
    if ($("#bench-msg")) $("#bench-msg").textContent = "";
    audio.currentTime = state.time;
    for (const s of data.scenes) if (t < s.end) { asked.delete(s.key); answers.delete(s.key); }
    lastQ = undefined;
    $("#countdown").textContent = ui().question.seekNote;
    render();
  }
  function play() {
    seekController?.cancel();
    holdQ(); q = null; qKey = null;
    state.exercise = false;
    if (state.trial) endTrial();
    if (state.time >= data.duration - 0.015) {
      state.time = 0; asked.clear(); answers.clear();
    }
    audio.currentTime = state.time;
    audio.playbackRate = Number($("#speed").value);
    playing = true;
    const token = ++epoch;
    render();
    audio.play().then(() => {
      if (playing && token === epoch) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frameLoop); }
    }).catch(() => {
      if (token !== epoch) return;
      pause();
      $("#metrics").textContent = ui().playFail;
    });
  }
  function continueQ() {
    stopQ(); q = null; qKey = null;
    const scene = sceneAt(state.time);
    if (scene.question) { asked.add(scene.key); state.time = scene.end; audio.currentTime = scene.end; }
    play();
  }
  function advanceQ() {
    if (!q || q.held || state.trial || document.hidden) return;
    const now = performance.now();
    const action = advanceQuestion(q, (now - qLast) / 1000);
    qLast = now;
    if (action === "reveal") {
      const scene = data.scenes.find((s) => s.key === qKey);
      answers.set(scene.key, scene.question.answer);
      lastQ = undefined;
      render();
    }
    if (action === "continue") { continueQ(); return; }
    const qUi = ui().question;
    $("#countdown").textContent = q.phase === "thinking"
      ? `${Math.ceil(q.left)} ${qUi.thinking}`
      : `${qUi.explanationPrefix}${Math.ceil(q.left)}${qUi.explanationSuffix}`;
  }

  function tick() {
    if (!playing || disposed || seekController?.active) return;
    const next = Math.min(data.duration, audio.currentTime);
    const stop = data.scenes.find((s) => s.question && !asked.has(s.key) && state.time < s.end - 0.02 && next >= s.end - 0.02);
    state.time = stop ? stop.end - 0.02 : next;
    if (stop) {
      asked.add(stop.key);
      audio.currentTime = state.time;
      pause();
      q = questionClock(); qKey = stop.key; qLast = performance.now();
      stopQ();
      qTimer = setInterval(advanceQ, 200);
      advanceQ();
      render();
      return;
    }
    render();
    if (state.time >= data.duration - 0.015) { state.time = data.duration; pause(); return; }
  }
  const frameLoop = () => {
    if (!playing || disposed) return;
    tick();
    if (playing && !disposed) raf = requestAnimationFrame(frameLoop);
  };
  // The audio clock also drives rendering when rAF is throttled (occluded tab);
  // timeupdate fires only while audio actually plays, so paused states stay put.
  audio.addEventListener("timeupdate", () => {
    if (playing && !disposed && !seekController?.active) tick();
  });

  // ---- chapters / steps ----
  function jumpTo(t) {
    const resume = playing;
    pause();
    locate(t);
    if (resume) play();
  }

  function rebuildNav() {
    const chap = $("#chapters");
    chap.replaceChildren();
    for (const c of data.chapters) {
      const s = data.scenes.find((x) => x.chapter === c.id);
      if (!s) continue;
      const b = document.createElement("button");
      b.textContent = clock(s.start) + " " + c.id + ". " + c.title;
      b.dataset.chapter = c.id;
      b.onclick = () => jumpTo(s.start);
      chap.append(b);
    }
    const steps = $("#steps");
    if (steps) {
      steps.replaceChildren();
      for (const s of data.scenes) {
        const o = document.createElement("option");
        o.value = s.start;
        o.textContent = clock(s.start) + " " + s.title;
        steps.append(o);
      }
      steps.onchange = () => jumpTo(Number(steps.value));
    }
  }

  // ---- language switch: same scene key + in-scene fraction ----
  async function switchLang(lang) {
    const request = ++languageRequest;
    pause(); holdQ();
    let mod;
    try {
      try { mod = await import(`./data-${lang}.mjs?v=${CACHE}`); }
      catch { mod = await import(`./data-${lang}.mjs?v=${CACHE}-r`); }
    } catch {
      if (request === languageRequest && !disposed) $("#metrics").textContent = ui().playFail;
      return;
    }
    // A late import must not overwrite a more recent language choice. Read
    // the current state here so edits made while loading are also preserved.
    if (request !== languageRequest || disposed) return;
    const s = sceneAt(state.time);
    const frac = (state.time - s.start) / Math.max(0.001, s.end - s.start);
    const savedFrac = state.savedTime != null
      ? (state.savedTime - s.start) / Math.max(0.001, s.end - s.start) : null;
    const trial = state.trial;
    const benchMsg = $("#bench-msg");
    const messageKey = benchMsg && Object.keys(data.ui.inputs || {}).find(
      (key) => data.ui.inputs[key] === benchMsg.textContent && benchMsg.textContent
    );
    data = mod.default;
    audio.src = `media/${lang}.m4a?v=${data.audioSha256.slice(0, 10)}`;
    try { localStorage.setItem(languageKey, lang); } catch {}
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    for (const b of document.querySelectorAll("[data-lang]")) {
      b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
    }
    rebuildNav();
    adapter.applyI18n?.(data);
    if (benchMsg) benchMsg.textContent = messageKey ? data.ui.inputs[messageKey] || "" : "";
    $("#mute").textContent = audio.muted ? ui().unmute : ui().mute;
    $("#seek").max = data.duration;
    const s2 = data.scenes.find((x) => x.key === s.key) || data.scenes[0];
    state.time = s2.start + frac * (s2.end - s2.start);
    state.savedTime = savedFrac != null ? s2.start + savedFrac * (s2.end - s2.start) : null;
    state.trial = trial; // trial payload is language-independent
    // Scene keys match across languages: keep asked/answers and any live
    // question clock; only invalidate the render cache so the current
    // question rebuilds in the new language (reply text comes from data.ui).
    lastQ = undefined;
    audio.currentTime = state.time;
    render();
    if (q) $("#countdown").textContent = ui().question.held;
  }

  // ---- wiring ----
  const api = {
    get state() { return state; },
    get data() { return data; },
    get playing() { return playing; },
    sceneAt,
    beginTrial, endTrial, editTrial, undoTrial, resetTrial,
    pause, play, locate, continueQ, holdQ, render, switchLang,
  };

  $("#play").onclick = () => { if (qTimer) { holdQ(); pause(); } else playing ? pause() : play(); };
  seekController = bindSeek($("#seek"), { isPlaying: () => playing, pause: () => pause({ keepSeek: true }), seek: (t) => locate(t), play });
  $("#seek").max = data.duration;
  $("#speed").onchange = () => { audio.playbackRate = Number($("#speed").value); };
  $("#cc").onclick = () => {
    captionOn = !captionOn;
    $("#cc").setAttribute("aria-pressed", String(captionOn));
    render();
  };
  $("#mute").onclick = () => {
    audio.muted = !audio.muted;
    $("#mute").textContent = audio.muted ? ui().unmute : ui().mute;
  };
  $("#fullscreen").hidden = !document.fullscreenEnabled;
  $("#fullscreen").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await $(".player").requestFullscreen();
    } catch {
      $("#metrics").textContent = data.lang === "zh" ? "当前浏览器无法切换全屏。" : "Fullscreen is unavailable in this browser.";
    }
  };
  if ($("#continue")) $("#continue").onclick = continueQ;
  if ($("#hold")) $("#hold").onclick = () => { holdQ(); pause(); };
  if ($("#return")) $("#return").onclick = () => endTrial();
  if ($("#stage-action")) $("#stage-action").onclick = () => {
    if (state.trial) { endTrial(); return; }
    beginTrial(sceneAt(state.time));
    const target = state.trialSel != null
      ? stage.querySelector(`[data-cell="${state.trialSel}"]`)
      : stage.querySelector('[data-hit="point"]');
    target?.focus({ preventScroll: true });
  };
  if ($("#undo")) $("#undo").onclick = () => undoTrial();
  if ($("#reset")) $("#reset").onclick = () => resetTrial();
  if ($("#step-end")) $("#step-end").onclick = () => jumpTo(sceneAt(state.time).end - 0.05);

  for (const b of document.querySelectorAll("[data-lang]")) {
    b.onclick = () => switchLang(b.dataset.lang);
  }
  adapter.wire?.(api);

  const onHidden = () => { if (document.hidden) { holdQ(); pause(); } };
  document.addEventListener("visibilitychange", onHidden);

  audio.addEventListener("ended", () => {
    if (!seekController?.active && Number.isFinite(audio.duration) && Math.abs(audio.currentTime - audio.duration) < 0.1) {
      state.time = data.duration; pause();
    }
  });
  audio.addEventListener("error", () => { pause(); $("#metrics").textContent = ui().audioError; });

  // Playback watchdog: if audio claims playing but the clock stalls (observed
  // once as a transient in background tabs), nudge play() again. The clock
  // lives in a Worker: Worker timers are not throttled in background tabs.
  let stallCount = 0, lastSeen = -1;
  let stallWorker = null;
  try {
    stallWorker = new Worker(URL.createObjectURL(new Blob(["setInterval(function(){postMessage(0);},1000);"], { type: "text/javascript" })));
    stallWorker.onmessage = () => {
      if (!playing || disposed || audio.paused || seekController?.active) { stallCount = 0; lastSeen = audio.currentTime; return; }
      if (Math.abs(audio.currentTime - lastSeen) < 0.05) {
        if (++stallCount >= 3) {
          stallCount = 0;
          if (document.hidden) {
            // Occluded window: the media pipeline stalls intermittently and a
            // nudge may not recover it. Pause cleanly at the stall point; the
            // user resumes with play() when they come back.
            pause();
          } else {
            const here = audio.currentTime; // re-seek nudges the media pipeline
            audio.currentTime = here;
            audio.play().catch(() => {});
          }
        }
      } else stallCount = 0;
      lastSeen = audio.currentTime;
    };
  } catch { stallWorker = null; }

  const dispose = () => {
    if (stallWorker) stallWorker.terminate();
    seekController?.dispose();
    disposed = true; holdQ(); playing = false; epoch++;
    audio.pause(); cancelAnimationFrame(raf);
    document.removeEventListener("visibilitychange", onHidden);
  };
  window.addEventListener("pagehide", dispose, { once: true });
  window.addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });

  for (const b of document.querySelectorAll("[data-lang]")) {
    b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  }
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  rebuildNav();
  adapter.applyI18n?.(data);
  $("#play").disabled = false;
  render();
  return { pause, pauseForPractice: () => { holdQ(); pause(); }, dispose };
}

// Real thinking time is independent of audio playback speed.
export function questionClock() { return { phase: "thinking", left: 10, held: false }; }
export function advanceQuestion(q, seconds) {
  if (!q || q.held || q.phase === "done") return null;
  q.left = Math.max(0, q.left - seconds);
  if (q.left > 0) return null;
  if (q.phase === "thinking") { q.phase = "explanation"; q.left = 4; return "reveal"; }
  q.phase = "done";
  return "continue";
}
export function revealQuestion(q) { q.phase = "explanation"; q.left = 4; q.held = false; }

// A gesture temporarily pauses media while retaining the user's prior intent.
export function bindSeek(range, { isPlaying, pause, seek, play }) {
  let active = false, resume = false, pointer = null;
  const cancel = () => {
    if (pointer !== null && range.hasPointerCapture(pointer)) range.releasePointerCapture(pointer);
    pointer = null;
    active = false;
    resume = false;
  };
  function input() {
    const target = Number(range.value); // pause() may render and overwrite the slider
    if (!active) { resume = isPlaying(); active = true; pause(); }
    seek(target);
  }
  function commit() { if (!active) return; const intended = resume; cancel(); if (intended) play(); }
  function interrupted() { cancel(); pause(); }
  function move(event) {
    if (event.pointerId !== pointer) return;
    const {left, width} = range.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - left - 8) / (width - 16)));
    range.value = Number(range.min) + fraction * (Number(range.max) - Number(range.min));
    input();
  }
  function down(event) {
    if (pointer !== null || event.button !== 0) return;
    event.preventDefault();
    range.focus({preventScroll:true});
    pointer = event.pointerId;
    range.setPointerCapture(pointer);
    move(event);
  }
  function up(event) {
    if (event.pointerId !== pointer) return;
    move(event);
    commit();
  }
  range.addEventListener("input", input);
  range.addEventListener("change", commit);
  range.addEventListener("blur", commit);
  range.addEventListener("pointerdown", down);
  range.addEventListener("pointermove", move);
  range.addEventListener("pointerup", up);
  range.addEventListener("pointercancel", interrupted);
  return {
    cancel, get active() { return active; },
    dispose() {
      cancel();
      range.removeEventListener("input", input);
      range.removeEventListener("change", commit);
      range.removeEventListener("blur", commit);
      range.removeEventListener("pointerdown", down);
      range.removeEventListener("pointermove", move);
      range.removeEventListener("pointerup", up);
      range.removeEventListener("pointercancel", interrupted);
    },
  };
}
