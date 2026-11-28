// Standalone controller for WISE NIGHT (The Owl Night).
(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('screen');
  const ctx = canvas.getContext('2d');

  const WISE_NIGHT = 7;
  const SAVE_KEY = 'halcyon.owl.save';
  const SETTINGS_KEY = 'halcyon.owl.settings';

  const WISE_CALL =
    "Hello? Hello. You don't know this voice, and I'd rather you didn't. Listen closely. Tonight the others sleep, " +
    'and only one keeps watch. It is old and patient, and it plays by rules, so here are the rules, the way it taught them to me. ' +
    'When the hush comes from the side where the sun goes down, shut the way it came. ' +
    'When it waits on the side where the sun comes up, give it a dawn before the dawn. ' +
    'When it presses its face to the glass, give it a wish, folded while it watches. ' +
    'When it hides inside your screens, send it lightning down the wire. ' +
    'When it stands in the room beside you, wear the face it is looking for, and do not take it off until it looks away. ' +
    "And mind the little song. Each turn the music box loses, its hunger doesn't grow. It multiplies. " +
    'Keep her song wound, keeper. He never could stand to hear it stop.';

  const WREN_JOURNAL =
    'I have given each of them something of her. I have nothing left to give but myself.\n\n' +
    'The Owl was always meant to be mine. Mara said it looked like me when I wore my reading glasses, ' +
    'so I gave it my glasses. Tonight I give it the rest.\n\n' +
    'If I cannot stop them hurting anyone, I can at least watch over them. But I could not bear to be ' +
    'seen like this. Whoever keeps the nights after me: if you find me, look away.';

  const MARA_NOTE =
    'Papa,\n\n' +
    'Nurse Ada says you sleep in the workshop now. She says you talk to the birds like they can hear you. ' +
    "I think they can. I think that's why you made them.\n\n" +
    'I counted again today. 997. My hands are slow but the last ones are the best ones, I promise. ' +
    "If I don't get to a thousand, you have to finish them. Not for a wish. I already have my wish. " +
    "It was you, sitting with me every night, pretending you weren't tired.\n\n" +
    "Don't be an owl forever, Papa. Owls stay awake because they're scared of missing something. " +
    "You won't miss me. I'll be in the song.\n\n" +
    'Wind it up for me sometimes.\n\n' +
    '- Mara (and Pip the Raven, who says hello)';

  const MODES = {
    standard: {
      id: 'standard',
      label: 'Wise Night',
      desc: 'The canonical 12 AM - 6 AM shift. Five rules and a winding song. Survive to read her letter.',
      wiseCfg: {
        label: 'Wise Night',
        boxDrain: 0.8,
        windowMax: 8,
        windowMin: 3,
        restMin: 7,
        restMax: 12,
        powerRate: 4,
        endless: false,
        powerGain: 0,
        powerOwl: true,
      },
    },
    relentless: {
      id: 'relentless',
      label: 'Relentless',
      desc: '12 AM - 6 AM with a faster music box drain, tighter reaction windows, and shorter breaks.',
      wiseCfg: {
        label: 'Relentless',
        boxDrain: 1.15,
        windowMax: 6.4,
        windowMin: 2.5,
        restMin: 4.5,
        restMax: 8.5,
        powerRate: 5,
        endless: false,
        powerGain: 0,
        powerOwl: true,
      },
    },
    endless: {
      id: 'endless',
      label: 'Endless Vigil',
      desc: 'No dawn. Each repel recovers 2% power while the Owl grows steadily faster. How long can you keep watch?',
      wiseCfg: {
        label: 'Endless Vigil',
        boxDrain: 0.9,
        windowMax: 7.5,
        windowMin: 2.4,
        restMin: 5.5,
        restMax: 10,
        powerRate: 4,
        endless: true,
        powerGain: 2,
        powerOwl: true,
      },
    },
  };

  const RULE_LABELS = {
    left: 'West Door (Left Door)',
    right: 'East Door (Right Light)',
    window: 'Back Window (Paper Crane)',
    cam: 'In the Wires (Camera Taze)',
    office: 'In the Room (Mask)',
    power: 'Power Failure',
  };

  // ---------------- persistence ----------------
  let memorySave = null;

  function defaultSave() {
    return {
      standard_wins: 0,
      relentless_wins: 0,
      endless_best_time: 0,
      endless_best_repels: 0,
      total_repels: 0,
      total_folded: 0,
      attempts: 0,
      deaths: { left: 0, right: 0, window: 0, cam: 0, office: 0, power: 0 },
    };
  }

  function loadSave() {
    let raw = null;
    try {
      const text = localStorage.getItem(SAVE_KEY);
      if (text) raw = JSON.parse(text);
    } catch (e) {
      raw = memorySave;
    }
    if (!raw || typeof raw !== 'object') return memorySave ? JSON.parse(JSON.stringify(memorySave)) : defaultSave();
    const merged = Object.assign(defaultSave(), raw);
    merged.deaths = Object.assign(defaultSave().deaths, raw.deaths && typeof raw.deaths === 'object' ? raw.deaths : {});
    return merged;
  }

  function writeSave(sv) {
    memorySave = JSON.parse(JSON.stringify(sv));
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(sv)); } catch (e) { /* ignore storage errors */ }
  }

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }

  const settings = Object.assign(
    { volume: 80, voice: true, skipCall: false, warp: true, shake: true },
    loadSettings()
  );

  function applySettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore storage errors */ }
    Sfx.setVolume(settings.volume / 100);
    Sfx.voice = settings.voice;
  }
  applySettings();

  let save = loadSave();
  let selectedMode = 'standard';
  let uiMode = 'menu';

  function fit() {
    const k = Math.min(innerWidth / 1280, innerHeight / 720);
    $('stage').style.transform = `translate(-50%, -50%) scale(${k})`;
  }
  addEventListener('resize', fit);
  fit();

  Scenes.init();
  Game.init(canvas);

  function fmtTime(secs) {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function show(id) {
    ['menu', 'rules', 'journal', 'settings', 'message'].forEach(x => $(x).classList.toggle('hidden', x !== id));
  }

  function updateModePicker() {
    document.querySelectorAll('.mode-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === selectedMode);
    });
    const m = MODES[selectedMode];
    $('mode-desc').textContent = m.desc;
    $('btn-play').textContent = selectedMode === 'endless' ? 'Begin Endless Vigil' : `Begin ${m.label}`;
  }

  function renderMenu() {
    show('menu');
    uiMode = 'menu';
    updateModePicker();
    const totalDeaths = Object.values(save.deaths).reduce((a, b) => a + b, 0);
    const badges = [
      save.standard_wins > 0 ? '★ Wise Night' : '',
      save.relentless_wins > 0 ? '✦ Relentless' : '',
    ].filter(Boolean).join(' &nbsp; ');
    const endlessLine = save.endless_best_time > 0
      ? `Endless best: <span class="accent">${fmtTime(save.endless_best_time)}</span> (${save.endless_best_repels} repelled)`
      : 'Endless best: &mdash;';
    $('menu-stats').innerHTML = `
      Shifts survived: <span class="accent">${save.standard_wins + save.relentless_wins}</span>${badges ? ' &nbsp;&middot;&nbsp; <span class="accent">' + badges + '</span>' : ''}<br>
      ${endlessLine}<br>
      Owl repelled: <span class="accent">${save.total_repels}</span> &nbsp;&middot;&nbsp; Cranes folded: <span class="accent">${save.total_folded}</span> &nbsp;&middot;&nbsp; Claimed: ${totalDeaths}`;
  }

  // ---------------- rules ----------------
  function openRules() {
    show('rules');
    uiMode = 'rules';
  }

  // ---------------- journal & records ----------------
  function openJournal() {
    show('journal');
    uiMode = 'journal';
    const list = $('journal-list');
    list.innerHTML = '';
    const beaten = save.standard_wins > 0 || save.relentless_wins > 0;
    const totalDeaths = Object.values(save.deaths).reduce((a, b) => a + b, 0);
    const deathLines = Object.entries(RULE_LABELS)
      .map(([k, lbl]) => `  ${lbl}: ${save.deaths[k] || 0}`)
      .join('\n');
    const recordsBody =
      `Shifts attempted: ${save.attempts}\n` +
      `Wise Night survived: ${save.standard_wins}\n` +
      `Relentless survived: ${save.relentless_wins}\n` +
      `Endless Vigil best time: ${save.endless_best_time > 0 ? fmtTime(save.endless_best_time) : '--:--'}\n` +
      `Endless Vigil best repels: ${save.endless_best_repels}\n\n` +
      `Total Owl encounters repelled: ${save.total_repels}\n` +
      `Total paper cranes folded: ${save.total_folded}\n` +
      `Total times claimed: ${totalDeaths}\n\n` +
      `Claimed by rule:\n${deathLines}`;

    const entries = [
      {
        title: 'THE SIXTH SONGBIRD',
        kind: 'Journal of Dr. Elias Wren - final entry, March 2, 1987',
        body: WREN_JOURNAL,
      },
      {
        title: 'Phone Recording - Wise Night',
        kind: 'Transcript',
        body: WISE_CALL,
      },
      {
        title: "Watchman's Log",
        kind: 'Personal Owl Night records',
        body: recordsBody,
      },
    ];
    if (beaten) {
      entries.push({
        title: 'A LETTER IN CRAYON',
        kind: "Found inside the Owl's chest cavity, folded into a crane",
        body: MARA_NOTE,
        note: true,
      });
    }

    entries.forEach((d, i) => {
      const b = document.createElement('button');
      b.textContent = d.title;
      b.onclick = () => {
        [...list.querySelectorAll('button')].forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        const doc = $('journal-doc');
        doc.className = 'archive-doc' + (d.note ? ' note' : '');
        doc.innerHTML = '<h3></h3><div class="kind"></div><div class="body"></div>';
        doc.querySelector('h3').textContent = d.title;
        doc.querySelector('.kind').textContent = d.kind;
        doc.querySelector('.body').textContent = d.body;
      };
      list.appendChild(b);
      if (i === 0) b.click();
    });

    if (!beaten) {
      const l = document.createElement('div');
      l.className = 'locked';
      l.textContent = '???  (survive the Wise Night)';
      list.appendChild(l);
    }
  }

  // ---------------- settings ----------------
  function openSettings() {
    show('settings');
    uiMode = 'settings';
    $('set-volume').value = settings.volume;
    $('set-voice').checked = settings.voice;
    $('set-skip-call').checked = settings.skipCall;
    $('set-warp').checked = settings.warp;
    $('set-shake').checked = settings.shake;
  }
  $('set-volume').oninput = e => { settings.volume = +e.target.value; applySettings(); };
  $('set-voice').onchange = e => { settings.voice = e.target.checked; applySettings(); };
  $('set-skip-call').onchange = e => { settings.skipCall = e.target.checked; applySettings(); };
  $('set-warp').onchange = e => { settings.warp = e.target.checked; applySettings(); };
  $('set-shake').onchange = e => { settings.shake = e.target.checked; applySettings(); };
  $('btn-reset').onclick = () => {
    if (!confirm('Erase all Owl Night records and unlocked letter?')) return;
    save = defaultSave();
    writeSave(save);
    renderMenu();
  };

  // ---------------- gameplay ----------------
  function setButtons(primary, extra) {
    const retry = $('msg-retry'), ex = $('msg-extra');
    retry.textContent = primary.text;
    retry.onclick = primary.fn;
    ex.classList.toggle('hidden', !extra);
    if (extra) { ex.textContent = extra.text; ex.onclick = extra.fn; }
  }

  function startShift(modeId = selectedMode) {
    selectedMode = modeId;
    const cfg = MODES[modeId];
    Sfx.resume();
    show(null);
    uiMode = 'game';
    save.attempts += 1;
    writeSave(save);
    Game.start({
      night: WISE_NIGHT,
      ai: {},
      call: settings.skipCall || modeId === 'endless' ? null : WISE_CALL,
      foundNotes: [],
      settings,
      wiseCfg: cfg.wiseCfg,
      onEnd: (result, death) => onShiftEnd(modeId, result, death),
    });
  }

  function onShiftEnd(modeId, result, death) {
    Game.stop();
    const repels = result.repels || 0;
    const elapsed = result.elapsed || 0;
    const folded = result.folded || 0;
    save.total_repels += repels;
    save.total_folded += folded;

    let newRecord = false;
    if (modeId === 'endless') {
      if (elapsed > save.endless_best_time) { save.endless_best_time = elapsed; newRecord = true; }
      if (repels > save.endless_best_repels) { save.endless_best_repels = repels; newRecord = true; }
    }

    if (!result.survived) {
      const ruleKey = result.power_out ? 'power' : (result.wise_kill || 'office');
      if (Object.prototype.hasOwnProperty.call(save.deaths, ruleKey)) save.deaths[ruleKey] += 1;
      writeSave(save);

      uiMode = 'message';
      show('message');
      const m = $('message');
      m.classList.remove('ending');

      if (modeId === 'endless') {
        $('msg-title').textContent = newRecord ? 'NEW VIGIL RECORD' : 'VIGIL ENDED';
        $('msg-body').textContent =
          `You lasted ${fmtTime(elapsed)} and repelled the Owl ${repels} time${repels === 1 ? '' : 's'}.\n` +
          (result.power_out
            ? 'The power failed. In the dark, golden eyes opened at the left door.'
            : `${death.title} — ${RULE_LABELS[ruleKey] || 'The Owl'}.`);
        $('msg-hint').textContent = 'Hint: ' + death.hint;
        setButtons({ text: 'Try again', fn: () => startShift('endless') });
        return;
      }

      $('msg-title').textContent = death.title;
      $('msg-body').textContent = result.power_out
        ? 'The power failed. In the dark, the Owl came to collect what you left behind.'
        : `The Owl — once Wisdom, now Regret. (${repels} encounter${repels === 1 ? '' : 's'} repelled)`;
      $('msg-hint').textContent = 'Hint: ' + death.hint;
      setButtons({ text: 'Try again', fn: () => startShift(modeId) });
      return;
    }

    // Survived 6 AM!
    if (modeId === 'relentless') save.relentless_wins += 1;
    else save.standard_wins += 1;
    writeSave(save);

    uiMode = 'message';
    show('message');
    const m = $('message');
    m.classList.add('ending');
    $('msg-title').textContent = 'A LETTER IN CRAYON';
    $('msg-body').textContent = MARA_NOTE;
    $('msg-hint').textContent =
      `You survived ${MODES[modeId].label} — ${repels} repelled, ${folded} crane${folded === 1 ? '' : 's'} folded, ${result.power_left}% power left. Her letter is now in the Journal.`;
    if (modeId === 'standard') {
      setButtons(
        { text: 'Try Relentless', fn: () => startShift('relentless') },
        { text: 'Play again', fn: () => startShift('standard') }
      );
    } else {
      setButtons(
        { text: 'Endless Vigil', fn: () => startShift('endless') },
        { text: 'Play again', fn: () => startShift(modeId) }
      );
    }
  }

  // ---------------- event wiring ----------------
  document.body.addEventListener('click', e => {
    const pill = e.target.closest('.mode-pill');
    if (pill) {
      Sfx.resume();
      Sfx.play.click();
      selectedMode = pill.dataset.mode;
      updateModePicker();
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    Sfx.resume();
    Sfx.play.click();
    const a = btn.dataset.action;
    if (a === 'play') startShift(selectedMode);
    if (a === 'rules') openRules();
    if (a === 'journal') openJournal();
    if (a === 'settings') openSettings();
    if (a === 'back') renderMenu();
  });

  $('msg-menu').onclick = () => renderMenu();

  addEventListener('keydown', e => {
    if (e.code === 'Escape' && uiMode !== 'game' && uiMode !== 'menu') renderMenu();
  });

  // ---------------- Owl title screen animation ----------------
  let owlT = 0, twitch = 0, headTurn = 0, headDir = 1, lastTs = performance.now();

  function titleLoop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (uiMode !== 'game') {
      owlT += dt;
      if (Math.random() < dt * 0.65) twitch = (Math.random() - 0.5) * 0.45;
      twitch *= 0.86;
      // Slow, eerie owl head turn between back-facing and staring at the viewer
      headTurn += dt * 0.08 * headDir;
      if (headTurn > 1) { headTurn = 1; if (Math.random() < dt * 0.4) headDir = -1; }
      else if (headTurn < 0.15) { headTurn = 0.15; if (Math.random() < dt * 0.5) headDir = 1; }

      const W = 1280, H = 720;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);

      const flick = Math.random() < 0.03 ? 0.35 : 1;
      ctx.save();
      ctx.globalAlpha = flick;
      const back = ctx.createRadialGradient(935, 310, 24, 935, 330, 440);
      back.addColorStop(0, 'rgba(185, 130, 52, 0.38)');
      back.addColorStop(0.55, 'rgba(80, 54, 24, 0.18)');
      back.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = back;
      ctx.fillRect(460, 0, 820, H);

      const eyes = Sprites.draw(ctx, 'owl', 935 + twitch * 26, 795, 1.48, {
        t: ts / 1000,
        twitch,
        turn: headTurn,
        look: Math.sin(owlT * 0.5) * 0.25,
      });
      ctx.restore();

      const vig = ctx.createRadialGradient(935, 330, 70, 935, 360, 650);
      vig.addColorStop(0, 'rgba(0,0,0,.04)');
      vig.addColorStop(1, 'rgba(0,0,0,.94)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,.58)';
      ctx.fillRect(0, 0, 620, H);

      Sprites.drawEyes(ctx, eyes, flick * (0.45 + headTurn * 0.55));

      ctx.globalAlpha = 0.08 + (Math.random() < 0.025 ? 0.24 : 0);
      ctx.drawImage(Scenes.noiseFrame(ts / 1000), 0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.drawImage(Scenes.cache.scan, 0, 0);

      if (uiMode === 'menu') {
        ctx.fillStyle = 'rgba(218, 190, 132, 0.55)';
        ctx.font = '22px VT323, monospace';
        ctx.textAlign = 'right';
        ctx.fillText('THE OWL  -  Wisdom / Regret', W - 40, H - 52);
      }
    }
    requestAnimationFrame(titleLoop);
  }

  requestAnimationFrame(titleLoop);
  renderMenu();
})();
