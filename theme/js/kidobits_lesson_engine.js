/**
 * Kidobits Shared Lesson Engine (v1.0)
 * Centralizes Mobile Web Speech API unlock, Teacher Emma TTS with smart watchdog,
 * chunked Thai TTS, stabilized Auto-Mic SpeechRecognition, and Lock/Wallet/ERP sync.
 */
(function (global) {
  'use strict';

  const HOMOPHONES = {
    a: ['a', 'uh', 'ah', 'eh', 'hey'],
    b: ['b', 'be', 'bee', 'buh'],
    c: ['c', 'see', 'sea', 'kuh', 'suh'],
    d: ['d', 'dee', 'duh'],
    e: ['e', 'eh', 'ee'],
    f: ['f', 'ef', 'fuh'],
    g: ['g', 'gee', 'guh', 'juh'],
    h: ['h', 'aitch', 'huh'],
    i: ['i', 'eye', 'ih', 'ee'],
    j: ['j', 'jay', 'juh'],
    k: ['k', 'kay', 'okay', 'kuh'],
    l: ['l', 'el', 'luh', 'ull'],
    m: ['m', 'em', 'muh', 'umm'],
    n: ['n', 'en', 'nuh'],
    o: ['o', 'oh', 'aw', 'ah'],
    p: ['p', 'pee', 'pea', 'puh'],
    q: ['q', 'cue', 'queue', 'kwuh'],
    r: ['r', 'are', 'our', 'ruh', 'er'],
    s: ['s', 'es', 'suh'],
    t: ['t', 'tea', 'tee', 'tuh'],
    u: ['u', 'you', 'uh', 'oo'],
    v: ['v', 'vee', 'vuh'],
    w: ['w', 'double u', 'wuh'],
    x: ['x', 'ex', 'ks'],
    y: ['y', 'why', 'yuh'],
    z: ['z', 'zee', 'zed', 'zuh'],
    bl: ['bl', 'blue', 'blew', 'bla', 'blah'],
    cl: ['cl', 'clue', 'cla', 'clap'],
    fl: ['fl', 'flew', 'flu', 'flow', 'fla'],
    gl: ['gl', 'glue', 'glow', 'gla'],
    pl: ['pl', 'plus', 'play', 'pla'],
    sl: ['sl', 'slow', 'sla'],
    br: ['br', 'bra', 'bro', 'brr'],
    cr: ['cr', 'cry', 'crow', 'cra'],
    dr: ['dr', 'draw', 'dry', 'dra'],
    fr: ['fr', 'free', 'fry', 'fra'],
    gr: ['gr', 'grow', 'gray', 'gra'],
    pr: ['pr', 'pro', 'pray', 'pra'],
    tr: ['tr', 'try', 'tree', 'tra'],
    sc: ['sc', 'sky', 'ska'],
    sk: ['sk', 'sky', 'ski', 'ska'],
    sm: ['sm', 'small', 'sma'],
    sn: ['sn', 'snow', 'sna'],
    sp: ['sp', 'spa', 'spy'],
    st: ['st', 'star', 'stay', 'sta'],
    sw: ['sw', 'swim', 'swa'],
    tw: ['tw', 'two', 'too', 'to', 'twa'],
    sh: ['sh', 'shh', 'she', 'shoe', 'sha'],
    ch: ['ch', 'cha', 'chew', 'choose'],
    th: ['th', 'the', 'tha', 'they'],
    wh: ['wh', 'what', 'who', 'wa'],
    ph: ['ph', 'f', 'fa'],
    ng: ['ng', 'ing', 'ung'],
    nk: ['nk', 'ink', 'ank', 'onk', 'unk'],
    ck: ['ck', 'k', 'kick', 'cake'],
    ai: ['ai', 'ay', 'a', 'eye'],
    ay: ['ay', 'ai', 'a', 'hey'],
    ee: ['ee', 'e', 'eat'],
    ea: ['ea', 'ee', 'e', 'eat'],
    oa: ['oa', 'oh', 'o'],
    oo: ['oo', 'ooh', 'you'],
    ar: ['ar', 'are', 'r', 'car'],
    or: ['or', 'oar', 'ore', 'for'],
    er: ['er', 'ir', 'ur', 'her'],
    ir: ['ir', 'er', 'ur', 'her'],
    ur: ['ur', 'er', 'ir', 'her']
  };

  let speechUnlocked = false;
  let activeUtterance = null;
  let speakFallbackTimer = null;
  let thChunkTimers = [];

  function clearSpeechTimers() {
    if (speakFallbackTimer) {
      clearTimeout(speakFallbackTimer);
      speakFallbackTimer = null;
    }
    if (thChunkTimers.length) {
      thChunkTimers.forEach((t) => clearTimeout(t));
      thChunkTimers = [];
    }
  }

  function unlockMobileSpeech() {
    if (speechUnlocked) return;
    speechUnlocked = true;
    try {
      if (!('speechSynthesis' in global)) return;
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0.01;
      u.rate = 1.0;
      u.lang = 'en-US';
      global.speechSynthesis.speak(u);
      if (typeof global.speechSynthesis.resume === 'function') {
        global.speechSynthesis.resume();
      }
    } catch (e) {
      // Ignore mobile unlock errors
    }
  }

  if (typeof document !== 'undefined') {
    const _onceUnlock = () => {
      unlockMobileSpeech();
    };
    document.addEventListener('pointerdown', _onceUnlock, { passive: true, once: true });
    document.addEventListener('touchstart', _onceUnlock, { passive: true, once: true });
  }

  function pickEmmaVoice() {
    if (!('speechSynthesis' in global)) return null;
    const voices = global.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    const enVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
    const preferred = [
      (v) => /emma/i.test(v.name) && /natural|online/i.test(v.name),
      (v) => /jenny|aria|ava|samantha/i.test(v.name) && /natural|online/i.test(v.name),
      (v) => /emma|jenny|aria|samantha/i.test(v.name),
      (v) => /google us english/i.test(v.name),
      (v) => /natural|online/i.test(v.name) && v.lang.toLowerCase().startsWith('en-us'),
      (v) => v.lang.toLowerCase().startsWith('en-us'),
      (v) => v.lang.toLowerCase().startsWith('en-gb')
    ];
    for (const pred of preferred) {
      const hit = enVoices.find(pred);
      if (hit) return hit;
    }
    return enVoices[0] || null;
  }

  function pickThaiVoice() {
    if (!('speechSynthesis' in global)) return null;
    const voices = global.speechSynthesis.getVoices() || [];
    return (
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('th') && /natural|online|premwadee|niwat/i.test(v.name)) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('th')) ||
      null
    );
  }

  function stopSpeech() {
    clearSpeechTimers();
    activeUtterance = null;
    try {
      if ('speechSynthesis' in global) {
        global.speechSynthesis.cancel();
      }
    } catch (e) {}
  }

  function speakEn(text, rate, onEnd) {
    if (typeof rate === 'function') {
      onEnd = rate;
      rate = 0.9;
    }
    const safeRate = typeof rate === 'number' && rate > 0 ? rate : 0.9;
    const cleanText = String(text || '').trim();
    clearSpeechTimers();

    if (!cleanText || !('speechSynthesis' in global)) {
      if (typeof onEnd === 'function') setTimeout(onEnd, 150);
      return;
    }

    try {
      global.speechSynthesis.cancel();
      if (typeof global.speechSynthesis.resume === 'function') {
        global.speechSynthesis.resume();
      }
    } catch (e) {}

    const u = new SpeechSynthesisUtterance(cleanText);
    activeUtterance = u;
    u.lang = 'en-US';
    u.rate = safeRate;
    u.pitch = 1.05;
    const v = pickEmmaVoice();
    if (v) u.voice = v;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearSpeechTimers();
      if (activeUtterance === u) activeUtterance = null;
      if (typeof onEnd === 'function') onEnd();
    };

    u.onend = finish;
    u.onerror = finish;

    // Smart watchdog: >= 4200ms for multi-word/phoneme prompts, >= 1100ms for 1-word praise
    const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
    const baseEst = Math.round((cleanText.length * 75) / safeRate) + 900;
    const minEst = wordCount <= 2 ? 1100 : 4200;
    const estMs = Math.max(minEst, Math.min(14000, baseEst));
    speakFallbackTimer = setTimeout(finish, estMs);

    try {
      global.speechSynthesis.speak(u);
    } catch (e) {
      finish();
    }
  }

  function chunkThaiText(text, maxLen) {
    const limit = maxLen || 80;
    const str = String(text || '').trim();
    if (!str) return [];
    if (str.length <= limit) return [str];
    const parts = str.split(/(?<=[.!?。\n,])/g).map((s) => s.trim()).filter(Boolean);
    const chunks = [];
    let buf = '';
    for (const part of parts) {
      if ((buf + ' ' + part).trim().length <= limit) {
        buf = (buf + ' ' + part).trim();
      } else {
        if (buf) chunks.push(buf);
        if (part.length <= limit) {
          buf = part;
        } else {
          for (let i = 0; i < part.length; i += limit) {
            chunks.push(part.slice(i, i + limit));
          }
          buf = '';
        }
      }
    }
    if (buf) chunks.push(buf);
    return chunks;
  }

  function speakTh(text, onEnd, opts) {
    const options = opts || {};
    const rate = options.rate || 0.95;
    const chunks = chunkThaiText(text, options.maxLen || 80);
    clearSpeechTimers();

    if (!chunks.length || !('speechSynthesis' in global)) {
      if (typeof onEnd === 'function') setTimeout(onEnd, 150);
      return;
    }

    try {
      global.speechSynthesis.cancel();
      if (typeof global.speechSynthesis.resume === 'function') {
        global.speechSynthesis.resume();
      }
    } catch (e) {}

    let idx = 0;
    let finished = false;
    const finishAll = () => {
      if (finished) return;
      finished = true;
      clearSpeechTimers();
      activeUtterance = null;
      if (typeof onEnd === 'function') onEnd();
    };

    const speakNext = () => {
      if (finished || idx >= chunks.length) {
        finishAll();
        return;
      }
      const chunk = chunks[idx++];
      const u = new SpeechSynthesisUtterance(chunk);
      activeUtterance = u;
      u.lang = 'th-TH';
      u.rate = rate;
      const v = pickThaiVoice();
      if (v) u.voice = v;

      let chunkDone = false;
      const next = () => {
        if (chunkDone) return;
        chunkDone = true;
        speakNext();
      };
      u.onend = next;
      u.onerror = next;
      const t = setTimeout(next, Math.max(1800, chunk.length * 110 + 1000));
      thChunkTimers.push(t);
      try {
        global.speechSynthesis.speak(u);
      } catch (e) {
        next();
      }
    };

    speakNext();
  }

  function normalizeSpoken(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function matchesTarget(transcript, targets) {
    const heard = normalizeSpoken(transcript);
    if (!heard) return null;
    const heardTokens = heard.split(' ');
    for (const rawTarget of targets) {
      const t = normalizeSpoken(rawTarget);
      if (!t) continue;
      if (heard === t || heard.includes(t) || heardTokens.includes(t)) {
        return rawTarget;
      }
      const aliases = HOMOPHONES[t] || [];
      for (const alias of aliases) {
        const a = normalizeSpoken(alias);
        if (a && (heard === a || heardTokens.includes(a))) {
          return rawTarget;
        }
      }
    }
    return null;
  }

  function createMicController(config) {
    const cfg = config || {};
    const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition || null;
    let activeRec = null;
    let isListening = false;
    let noSpeechRetries = 0;
    let delayTimer = null;

    function notify(state, detail) {
      if (typeof cfg.onStatus === 'function') {
        cfg.onStatus(state, detail);
      }
    }

    function stop() {
      if (delayTimer) {
        clearTimeout(delayTimer);
        delayTimer = null;
      }
      const oldRec = activeRec;
      // Clear activeRec BEFORE abort() so stale onend never flickers UI
      activeRec = null;
      isListening = false;
      noSpeechRetries = 0;
      if (oldRec) {
        try {
          oldRec.onresult = null;
          oldRec.onerror = null;
          oldRec.onend = null;
          oldRec.abort();
        } catch (e) {}
      }
      notify('off');
    }

    function start(isRetry) {
      if (!SpeechRec) {
        notify('unsupported');
        return false;
      }
      if (!isRetry) noSpeechRetries = 0;
      const oldRec = activeRec;
      activeRec = null;
      if (oldRec) {
        try {
          oldRec.onresult = null;
          oldRec.onerror = null;
          oldRec.onend = null;
          oldRec.abort();
        } catch (e) {}
      }

      const rec = new SpeechRec();
      activeRec = rec;
      isListening = true;
      rec.lang = cfg.lang || 'en-US';
      rec.interimResults = !!cfg.interimResults;
      rec.continuous = false;
      rec.maxAlternatives = 3;

      notify('listening');

      rec.onresult = (ev) => {
        if (activeRec !== rec) return;
        const targets = typeof cfg.getTargetWords === 'function' ? cfg.getTargetWords() : [];
        let bestTranscript = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          for (let j = 0; j < res.length; j++) {
            const txt = (res[j].transcript || '').trim();
            if (!bestTranscript) bestTranscript = txt;
            const matched = matchesTarget(txt, targets);
            if (matched) {
              stop();
              if (typeof cfg.onMatch === 'function') cfg.onMatch(txt, matched);
              return;
            }
          }
        }
        const isFinal = ev.results[ev.results.length - 1]?.isFinal;
        if (isFinal && bestTranscript && typeof cfg.onNoMatch === 'function') {
          cfg.onNoMatch(bestTranscript);
        }
      };

      rec.onerror = (ev) => {
        if (activeRec !== rec) return;
        const err = ev && ev.error ? ev.error : 'unknown';
        if (err === 'no-speech' && !cfg.noRetry && noSpeechRetries < 2) {
          noSpeechRetries += 1;
          activeRec = null;
          setTimeout(() => start(true), 250);
          return;
        }
        activeRec = null;
        isListening = false;
        notify('error', err);
      };

      rec.onend = () => {
        if (activeRec !== rec) return;
        activeRec = null;
        isListening = false;
        notify('off');
      };

      try {
        rec.start();
        return true;
      } catch (e) {
        if (activeRec === rec) {
          activeRec = null;
          isListening = false;
        }
        notify('error', e.message || 'start-failed');
        return false;
      }
    }

    function startAfterSpeech(delayMs) {
      if (delayTimer) clearTimeout(delayTimer);
      const wait = typeof delayMs === 'number' ? delayMs : 350;
      delayTimer = setTimeout(() => {
        delayTimer = null;
        start(false);
      }, wait);
    }

    function toggle() {
      if (isListening || activeRec) {
        stop();
        return false;
      }
      return start(false);
    }

    return {
      start,
      startAfterSpeech,
      stop,
      toggle,
      isListening: () => isListening,
      isSupported: () => !!SpeechRec
    };
  }

  function completeLesson(opts) {
    const o = opts || {};
    const subjectKey = o.subjectKey;
    const level = o.level || 1;
    const lessonId = o.lessonId;
    const stars = typeof o.stars === 'number' ? o.stars : 0;
    const title = o.title || 'Kidobits Lesson';
    const url = o.url || (typeof location !== 'undefined' ? location.pathname : '');

    try {
      if (subjectKey && lessonId && global.KidobitsLock && typeof global.KidobitsLock.markCompleted === 'function') {
        const nextIndex = typeof o.nextIndex === 'number' ? o.nextIndex : (Number(lessonId) + 1);
        global.KidobitsLock.markCompleted(subjectKey, level, String(lessonId), nextIndex);
      }
    } catch (e) {}

    try {
      if (stars > 0 && global.KidobitsWallet && typeof global.KidobitsWallet.addStars === 'function') {
        global.KidobitsWallet.addStars(stars, title);
      }
    } catch (e) {}

    try {
      if (global.KidobitsStudent && typeof global.KidobitsStudent.syncProgressState === 'function') {
        global.KidobitsStudent.syncProgressState({
          subject: subjectKey,
          lessonId,
          title,
          url
        });
      }
    } catch (e) {}
  }

  global.KidobitsEngine = {
    HOMOPHONES,
    unlockMobileSpeech,
    pickEmmaVoice,
    pickThaiVoice,
    speakEn,
    speakTh,
    stopSpeech,
    normalizeSpoken,
    matchesTarget,
    createMicController,
    completeLesson
  };
})(window);
