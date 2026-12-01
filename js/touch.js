(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});
  const STORAGE_KEY = 'toki_wawa_touch_mode';

  const Haptics = {
    pulse(ms = 14) {
      if (!document.body || !document.body.classList.contains('touch-mode')) return;
      try {
        if (global.AndroidBridge && typeof global.AndroidBridge.vibrate === 'function') {
          global.AndroidBridge.vibrate(Math.max(5, Math.min(80, Number(ms) || 14)));
          return;
        }
        if (navigator && typeof navigator.vibrate === 'function') {
          navigator.vibrate(ms);
        }
      } catch (_) {}
    },
  };

  Runecaster.Haptics = Haptics;

  // Curated high-impact Toki Pona spell words for fast tap-crafting on phones & tablets
  const QUICK_WORDS = [
    // Forms
    { w: 'sike', ru: 'шар', cls: 'qw-form' },
    { w: 'palisa', ru: 'луч', cls: 'qw-form' },
    { w: 'akesi', ru: 'дракон', cls: 'qw-form' },
    { w: 'lupa', ru: 'дыра', cls: 'qw-form' },
    { w: 'sinpin', ru: 'стена', cls: 'qw-form' },
    { w: 'kiwen', ru: 'метеор', cls: 'qw-form' },
    { w: 'kon', ru: 'волна', cls: 'qw-form' },
    { w: 'ilo', ru: 'турель', cls: 'qw-form' },
    { w: 'pipi', ru: 'рой', cls: 'qw-form' },
    // Elements
    { w: 'seli', ru: 'огонь', cls: 'qw-elem' },
    { w: 'lete', ru: 'лёд', cls: 'qw-elem' },
    { w: 'telo', ru: 'вода', cls: 'qw-elem' },
    { w: 'suno', ru: 'свет', cls: 'qw-elem' },
    { w: 'pimeja', ru: 'тьма', cls: 'qw-elem' },
    { w: 'jaki', ru: 'яд', cls: 'qw-elem' },
    { w: 'sewi', ru: 'молния', cls: 'qw-elem' },
    // Modifiers & Grammar
    { w: 'suli', ru: 'большой', cls: 'qw-mod' },
    { w: 'mute', ru: 'много', cls: 'qw-mod' },
    { w: 'alasa', ru: 'навод.', cls: 'qw-mod' },
    { w: 'wawa', ru: 'мощь', cls: 'qw-mod' },
    { w: 'tawa', ru: 'толчок', cls: 'qw-mod' },
    { w: 'ala', ru: 'стоп', cls: 'qw-mod' },
    { w: 'awen', ru: 'щит', cls: 'qw-mod' },
    { w: 'la', ru: 'комбо', cls: 'qw-gram' },
    { w: 'pi', ru: 'группа', cls: 'qw-gram' },
    { w: 'e', ru: 'цель', cls: 'qw-gram' },
  ];

  class TouchControls {
    constructor(engine, renderer, ui, canvas) {
      this.engine = engine;
      this.renderer = renderer;
      this.ui = ui;
      this.canvas = canvas;

      this.enabled = false;
      this.isNativeApp = Boolean(global.AndroidBridge);
      this.lastTouchTime = 0;

      // Active pointer tracking (multi-touch safe)
      this.moveStick = {
        pointerId: null,
        originX: 0,
        originY: 0,
        maxR: 48,
      };
      this.aimStick = {
        pointerId: null,
        originX: 0,
        originY: 0,
        maxR: 48,
        dx: 0,
        dy: 0,
        dist: 0,
        dragged: false,
      };
      this.canvasTouch = {
        pointerId: null,
        active: false,
      };

      this.els = {};
    }

    init() {
      const $ = (id) => document.getElementById(id);
      this.els = {
        app: $('app'),
        root: $('touch-controls'),
        toggleBtn: $('btn-touch-toggle'),
        fullscreenBtn: $('btn-fullscreen'),
        wordBar: $('touch-word-bar'),
        moveZone: $('touch-move-zone'),
        moveBase: $('touch-move-base'),
        moveKnob: $('touch-move-knob'),
        aimZone: $('touch-aim-zone'),
        aimBase: $('touch-aim-base'),
        aimKnob: $('touch-aim-knob'),
        typeBtn: $('touch-btn-type'),
        deck: $('crafting-deck'),
      };

      if (this.isNativeApp) {
        document.body.classList.add('native-android');
        if (this.els.fullscreenBtn) this.els.fullscreenBtn.classList.add('hidden');
      }

      const saved = this._readSavedPref();
      if (this.isNativeApp || saved === 'on') {
        this.setEnabled(true, false);
      } else if (saved === 'off') {
        this.setEnabled(false, false);
      } else {
        this.setEnabled(this._detectTouchDevice(), false);
      }

      this._populateQuickWordBar();
      this._updateDeviceClasses();
      this._bindEvents();
      this._bindHardwareBack();
      this.syncVisibility();
      this.updateLayoutMetrics();
    }

    _readSavedPref() {
      try {
        return global.localStorage ? global.localStorage.getItem(STORAGE_KEY) : null;
      } catch (_) {
        return null;
      }
    }

    _savePref(val) {
      try {
        if (global.localStorage) global.localStorage.setItem(STORAGE_KEY, val);
      } catch (_) {}
    }

    _detectTouchDevice() {
      const hasTouch = 'ontouchstart' in global || (navigator && navigator.maxTouchPoints > 0);
      const coarse = global.matchMedia && global.matchMedia('(pointer: coarse)').matches;
      return Boolean(hasTouch || coarse);
    }

    setEnabled(flag, persist = true) {
      this.enabled = Boolean(flag);
      document.body.classList.toggle('touch-mode', this.enabled);
      if (persist) {
        this._savePref(this.enabled ? 'on' : 'off');
      }
      if (!this.enabled) {
        this.reset();
      }
      this._updateToggleBtn();
      this._updateHudLabels();
      this.syncVisibility();
      this.updateLayoutMetrics();
      if (this.renderer) {
        this.renderer.resize(global.innerWidth, global.innerHeight);
      }
    }

    _updateToggleBtn() {
      const btn = this.els.toggleBtn;
      if (!btn) return;
      btn.classList.toggle('active-toggle', this.enabled);
      btn.textContent = this.enabled ? '📱' : '📱 Тач';
      btn.title = this.enabled
        ? 'Сенсорное управление включено (нажмите, чтобы выключить)'
        : 'Включить сенсорное управление для телефона и планшета';
    }

    _updateHudLabels() {
      const btnMute = document.getElementById('btn-mute');
      const btnGrim = document.getElementById('btn-grimoire');
      const btnPause = document.getElementById('btn-pause');
      const btnCraft = document.getElementById('btn-craft');
      const inp = document.getElementById('spell-input');
      const muted = Runecaster.Audio && Runecaster.Audio.muted;

      if (this.enabled) {
        if (btnMute) btnMute.textContent = muted ? '🔇' : '🔊';
        if (btnGrim) btnGrim.textContent = '📖 Словарь';
        if (btnPause) btnPause.textContent = '⏸';
        if (btnCraft) btnCraft.textContent = '✨ Создать';
        if (inp) inp.placeholder = 'Нажми слова выше или впиши toki pona…';
      } else {
        if (btnMute) btnMute.textContent = muted ? '🔇 Звук [M]' : '🔊 Звук [M]';
        if (btnGrim) btnGrim.textContent = '📖 lipu nimi [Tab]';
        if (btnPause) btnPause.textContent = '⏸ [Esc]';
        if (btnCraft) btnCraft.textContent = 'Заготовить [Enter]';
        if (inp) inp.placeholder = '[Enter] Впиши на toki pona: напр. «sike seli tu wan alasa», «akesi seli», «lupa pimeja»';
      }
    }

    _populateQuickWordBar() {
      const bar = this.els.wordBar;
      if (!bar) return;
      const chipsHtml = QUICK_WORDS.map(
        (item) => `<button type="button" class="qw-chip ${item.cls}" data-qw="${item.w}"><strong>${item.w}</strong><span>${item.ru}</span></button>`
      ).join('');
      bar.innerHTML = `<button type="button" class="qw-chip qw-del" data-qw-action="backspace" title="Удалить слово">⌫</button>${chipsHtml}`;

      bar.addEventListener('pointerdown', (ev) => {
        const btn = ev.target.closest('button');
        if (!btn) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.pointerType === 'touch') this.lastTouchTime = performance.now();
        Runecaster.Audio.init();
        Haptics.pulse(10);

        const inp = document.getElementById('spell-input');
        if (!inp || this.engine.state !== 'playing') return;

        if (!this.engine.isTyping) {
          this.engine.setTyping(true);
        }

        const action = btn.getAttribute('data-qw-action');
        if (action === 'backspace') {
          const trimmed = inp.value.trimEnd();
          const lastSpace = trimmed.lastIndexOf(' ');
          inp.value = lastSpace >= 0 ? trimmed.slice(0, lastSpace + 1) : '';
        } else {
          const word = btn.getAttribute('data-qw');
          if (word) {
            const cur = inp.value;
            const sep = cur.length > 0 && !cur.endsWith(' ') ? ' ' : '';
            inp.value = cur + sep + word + ' ';
          }
        }
        if (this.ui && this.ui.updateLivePreview) {
          this.ui.updateLivePreview();
        }
        Runecaster.Audio.playTypeTick(true);
      });
    }

    _bindHardwareBack() {
      Runecaster.handleHardwareBack = () => {
        const e = this.engine;
        if (!e) return false;
        if (e.isTyping) {
          this.ui.blurInput();
          e.setTyping(false);
          return true;
        }
        if (e.state === 'grimoire') {
          e.state = e.prevStateBeforeGrimoire || 'playing';
          this.ui.syncState(e.state);
          return true;
        }
        if (e.state === 'mp_lobby') {
          if (Runecaster.Net) Runecaster.Net.disconnect(true);
          e.state = 'menu';
          this.ui.syncState('menu');
          return true;
        }
        if (e.state === 'paused') {
          e.state = 'playing';
          this.ui.syncState('playing');
          return true;
        }
        if (e.state === 'playing') {
          e.state = 'paused';
          this.ui.syncState('paused');
          return true;
        }
        if (e.state === 'gameover') {
          if (e.mp && e.mp.active) e.leaveMultiplayer();
          else {
            e.state = 'menu';
            this.ui.syncState('menu');
          }
          return true;
        }
        return false;
      };
    }

    _updateDeviceClasses() {
      const w = global.innerWidth || 1024;
      const h = global.innerHeight || 768;
      const minSide = Math.min(w, h);
      const isPhone = minSide < 600;
      const isShortLandscape = h <= 520 && w > h;
      document.body.classList.toggle('is-phone', isPhone);
      document.body.classList.toggle('is-tablet', !isPhone);
      document.body.classList.toggle('is-short-landscape', isShortLandscape);

      const stickR = isPhone || isShortLandscape ? 42 : 52;
      this.moveStick.maxR = stickR;
      this.aimStick.maxR = stickR;
    }

    updateLayoutMetrics() {
      this._updateDeviceClasses();
      const deck = this.els.deck;
      if (deck && this.engine && !(this.engine.mp && this.engine.mp.active)) {
        const rect = deck.getBoundingClientRect();
        const deckH = rect.height > 20 ? Math.ceil(rect.height + 16) : 144;
        this.engine.playBottomMargin = Math.max(110, Math.min(240, deckH));
      } else if (this.engine) {
        this.engine.playBottomMargin = 144;
      }
    }

    syncVisibility() {
      const root = this.els.root;
      if (root) {
        const shouldShow = this.enabled && this.engine.state === 'playing' && !this.engine.isTyping;
        root.classList.toggle('hidden', !shouldShow);
        if (!shouldShow) {
          this.reset();
        }
      }
      if (this.els.wordBar) {
        const showWords = this.enabled && this.engine.state === 'playing' && this.engine.isTyping;
        this.els.wordBar.classList.toggle('hidden', !showWords);
      }
    }

    reset() {
      this._releaseMoveStick();
      this._releaseAimStick(false);
      this.canvasTouch.pointerId = null;
      this.canvasTouch.active = false;
      if (this.engine && this.engine.moveVec) {
        this.engine.moveVec.x = 0;
        this.engine.moveVec.y = 0;
      }
    }

    shouldIgnoreMouseEvent() {
      return performance.now() - this.lastTouchTime < 650;
    }

    _screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const rawX = clientX - rect.left;
      const rawY = clientY - rect.top;
      const tf = this.renderer && this.renderer.getViewportTransform
        ? this.renderer.getViewportTransform(this.engine)
        : { scale: 1, offX: 0, offY: 0 };
      const scale = tf.scale || 1;
      return {
        x: (rawX - tf.offX) / scale,
        y: (rawY - tf.offY) / scale,
      };
    }

    _clampWorld(x, y) {
      const e = this.engine;
      const cx = Math.max(20, Math.min(e.width - 20, x));
      const cy = Math.max(40, Math.min(Math.max(150, e.height - e.playBottomMargin + 12), y));
      return { x: cx, y: cy };
    }

    _aimAtNearestTarget() {
      const e = this.engine;
      const p = e.player;
      if (!p) return false;
      let best = null;
      let bestDistSq = 680 * 680;

      if (e.enemies && e.enemies.length > 0) {
        for (let i = 0; i < e.enemies.length; i++) {
          const en = e.enemies[i];
          if (!en || en.hp <= 0) continue;
          const dx = en.x - p.x;
          const dy = en.y - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            best = en;
          }
        }
      }

      if (!best && e.mp && e.mp.active && e.mp.subMode === 'pvp' && e.players) {
        for (let i = 0; i < e.players.length; i++) {
          const pl = e.players[i];
          if (!pl || pl === p || pl.hp <= 0 || pl.downed) continue;
          const dx = pl.x - p.x;
          const dy = pl.y - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            best = pl;
          }
        }
      }

      if (best) {
        e.pointer.x = best.x;
        e.pointer.y = best.y;
        return true;
      }
      return false;
    }

    syncContinuousAim() {
      if (!this.enabled || this.engine.state !== 'playing') return;
      const st = this.aimStick;
      if (st.pointerId === null || !st.dragged || !this.engine.player) return;
      this._applyAimStickToPointer();
    }

    _applyAimStickToPointer() {
      const e = this.engine;
      const p = e.player;
      const st = this.aimStick;
      if (!p || st.dist < 0.08) return;

      const norm = Math.min(1, st.dist);
      const angle = Math.atan2(st.dy, st.dx);
      const aimDist = 85 + norm * 255;
      const pt = this._clampWorld(p.x + Math.cos(angle) * aimDist, p.y + Math.sin(angle) * aimDist);
      e.pointer.x = pt.x;
      e.pointer.y = pt.y;
    }

    _bindEvents() {
      // Auto-enable on first touch if user didn't explicitly disable touch mode
      global.addEventListener('touchstart', () => {
        this.lastTouchTime = performance.now();
        Runecaster.Audio.init();
        if (!this.enabled && this._readSavedPref() !== 'off') {
          this.setEnabled(true, false);
        }
      }, { passive: true });

      if (this.els.toggleBtn) {
        this.els.toggleBtn.addEventListener('click', (ev) => {
          ev.currentTarget.blur();
          Runecaster.Audio.init();
          Haptics.pulse(12);
          this.setEnabled(!this.enabled, true);
        });
      }

      if (this.els.fullscreenBtn) {
        const fsSupported = Boolean(
          document.documentElement.requestFullscreen ||
          document.documentElement.webkitRequestFullscreen
        );
        if (!fsSupported) {
          this.els.fullscreenBtn.classList.add('hidden');
        } else {
          this.els.fullscreenBtn.addEventListener('click', (ev) => {
            ev.currentTarget.blur();
            Runecaster.Audio.init();
            Haptics.pulse(12);
            const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
            if (!isFs) {
              const req = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
              if (req) Promise.resolve(req.call(document.documentElement)).catch(() => {});
            } else {
              const ex = document.exitFullscreen || document.webkitExitFullscreen;
              if (ex) Promise.resolve(ex.call(document)).catch(() => {});
            }
          });
        }
      }

      if (this.els.typeBtn) {
        this.els.typeBtn.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (ev.pointerType === 'touch') this.lastTouchTime = performance.now();
          if (this.engine.state !== 'playing') return;
          Runecaster.Audio.init();
          Haptics.pulse(14);
          this.reset();
          this.engine.setTyping(true);
          this.ui.focusInput();
        });
      }

      this._bindMoveStick();
      this._bindAimStick();
      this._bindCanvasTouch();
      this._bindVisualViewport();

      global.addEventListener('resize', () => {
        this.updateLayoutMetrics();
      });

      global.addEventListener('orientationchange', () => {
        setTimeout(() => this.updateLayoutMetrics(), 120);
      });

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.reset();
      });
    }

    _bindMoveStick() {
      const zone = this.els.moveZone;
      const base = this.els.moveBase;
      const knob = this.els.moveKnob;
      if (!zone || !base || !knob) return;

      const updateKnob = (clientX, clientY) => {
        const st = this.moveStick;
        const dx = clientX - st.originX;
        const dy = clientY - st.originY;
        const rawDist = Math.hypot(dx, dy);
        const maxR = st.maxR;
        const clampedDist = Math.min(rawDist, maxR);
        const angle = Math.atan2(dy, dx);
        const kx = Math.cos(angle) * clampedDist;
        const ky = Math.sin(angle) * clampedDist;

        knob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;

        const norm = rawDist / maxR;
        if (norm < 0.12) {
          this.engine.moveVec.x = 0;
          this.engine.moveVec.y = 0;
        } else {
          const scaled = Math.min(1, (norm - 0.12) / 0.88);
          this.engine.moveVec.x = Math.cos(angle) * scaled;
          this.engine.moveVec.y = Math.sin(angle) * scaled;
        }
      };

      zone.addEventListener('pointerdown', (ev) => {
        if (!this.enabled || this.engine.state !== 'playing') return;
        if (this.moveStick.pointerId !== null) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.pointerType === 'touch') this.lastTouchTime = performance.now();
        Runecaster.Audio.init();

        this.moveStick.pointerId = ev.pointerId;
        try { zone.setPointerCapture(ev.pointerId); } catch (_) {}

        const zRect = zone.getBoundingClientRect();
        const pad = this.moveStick.maxR + 10;
        const localX = Math.max(pad, Math.min(zRect.width - pad, ev.clientX - zRect.left));
        const localY = Math.max(pad, Math.min(zRect.height - pad, ev.clientY - zRect.top));

        this.moveStick.originX = zRect.left + localX;
        this.moveStick.originY = zRect.top + localY;

        base.style.left = `${localX}px`;
        base.style.top = `${localY}px`;
        base.classList.add('active');

        updateKnob(ev.clientX, ev.clientY);
      });

      zone.addEventListener('pointermove', (ev) => {
        if (ev.pointerId !== this.moveStick.pointerId) return;
        ev.preventDefault();
        if (ev.pointerType === 'touch') this.lastTouchTime = performance.now();
        updateKnob(ev.clientX, ev.clientY);
      });

      const onEnd = (ev) => {
        if (ev.pointerId !== this.moveStick.pointerId) return;
        ev.preventDefault();
        if (ev.pointerType === 'touch') this.lastTouchTime = performance.now();
        this._releaseMoveStick();
      };

      zone.addEventListener('pointerup', onEnd);
      zone.addEventListener('pointercancel', onEnd);
    }

    _releaseMoveStick() {
      const zone = this.els.moveZone;
      const base = this.els.moveBase;
      const knob = this.els.moveKnob;
      if (this.moveStick.pointerId !== null && zone) {
        try { zone.releasePointerCapture(this.moveStick.pointerId); } catch (_) {}
      }
      this.moveStick.pointerId = null;
      if (this.engine && this.engine.moveVec) {
        this.engine.moveVec.x = 0;
        this.engine.moveVec.y = 0;
      }
      if (base) {
        base.classList.remove('active');
        base.style.left = '';
        base.style.top = '';
      }
      if (knob) {
        knob.style.transform = 'translate3d(0, 0, 0)';
      }
    }

    _bindAimStick() {
      const zone = this.els.aimZone;
      const base = this.els.aimBase;
      const knob = this.els.aimKnob;
      if (!zone || !base || !knob) return;

      const updateAim = (clientX, clientY) => {
        const st = this.aimStick;
        const dx = clientX - st.originX;
        const dy = clientY - st.originY;
        const rawDist = Math.hypot(dx, dy);
        const maxR = st.maxR;
        const clampedDist = Math.min(rawDist, maxR);
        const angle = Math.atan2(dy, dx);
        const kx = Math.cos(angle) * clampedDist;
        const ky = Math.sin(angle) * clampedDist;

        knob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;

        st.dx = dx;
        st.dy = dy;
        st.dist = Math.min(1, rawDist / maxR);
        if (rawDist > 10) {
          st.dragged = true;
          this._applyAimStickToPointer();
        }
      };

      zone.addEventListener('pointerdown', (ev) => {
        if (!this.enabled || this.engine.state !== 'playing') return;
        if (this.aimStick.pointerId !== null) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.pointerType === 'touch') this.lastTouchTime = performance.now();
        Runecaster.Audio.init();

        this.aimStick.pointerId = ev.pointerId;
        this.aimStick.dx = 0;
        this.aimStick.dy = 0;
        this.aimStick.dist = 0;
        this.aimStick.dragged = false;
        try { zone.setPointerCapture(ev.pointerId); } catch (_) {}

        const zRect = zone.getBoundingClientRect();
        const pad = this.aimStick.maxR + 10;
        const localX = Math.max(pad, Math.min(zRect.width - pad, ev.clientX - zRect.left));
        const localY = Math.max(pad, Math.min(zRect.height - pad, ev.clientY - zRect.top));

        this.aimStick.originX = zRect.left + localX;
        this.aimStick.originY = zRect.top + localY;

        base.style.left = `${localX}px`;
        base.style.top = `${localY}px`;
        base.classList.add('active');

        updateAim(ev.clientX, ev.clientY);
      });

      zone.addEventListener('pointermove', (ev) => {
        if (ev.pointerId !== this.aimStick.pointerId) return;
        ev.preventDefault();
        if (ev.pointerType === 'touch') this.lastTouchTime = performance.now();
        updateAim(ev.clientX, ev.clientY);
      });

      zone.addEventListener('pointerup', (ev) => {
        if (ev.pointerId !== this.aimStick.pointerId) return;
        ev.preventDefault();
        if (ev.pointerType === 'touch') this.lastTouchTime = performance.now();
        this._releaseAimStick(true);
      });

      zone.addEventListener('pointercancel', (ev) => {
        if (ev.pointerId !== this.aimStick.pointerId) return;
        ev.preventDefault();
        this._releaseAimStick(false);
      });
    }

    _releaseAimStick(shouldCast) {
      const zone = this.els.aimZone;
      const base = this.els.aimBase;
      const knob = this.els.aimKnob;
      const wasActive = this.aimStick.pointerId !== null;
      const wasDragged = this.aimStick.dragged;

      if (wasActive && zone) {
        try { zone.releasePointerCapture(this.aimStick.pointerId); } catch (_) {}
      }
      this.aimStick.pointerId = null;
      this.aimStick.dx = 0;
      this.aimStick.dy = 0;
      this.aimStick.dist = 0;
      this.aimStick.dragged = false;

      if (base) {
        base.classList.remove('active');
        base.style.left = '';
        base.style.top = '';
      }
      if (knob) {
        knob.style.transform = 'translate3d(0, 0, 0)';
      }

      if (wasActive && shouldCast && this.engine.state === 'playing') {
        if (!wasDragged) {
          this._aimAtNearestTarget();
        }
        Haptics.pulse(16);
        this.engine.castActiveSlot();
      }
    }

    _bindCanvasTouch() {
      const canvas = this.canvas;
      if (!canvas) return;

      canvas.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType !== 'touch' && ev.pointerType !== 'pen') return;
        this.lastTouchTime = performance.now();
        if (!this.enabled && this._readSavedPref() !== 'off') {
          this.setEnabled(true, false);
        }
        if (this.engine.state !== 'playing') return;
        ev.preventDefault();
        Runecaster.Audio.init();

        if (this.engine.isTyping) {
          this.ui.blurInput();
          this.engine.setTyping(false);
          return;
        }

        if (this.canvasTouch.pointerId !== null) return;
        this.canvasTouch.pointerId = ev.pointerId;
        this.canvasTouch.active = true;
        try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}

        const world = this._screenToWorld(ev.clientX, ev.clientY);
        this.engine.pointer.x = world.x;
        this.engine.pointer.y = world.y;
      });

      canvas.addEventListener('pointermove', (ev) => {
        if (ev.pointerId !== this.canvasTouch.pointerId) return;
        this.lastTouchTime = performance.now();
        ev.preventDefault();
        const world = this._screenToWorld(ev.clientX, ev.clientY);
        this.engine.pointer.x = world.x;
        this.engine.pointer.y = world.y;
      });

      const endCanvasTouch = (ev, doCast) => {
        if (ev.pointerId !== this.canvasTouch.pointerId) return;
        this.lastTouchTime = performance.now();
        ev.preventDefault();
        try { canvas.releasePointerCapture(ev.pointerId); } catch (_) {}
        const world = this._screenToWorld(ev.clientX, ev.clientY);
        this.engine.pointer.x = world.x;
        this.engine.pointer.y = world.y;
        this.canvasTouch.pointerId = null;
        this.canvasTouch.active = false;
        if (doCast && this.engine.state === 'playing' && !this.engine.isTyping) {
          Haptics.pulse(16);
          this.engine.castActiveSlot();
        }
      };

      canvas.addEventListener('pointerup', (ev) => endCanvasTouch(ev, true));
      canvas.addEventListener('pointercancel', (ev) => endCanvasTouch(ev, false));
    }

    _bindVisualViewport() {
      const vv = global.visualViewport;
      const app = this.els.app;
      if (!vv || !app) return;

      const syncKeyboardOffset = () => {
        // In native Android adjustResize mode, window.innerHeight shrinks with the keyboard automatically
        if (this.isNativeApp) {
          const isInputFocused = document.activeElement &&
            (document.activeElement.id === 'spell-input' ||
             document.activeElement.id === 'lex-search' ||
             document.activeElement.id === 'mp-join-input');
          document.body.classList.toggle('keyboard-open', Boolean(isInputFocused && this.engine.isTyping));
          app.style.setProperty('--kb-offset', '0px');
          return;
        }
        const kbHeight = Math.max(0, global.innerHeight - vv.height - vv.offsetTop);
        const isInputFocused = document.activeElement &&
          (document.activeElement.id === 'spell-input' ||
           document.activeElement.id === 'lex-search' ||
           document.activeElement.id === 'mp-join-input');
        const open = kbHeight > 70 && isInputFocused;
        document.body.classList.toggle('keyboard-open', open);
        app.style.setProperty('--kb-offset', open ? `${Math.round(kbHeight)}px` : '0px');
      };

      vv.addEventListener('resize', syncKeyboardOffset);
      vv.addEventListener('scroll', syncKeyboardOffset);
      document.addEventListener('focusin', () => setTimeout(syncKeyboardOffset, 80));
      document.addEventListener('focusout', () => setTimeout(syncKeyboardOffset, 100));
    }
  }

  Runecaster.TouchControls = TouchControls;
})(window);
