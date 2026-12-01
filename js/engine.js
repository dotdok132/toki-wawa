(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  class GameEngine {
    constructor() {
      this.width = 1280;
      this.height = 720;
      this.playBottomMargin = 144;

      this.state = 'menu';
      this.prevStateBeforeGrimoire = 'playing';
      this.mode = 'arena';
      this.sandboxInstantBrew = false;

      this.time = 0;
      this.hitstop = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;

      this.isTyping = false;
      this.pointer = { x: 640, y: 340, rmbDown: false, lmbDown: false };
      this.moveKeys = { up: false, down: false, left: false, right: false };
      this.moveVec = { x: 0, y: 0 };
      this.onTypingChange = null;

      this.player = null;
      this.enemies = [];
      this.projectiles = [];
      this.zones = [];
      this.turrets = [];
      this.walls = [];
      this.mines = [];
      this.minions = [];
      this.slashes = [];
      this.waves = [];
      this.beams = [];
      this.lightnings = [];
      this.manaOrbs = [];
      this.craters = [];
      this.particles = [];
      this.floatingTexts = [];
      this.pendingMeteors = [];
      this.pendingEchoes = [];
      this.lastCreated = [];

      this.nextOverwriteSlot = 0;
      this.wave = 1;
      this.scrollsCrafted = 0;
      this.spellsCast = 0;

      this.players = [];
      this.remotePlayer = null;
      this._activeCasterId = 'p1';
      this._pendingFnSync = {};
      this._guestTrails = new Map();
      this._lastSentInputKey = '';
      this._lastSentPtrKey = '';
      this._particleCursor = 0;
      this.mp = {
        active: false,
        role: null,
        subMode: 'coop',
        roomCode: '',
        scores: { p1: 0, p2: 0 },
        roundResetTimer: 0,
        roundBanner: '',
        syncAccum: 0,
        inputAccum: 0,
        pendingEvents: [],
      };

      this.waveDirector = {
        toSpawn: [],
        spawnTimer: 0,
        waveBannerTimer: 0,
      };

      this.onStateChange = null;
      this.onRequestFocusInput = null;
      this.onRequestBlurInput = null;
      this.onSlotFlash = null;
      this.onMpUpdate = null;
    }

    resize(width, height) {
      if (this.mp && this.mp.active) {
        this.width = 1280;
        this.height = 720;
        return;
      }
      this.width = Math.max(320, width);
      this.height = Math.max(360, height);
      if (this.player) {
        this.player.x = this._clampX(this.player.x);
        this.player.y = this._clampY(this.player.y);
      }
    }

    _clampX(x) {
      return Math.max(34, Math.min(this.width - 34, x));
    }

    _clampY(y) {
      const maxY = Math.max(150, this.height - this.playBottomMargin);
      return Math.max(66, Math.min(maxY, y));
    }

    _createEmptySlot(index) {
      return {
        index,
        status: 'empty',
        spell: null,
        brewProgress: 0,
        brewTime: 1,
        charges: 0,
        maxCharges: 0,
        cooldown: 0,
      };
    }

    _createPlayerObj(id, name, accentColor, x, y, isPvp = false) {
      const maxHp = isPvp ? 180 : 120;
      const maxMana = isPvp ? 120 : 100;
      const pl = {
        id,
        name,
        accentColor,
        x,
        y,
        targetX: x,
        targetY: y,
        hasMoveTarget: false,
        netTargetX: x,
        netTargetY: y,
        radius: 17,
        aimAngle: id === 'p2' ? Math.PI : 0,
        hp: maxHp,
        maxHp,
        mana: maxMana,
        maxMana,
        manaRegen: isPvp ? 18 : 14,
        speed: 235,
        slots: [
          this._createEmptySlot(0),
          this._createEmptySlot(1),
          this._createEmptySlot(2),
          this._createEmptySlot(3),
        ],
        activeSlot: 0,
        nextOverwriteSlot: 1,
        downed: false,
        invulnTimer: 0,
        hasteTimer: 0,
        shieldTimer: 0,
        shieldCharges: 0,
        shieldReflect: false,
        shieldColor: accentColor || '#67e8f9',
        typingSlowScale: 0.2,
        selfBurn: 0,
        selfPoison: 0,
        selfFreeze: 0,
        selfSlow: 0,
        selfStun: 0,
        knockVx: 0,
        knockVy: 0,
        hurtFlash: 0,
        pointer: { x: x + (id === 'p2' ? -120 : 120), y, rmbDown: false, lmbDown: false },
        moveKeys: { up: false, down: false, left: false, right: false },
        moveVec: { x: 0, y: 0 },
        isTyping: false,
        userFunctions: {},
        lastCreated: [],
      };
      const starter = Runecaster.Spells.compileSpell('sike seli');
      starter.charges = 3;
      starter.maxCharges = 3;
      pl.slots[0] = {
        index: 0,
        status: 'ready',
        spell: starter,
        brewProgress: starter.brewTime,
        brewTime: starter.brewTime,
        charges: 3,
        maxCharges: 3,
        cooldown: 0,
      };
      return pl;
    }

    _createPvpProxy(pl) {
      return {
        id: 'pvp_' + pl.id,
        isPlayerProxy: true,
        playerId: pl.id,
        type: 'mage',
        x: pl.x,
        y: pl.y,
        vx: 0,
        vy: 0,
        radius: pl.radius,
        hp: pl.hp,
        maxHp: pl.maxHp,
        speed: 0,
        damage: 0,
        color: pl.accentColor,
        statuses: Runecaster.Entities.createEnemy('dummy', pl.x, pl.y, 1).statuses,
        hitFlash: 0,
        _fusionCd: 0,
        armored: false,
        shieldHp: 0,
        shieldElement: null,
        isBoss: false,
        isDummy: false,
      };
    }

    _getPlayerById(id) {
      if (this.players && this.players.length > 0) {
        const found = this.players.find((pl) => pl.id === id);
        if (found) return found;
      }
      return this.player;
    }

    _getNearestAlivePlayer(x, y) {
      const list = (this.players && this.players.length > 0) ? this.players : (this.player ? [this.player] : []);
      let best = null;
      let bestD = Infinity;
      for (let i = 0; i < list.length; i++) {
        const pl = list[i];
        if (!pl || pl.downed || pl.hp <= 0) continue;
        const d = Math.hypot(pl.x - x, pl.y - y);
        if (d < bestD) { bestD = d; best = pl; }
      }
      return best || this.player;
    }

    _withCaster(caster, fn) {
      if (!caster) return fn();
      const prevPlayer = this.player;
      const prevPointer = this.pointer;
      const prevCasterId = this._activeCasterId;
      const prevOverwrite = this.nextOverwriteSlot;
      this.player = caster;
      if (caster.id !== 'p1' && caster.pointer) {
        this.pointer = caster.pointer;
      }
      this._activeCasterId = caster.id || 'p1';
      this.nextOverwriteSlot = caster.nextOverwriteSlot !== undefined ? caster.nextOverwriteSlot : 1;
      try {
        return fn();
      } finally {
        caster.nextOverwriteSlot = this.nextOverwriteSlot;
        this.player = prevPlayer;
        this.pointer = prevPointer;
        this._activeCasterId = prevCasterId;
        this.nextOverwriteSlot = prevOverwrite;
      }
    }

    _shouldIgnoreTarget(en, ownerId) {
      return Boolean(en && en.isPlayerProxy && ownerId && en.playerId === ownerId);
    }

    _isLocalPlayer(p) {
      if (!this.mp || !this.mp.active) return true;
      const localId = this.mp.role === 'guest' ? 'p2' : 'p1';
      return Boolean(p && p.id === localId);
    }

    _definePlayerFunction(p, fnName, fnBody) {
      const cleanName = String(fnName || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
      const cleanBody = String(fnBody || '').trim();
      if (!cleanName || !cleanBody) return false;
      if (p) {
        if (!p.userFunctions) p.userFunctions = {};
        p.userFunctions[cleanName] = cleanBody;
      }
      if (!p || this._isLocalPlayer(p)) {
        Runecaster.Spells.defineFunction(cleanName, cleanBody);
      }
      return true;
    }

    _isHostileProjectile(pr, ownerId) {
      return Boolean(pr && (pr.fromEnemy || (ownerId && pr.ownerId && pr.ownerId !== ownerId)));
    }

    _applyProxyEffect(en, opts) {
      if (!en || !en.isPlayerProxy || !opts) return;
      const tp = this._getPlayerById(en.playerId);
      if (!tp || tp.hp <= 0 || tp.invulnTimer > 0) return;
      if (opts.freeze > 0) tp.selfFreeze = Math.max(tp.selfFreeze, Math.min(1.4, opts.freeze));
      if (opts.stun > 0) tp.selfStun = Math.max(tp.selfStun, Math.min(1.1, opts.stun));
      if (opts.slow > 0) tp.selfSlow = Math.max(tp.selfSlow, Math.min(2.0, opts.slow));
      if (opts.burn > 0) tp.selfBurn = Math.max(tp.selfBurn, Math.min(3.5, opts.burn));
      if (opts.poison > 0) tp.selfPoison = Math.max(tp.selfPoison, Math.min(3.5, opts.poison));
      if (opts.knockVx) tp.knockVx += opts.knockVx;
      if (opts.knockVy) tp.knockVy += opts.knockVy;
    }

    startGame(mode = 'arena') {
      if (Runecaster.Spells && Runecaster.Spells.clearUserFunctions) {
        Runecaster.Spells.clearUserFunctions();
      }
      this.mp.active = false;
      this.mp.role = null;
      this.mp.pendingEvents = [];
      this.mp.roundBanner = '';
      this.mp.roundResetTimer = 0;
      this.remotePlayer = null;
      this._activeCasterId = 'p1';
      this._pendingFnSync = {};
      this._guestTrails.clear();
      this._lastSentInputKey = '';
      this._lastSentPtrKey = '';
      this._particleCursor = 0;

      this.mode = mode;
      this.state = 'playing';
      this.time = 0;
      this.hitstop = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.isTyping = false;

      const cx = this.width / 2;
      const cy = (this.height - this.playBottomMargin) / 2 + 20;

      this.player = this._createPlayerObj('p1', 'Маг 1', '#38bdf8', cx, cy, false);
      this.players = [this.player];

      this.enemies = [];
      this.projectiles = [];
      this.zones = [];
      this.turrets = [];
      this.walls = [];
      this.mines = [];
      this.minions = [];
      this.slashes = [];
      this.waves = [];
      this.beams = [];
      this.lightnings = [];
      this.manaOrbs = [];
      this.craters = [];
      this.particles = [];
      this.floatingTexts = [];
      this.pendingMeteors = [];
      this.pendingEchoes = [];
      this.lastCreated = [];

      this.nextOverwriteSlot = 1;
      this.wave = 1;
      this.scrollsCrafted = 0;
      this.spellsCast = 0;

      if (mode === 'sandbox') {
        this.spawnSandboxSetup();
      } else {
        this._startWave(1);
      }

      if (this.onStateChange) this.onStateChange(this.state);
    }

    startMultiplayer(role, subMode = 'coop', roomCode = '') {
      if (Runecaster.Spells && Runecaster.Spells.clearUserFunctions) {
        Runecaster.Spells.clearUserFunctions();
      }
      this._pendingFnSync = {};
      this._guestTrails.clear();
      this._lastSentInputKey = '';
      this._lastSentPtrKey = '';
      this._particleCursor = 0;
      this.width = 1280;
      this.height = 720;
      this.mode = subMode === 'pvp' ? 'mp_pvp' : 'mp_coop';
      this.state = 'playing';
      this.time = 0;
      this.hitstop = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.isTyping = false;
      this.moveKeys = { up: false, down: false, left: false, right: false };
      this.moveVec = { x: 0, y: 0 };

      this.mp = {
        active: true,
        role,
        subMode: subMode === 'pvp' ? 'pvp' : 'coop',
        roomCode: roomCode || '',
        scores: { p1: 0, p2: 0 },
        roundResetTimer: 0,
        roundBanner: '',
        syncAccum: 0,
        inputAccum: 0,
        pendingEvents: [],
      };

      const cy = (this.height - this.playBottomMargin) * 0.5 + 15;
      const isPvp = this.mp.subMode === 'pvp';
      const p1 = this._createPlayerObj('p1', 'Маг 1', '#38bdf8', 320, cy, isPvp);
      const p2 = this._createPlayerObj('p2', 'Маг 2', '#e879f9', 960, cy, isPvp);
      this.players = [p1, p2];

      if (role === 'host') {
        this.player = p1;
        this.remotePlayer = p2;
        this._activeCasterId = 'p1';
      } else {
        this.player = p2;
        this.remotePlayer = p1;
        this._activeCasterId = 'p2';
      }

      this.enemies = [];
      this.projectiles = [];
      this.zones = [];
      this.turrets = [];
      this.walls = [];
      this.mines = [];
      this.minions = [];
      this.slashes = [];
      this.waves = [];
      this.beams = [];
      this.lightnings = [];
      this.manaOrbs = [];
      this.craters = [];
      this.particles = [];
      this.floatingTexts = [];
      this.pendingMeteors = [];
      this.pendingEchoes = [];
      this.lastCreated = [];
      this.nextOverwriteSlot = 1;
      this.wave = 1;
      this.scrollsCrafted = 0;
      this.spellsCast = 0;

      if (role === 'host') {
        if (isPvp) {
          this.enemies = [this._createPvpProxy(p1), this._createPvpProxy(p2)];
          this._addFloatingText(this.width * 0.5, cy - 80, 'ДУЭЛЬ МАГОВ — БОЙ!', '#fde047', 1.3, -24);
        } else {
          this._startWave(1);
        }
        if (Runecaster.Net && Runecaster.Net.send) {
          Runecaster.Net.send({ type: 'welcome', subMode: this.mp.subMode, width: this.width, height: this.height });
        }
      }

      if (this.onStateChange) this.onStateChange(this.state);
      if (this.onMpUpdate) this.onMpUpdate();
    }

    restartMultiplayerMatch() {
      if (!this.mp.active) return;
      if (this.mp.role === 'guest') {
        if (Runecaster.Net && Runecaster.Net.send) {
          Runecaster.Net.send({ type: 'request_restart' });
        }
        return;
      }
      const sub = this.mp.subMode;
      const code = this.mp.roomCode;
      this.startMultiplayer('host', sub, code);
      if (Runecaster.Net && Runecaster.Net.send) {
        Runecaster.Net.send({ type: 'restart', subMode: sub });
      }
    }

    leaveMultiplayer() {
      this.mp.active = false;
      this.mp.role = null;
      this.mp.pendingEvents = [];
      this.remotePlayer = null;
      this.players = [];
      this.state = 'menu';
      if (Runecaster.Net && Runecaster.Net.disconnect) {
        Runecaster.Net.disconnect(true);
      }
      if (this.onStateChange) this.onStateChange('menu');
    }

    spawnSandboxSetup() {
      this.enemies = [];
      const cy = Math.max(160, (this.height - this.playBottomMargin) * 0.42);
      const positions = [
        [this.width * 0.28, cy - 55],
        [this.width * 0.72, cy - 55],
        [this.width * 0.5, cy - 110],
      ];
      positions.forEach(([x, y]) => {
        this.enemies.push(Runecaster.Entities.createEnemy('dummy', x, y, 1));
      });
      this._addFloatingText(this.player.x, this.player.y - 45, 'ПОЛИГОН: БЕСКОНЕЧНАЯ МАНА', '#38bdf8', 1.15);
    }

    sandboxSpawnPack(kind) {
      if (this.mode !== 'sandbox') return;
      const cx = this.width * 0.5;
      const cy = Math.max(150, (this.height - this.playBottomMargin) * 0.35);
      if (kind === 'pack') {
        const types = ['swarmer', 'swarmer', 'archer', 'splitter', 'charger'];
        for (let i = 0; i < types.length; i++) {
          const ang = (i / types.length) * Math.PI * 2;
          this.enemies.push(
            Runecaster.Entities.createEnemy(
              types[i],
              this._clampX(cx + Math.cos(ang) * 210),
              this._clampY(cy + Math.sin(ang) * 110),
              2
            )
          );
        }
      } else if (kind === 'wardens') {
        ['fire', 'ice', 'lightning', 'void'].forEach((el, i) => {
          this.enemies.push(
            Runecaster.Entities.createEnemy('warden', this._clampX(this.width * (0.24 + i * 0.17)), this._clampY(cy), 3, {
              shieldElement: el,
            })
          );
        });
      } else if (kind === 'golem') {
        this.enemies.push(Runecaster.Entities.createEnemy('golem', cx, cy, 3));
      } else if (kind === 'boss') {
        this.enemies.push(Runecaster.Entities.createEnemy('boss', cx, Math.max(120, cy - 40), 3));
      } else if (kind === 'clear') {
        this.spawnSandboxSetup();
      }
    }

    _startWave(waveNum) {
      this.wave = waveNum;
      this.waveDirector.waveBannerTimer = 2.4;
      const list = [];

      if (waveNum % 3 === 0) {
        list.push('boss');
      }

      const count = 5 + Math.floor(waveNum * 2.3);
      for (let i = 0; i < count; i++) {
        const r = Math.random();
        if (waveNum === 1) {
          list.push(r < 0.72 ? 'swarmer' : 'archer');
        } else if (waveNum === 2) {
          if (r < 0.42) list.push('swarmer');
          else if (r < 0.7) list.push('archer');
          else list.push('warden');
        } else {
          if (r < 0.3) list.push('swarmer');
          else if (r < 0.48) list.push('archer');
          else if (r < 0.65) list.push('warden');
          else if (r < 0.79) list.push('splitter');
          else if (r < 0.91) list.push('charger');
          else list.push('golem');
        }
      }

      this.waveDirector.toSpawn = list;
      this.waveDirector.spawnTimer = 1.2;
      if (this.mp.active && this.mp.subMode === 'coop') {
        for (let i = 0; i < this.players.length; i++) {
          const pl = this.players[i];
          if (pl.downed || pl.hp <= 0) {
            pl.downed = false;
            pl.hp = Math.round(pl.maxHp * 0.65);
            pl.mana = pl.maxMana;
            this._addFloatingText(pl.x, pl.y - 42, 'ВОЗРОЖДЕНИЕ!', '#4ade80', 1.15);
          }
        }
      }
      Runecaster.Audio.playWaveClear();
    }

    _spawnFromEdge(type) {
      const margin = 24;
      const maxY = this.height - this.playBottomMargin - margin;
      const side = Math.floor(Math.random() * 4);
      let x = this.width / 2;
      let y = 80;
      if (side === 0) {
        x = margin + Math.random() * (this.width - margin * 2);
        y = 66;
      } else if (side === 1) {
        x = this.width - margin;
        y = 75 + Math.random() * Math.max(80, maxY - 75);
      } else if (side === 2) {
        x = margin + Math.random() * (this.width - margin * 2);
        y = maxY;
      } else {
        x = margin;
        y = 75 + Math.random() * Math.max(80, maxY - 75);
      }

      const enemy = Runecaster.Entities.createEnemy(type, x, y, this.wave);
      this.enemies.push(enemy);
      this._spawnBurst(x, y, enemy.color, 10, 90);
    }

    setTyping(active) {
      if (this.isTyping === active) return;
      this.isTyping = active;
      if (active) {
        this.moveKeys = { up: false, down: false, left: false, right: false };
        this.moveVec = { x: 0, y: 0 };
      }
      if (this.onTypingChange) this.onTypingChange(active);
    }

    submitSpellDescription(rawText, preferredSlot = null) {
      const p = this.player;
      const isLocal = this._isLocalPlayer(p);
      const canRun = this.state === 'playing' || (!isLocal && this.mp.active && this.mp.role === 'host' && (this.state === 'grimoire' || this.state === 'paused'));
      if (!p || !canRun) return null;

      const text = String(rawText || '').trim();
      if (!text) {
        if (isLocal) {
          this.setTyping(false);
          if (this.onRequestBlurInput) this.onRequestBlurInput();
        }
        return null;
      }

      if (this.mp.active && this.mp.role === 'guest') {
        const preview = Runecaster.Spells.compileSpell(text, p.userFunctions);
        if (preview.valid && preview.isDefineOnly && (!preview.backfire || preview.backfire.severity !== 'major')) {
          this._definePlayerFunction(p, preview.fnName, preview.fnBody);
          if (!this._pendingFnSync) this._pendingFnSync = {};
          this._pendingFnSync[preview.fnName] = { body: preview.fnBody, expiresAt: Date.now() + 3000 };
        }
        if (Runecaster.Net && Runecaster.Net.send) {
          Runecaster.Net.send({
            type: 'submit_spell',
            text,
            slotIdx: preferredSlot,
            userFunctions: { ...(p.userFunctions || {}) },
          });
        }
        this.setTyping(false);
        if (this.onRequestBlurInput) this.onRequestBlurInput();
        return { forwarded: true };
      }

      const spell = Runecaster.Spells.compileSpell(text, p.userFunctions);
      if (!spell.valid) {
        const reason = (spell.backfire && spell.backfire.reasons[0]) || 'Неизвестные слова';
        this._triggerFriendlyFire(null, reason, 'gibberish');
        if (isLocal) {
          this.setTyping(false);
          if (this.onRequestBlurInput) this.onRequestBlurInput();
        }
        return null;
      }

      if (spell.isDefineOnly && (!spell.backfire || spell.backfire.severity !== 'major')) {
        this._definePlayerFunction(p, spell.fnName, spell.fnBody);
        if (isLocal) Runecaster.Audio.playBrewReady();
        this._addFloatingText(p.x, p.y - 42, `ФУНКЦИЯ «${spell.fnName}» СОХРАНЕНА!`, '#a78bfa', 1.05);
        if (isLocal) {
          this.setTyping(false);
          if (this.onRequestBlurInput) this.onRequestBlurInput();
        }
        return { isMeta: true };
      }

      let slotIdx = preferredSlot;
      if (slotIdx === null || slotIdx === undefined) {
        const emptySlot = p.slots.find((s) => s.status === 'empty');
        if (emptySlot) {
          slotIdx = emptySlot.index;
        } else {
          slotIdx = this.nextOverwriteSlot % 4;
          this.nextOverwriteSlot++;
        }
      }

      const instant = this.mode === 'sandbox' && this.sandboxInstantBrew;
      const brewMult = (this.mp.active && this.mp.subMode === 'pvp') ? 0.75 : 1.0;
      const slot = p.slots[slotIdx];
      slot.spell = spell;
      slot.brewTime = instant ? 0.05 : +(spell.brewTime * brewMult).toFixed(2);
      slot.brewProgress = instant ? slot.brewTime : 0;
      slot.charges = spell.charges;
      slot.maxCharges = spell.charges;
      slot.cooldown = 0;
      slot.status = instant ? 'ready' : 'brewing';
      p.activeSlot = slotIdx;

      this.scrollsCrafted++;

      if (instant) {
        if (isLocal) Runecaster.Audio.playBrewReady();
        this._addFloatingText(p.x, p.y - 38, `ГОТОВО [${slotIdx + 1}]: ${spell.displayName}`, spell.color, 1.0);
      } else {
        if (isLocal) Runecaster.Audio.playBrewStart();
        this._addFloatingText(p.x, p.y - 38, `ЗАГОТОВКА [${slotIdx + 1}]…`, spell.color, 0.95);
      }

      if (isLocal) {
        this.setTyping(false);
        if (this.onRequestBlurInput) this.onRequestBlurInput();
      }
      return slot;
    }

    handleKeyDown(e) {
      const code = e.code;

      if (code === 'KeyM' && !this.isTyping) {
        Runecaster.Audio.toggleMute();
        return;
      }

      if (code === 'Tab') {
        e.preventDefault();
        if (this.state === 'playing' || this.state === 'paused') {
          this.setTyping(false);
          if (this.onRequestBlurInput) this.onRequestBlurInput();
          this.prevStateBeforeGrimoire = this.state;
          this.state = 'grimoire';
          if (this.onStateChange) this.onStateChange(this.state);
        } else if (this.state === 'grimoire') {
          this.state = this.prevStateBeforeGrimoire || 'playing';
          if (this.onStateChange) this.onStateChange(this.state);
        }
        return;
      }

      if (code === 'Escape') {
        if (this.isTyping) {
          this.setTyping(false);
          if (this.onRequestBlurInput) this.onRequestBlurInput();
          return;
        }
        if (this.state === 'grimoire') {
          this.state = this.prevStateBeforeGrimoire || 'playing';
          if (this.onStateChange) this.onStateChange(this.state);
        } else if (this.state === 'playing') {
          this.state = 'paused';
          if (this.onStateChange) this.onStateChange(this.state);
        } else if (this.state === 'paused') {
          this.state = 'playing';
          if (this.onStateChange) this.onStateChange(this.state);
        }
        return;
      }

      if (this.state !== 'playing' || !this.player || this.isTyping) return;

      Runecaster.Audio.init();

      if (code === 'Enter') {
        e.preventDefault();
        this.setTyping(true);
        if (this.onRequestFocusInput) this.onRequestFocusInput();
        return;
      }

      if (code === 'KeyW' || code === 'ArrowUp') { this.moveKeys.up = true; return; }
      if (code === 'KeyS' || code === 'ArrowDown') { this.moveKeys.down = true; return; }
      if (code === 'KeyA' || code === 'ArrowLeft') { this.moveKeys.left = true; return; }
      if (code === 'KeyD' || code === 'ArrowRight') { this.moveKeys.right = true; return; }

      const slotMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
      if (slotMap[code] !== undefined) {
        this.castSlot(slotMap[code]);
      }
    }

    handleKeyUp(e) {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') this.moveKeys.up = false;
      if (code === 'KeyS' || code === 'ArrowDown') this.moveKeys.down = false;
      if (code === 'KeyA' || code === 'ArrowLeft') this.moveKeys.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') this.moveKeys.right = false;
    }

    selectSlot(slotIdx) {
      if (!this.player) return;
      if (slotIdx < 0 || slotIdx >= this.player.slots.length) return;
      this.player.activeSlot = slotIdx;
      if (this.onSlotFlash) this.onSlotFlash(slotIdx);
    }

    castActiveSlot() {
      if (!this.player) return;
      const p = this.player;
      let idx = p.activeSlot;
      if (!p.slots[idx] || p.slots[idx].status !== 'ready') {
        const ready = p.slots.find((s) => s.status === 'ready');
        if (ready) idx = ready.index;
      }
      this.castSlot(idx);
    }

    castSlot(slotIdx) {
      const p = this.player;
      const isLocal = this._isLocalPlayer(p);
      const canRun = this.state === 'playing' || (!isLocal && this.mp.active && this.mp.role === 'host' && (this.state === 'grimoire' || this.state === 'paused'));
      if (!p || !canRun) return;
      if (p.downed || p.hp <= 0) return;
      if (this.mp.active && this.mp.subMode === 'pvp' && this.mp.roundResetTimer > 0) return;
      if (this.mp.active && this.mp.role === 'guest') {
        p.activeSlot = slotIdx;
        const gSlot = p.slots[slotIdx];
        if (gSlot && gSlot.status === 'ready' && this.onSlotFlash) this.onSlotFlash(slotIdx);
        if (Runecaster.Net && Runecaster.Net.send) {
          Runecaster.Net.send({
            type: 'cast_slot',
            slotIdx,
            pointer: { x: Math.round(this.pointer.x), y: Math.round(this.pointer.y) },
          });
        }
        return;
      }
      const slot = p.slots[slotIdx];
      if (!slot) return;

      p.activeSlot = slotIdx;

      if (slot.status === 'empty') {
        if (isLocal) Runecaster.Audio.playCooldownFail();
        this._addFloatingText(p.x, p.y - 34, `Слот ${slotIdx + 1} пуст — нажми [Enter]`, '#94a3b8', 0.9, -28);
        return;
      }

      if (slot.status === 'brewing') {
        if (isLocal) Runecaster.Audio.playCooldownFail();
        const left = Math.max(0.1, slot.brewTime - slot.brewProgress).toFixed(1);
        this._addFloatingText(p.x, p.y - 34, `Заготовка (${left}с)…`, slot.spell.color, 0.9, -28);
        return;
      }

      if (slot.cooldown > 0) {
        if (isLocal) Runecaster.Audio.playCooldownFail();
        return;
      }

      const spell = slot.spell;
      const freeMana = this.mode === 'sandbox';
      if (!freeMana && p.mana < spell.manaCost) {
        if (isLocal) Runecaster.Audio.playCooldownFail();
        this._addFloatingText(p.x, p.y - 34, 'Мало маны!', '#38bdf8', 0.95, -28);
        return;
      }

      if (!freeMana) p.mana -= spell.manaCost;
      slot.cooldown = spell.cooldown;
      slot.charges--;

      this.spellsCast++;
      if (isLocal && this.onSlotFlash) this.onSlotFlash(slotIdx);

      const angle = Math.atan2(this.pointer.y - p.y, this.pointer.x - p.x);
      p.aimAngle = angle;

      if (spell.backfire && spell.backfire.severity === 'major') {
        Runecaster.Audio.playCast(spell);
        this._triggerFriendlyFire(spell, spell.backfire.reasons[0], 'major');
      } else {
        let castMult = 1.0;
        if (spell.backfire && spell.backfire.severity === 'minor') {
          this._triggerFriendlyFire(spell, spell.backfire.reasons[0], 'minor');
          castMult = 0.75;
        }

        const steps = spell.steps && spell.steps.length ? spell.steps : [spell];
        if (spell.modifiers && spell.modifiers.invuln && !steps[0].selfHarm) {
          p.invulnTimer = Math.max(p.invulnTimer, 1.8);
          this._addFloatingText(p.x, p.y - 44, 'НЕУЯЗВИМОСТЬ!', '#fef08a', 1.0);
        }

        this._executeStep(steps[0], p.x, p.y, this.pointer.x, this.pointer.y, castMult, false, 0);

        let accDelay = 0;
        for (let s = 1; s < steps.length; s++) {
          const st = steps[s];
          if (st.kind === 'hook' || st.kind === 'define_fn') {
            this._executeStep(st, p.x, p.y, this.pointer.x, this.pointer.y, castMult, false, 0);
            continue;
          }
          accDelay += st.kind === 'mutate' ? 0.18 : 0.3;
          this.pendingEchoes.push({
            delay: accDelay,
            spell: st,
            ox: p.x,
            oy: p.y,
            tx: this.pointer.x,
            ty: this.pointer.y,
            mult: castMult,
            playSound: st.kind !== 'mutate',
            isEcho: false,
            hookDepth: 0,
            casterId: p.id || 'p1',
          });
        }

        if (spell.modifiers && spell.modifiers.echo && !steps[0].selfHarm && steps[0].kind === 'spell') {
          this.pendingEchoes.push({
            delay: accDelay + 0.25,
            spell: steps[0],
            ox: p.x,
            oy: p.y,
            tx: this.pointer.x,
            ty: this.pointer.y,
            mult: 0.65 * castMult,
            playSound: false,
            isEcho: true,
            hookDepth: 0,
            casterId: p.id || 'p1',
          });
        }

        Runecaster.Audio.playCast(spell);
      }

      if (slot.charges <= 0) {
        p.slots[slotIdx] = this._createEmptySlot(slotIdx);
        const nextReady = p.slots.find((s) => s.status === 'ready');
        if (nextReady) p.activeSlot = nextReady.index;
      }
    }

    _executeStep(step, ox, oy, tx, ty, mult, isEcho, hookDepth = 0) {
      if (!step) return;
      const casterId = this._activeCasterId || (this.player && this.player.id) || 'p1';
      if (step.kind === 'define_fn') {
        this._definePlayerFunction(this.player, step.fnName, step.fnBody);
        return;
      }
      if (step.kind === 'mutate') {
        this._executeMutateStep(step, ox, oy, tx, ty);
        return;
      }
      if (step.kind === 'hook') {
        this._executeHookStep(step);
        return;
      }
      if (step.kind === 'loop') {
        const cnt = Math.min(8, Math.max(1, step.count || 2));
        const body = step.bodySteps || [];
        for (let iter = 0; iter < cnt; iter++) {
          if (iter === 0) {
            for (let b = 0; b < body.length; b++) {
              this._executeStep(body[b], ox, oy, tx, ty, mult, isEcho, hookDepth);
            }
          } else {
            for (let b = 0; b < body.length; b++) {
              const st = body[b];
              if (st.kind === 'hook' || st.kind === 'define_fn') {
                this._executeStep(st, ox, oy, tx, ty, mult, isEcho, hookDepth);
              } else {
                this.pendingEchoes.push({
                  delay: iter * 0.22 + b * 0.08,
                  spell: st,
                  ox,
                  oy,
                  tx,
                  ty,
                  mult,
                  playSound: b === 0,
                  isEcho,
                  hookDepth,
                  casterId,
                });
              }
            }
          }
        }
        return;
      }
      if (step.kind === 'if') {
        const ok = this._evaluateCondition(step.condition);
        const branch = ok ? (step.thenSteps || []) : (step.elseSteps || []);
        for (let b = 0; b < branch.length; b++) {
          const st = branch[b];
          if (b === 0 || st.kind === 'hook' || st.kind === 'define_fn') {
            this._executeStep(st, ox, oy, tx, ty, mult, isEcho, hookDepth);
          } else {
            this.pendingEchoes.push({
              delay: b * 0.18,
              spell: st,
              ox,
              oy,
              tx,
              ty,
              mult,
              playSound: false,
              isEcho,
              hookDepth,
              casterId,
            });
          }
        }
        return;
      }

      const ownerId = casterId;
      if (step.kind === 'spell') step._ownerId = ownerId;

      const p0 = this.projectiles.length;
      const z0 = this.zones.length;
      const t0 = this.turrets.length;
      const w0 = this.walls.length;
      const m0 = this.mines.length;
      const mn0 = this.minions.length;
      const mt0 = this.pendingMeteors.length;

      this._executeSpell(step, ox, oy, tx, ty, mult, isEcho);

      const created = [];
      for (let i = p0; i < this.projectiles.length; i++) created.push(this.projectiles[i]);
      for (let i = z0; i < this.zones.length; i++) created.push(this.zones[i]);
      for (let i = t0; i < this.turrets.length; i++) created.push(this.turrets[i]);
      for (let i = w0; i < this.walls.length; i++) created.push(this.walls[i]);
      for (let i = m0; i < this.mines.length; i++) created.push(this.mines[i]);
      for (let i = mn0; i < this.minions.length; i++) created.push(this.minions[i]);
      for (let i = mt0; i < this.pendingMeteors.length; i++) created.push(this.pendingMeteors[i]);

      if (created.length > 0) {
        for (let i = 0; i < created.length; i++) {
          const ent = created[i];
          if (step.tag) ent.tag = step.tag;
          if (step.headWord) ent.tokiWord = step.headWord;
          ent.ownerId = ownerId;
          ent.hookDepth = hookDepth;
          if (!ent.hooks) ent.hooks = [];
        }
        if (this.player) this.player.lastCreated = created;
        this.lastCreated = created;
      }
    }

    _collectPlayerEntities(ownerId = null) {
      const effOwner = ownerId !== null
        ? ownerId
        : (this.mp && this.mp.active ? (this._activeCasterId || (this.player && this.player.id) || null) : null);
      const belongs = (ent) => !effOwner || !ent.ownerId || ent.ownerId === effOwner;
      const items = [];
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        if (!pr.fromEnemy && belongs(pr)) items.push({ type: 'projectile', obj: pr, x: pr.x, y: pr.y });
      }
      for (let i = 0; i < this.zones.length; i++) {
        if (belongs(this.zones[i])) items.push({ type: 'zone', obj: this.zones[i], x: this.zones[i].x, y: this.zones[i].y });
      }
      for (let i = 0; i < this.turrets.length; i++) {
        if (belongs(this.turrets[i])) items.push({ type: 'turret', obj: this.turrets[i], x: this.turrets[i].x, y: this.turrets[i].y });
      }
      for (let i = 0; i < this.walls.length; i++) {
        const w = this.walls[i];
        if (belongs(w)) items.push({ type: 'wall', obj: w, x: (w.x1 + w.x2) * 0.5, y: (w.y1 + w.y2) * 0.5 });
      }
      for (let i = 0; i < this.mines.length; i++) {
        if (belongs(this.mines[i])) items.push({ type: 'mine', obj: this.mines[i], x: this.mines[i].x, y: this.mines[i].y });
      }
      for (let i = 0; i < this.minions.length; i++) {
        if (belongs(this.minions[i])) items.push({ type: 'minion', obj: this.minions[i], x: this.minions[i].x, y: this.minions[i].y });
      }
      for (let i = 0; i < this.pendingMeteors.length; i++) {
        if (belongs(this.pendingMeteors[i])) items.push({ type: 'meteor', obj: this.pendingMeteors[i], x: this.pendingMeteors[i].x, y: this.pendingMeteors[i].y });
      }
      return items;
    }

    _selectObjects(selector, cx, cy, ownerId = null) {
      if (!selector) return [];
      const effOwner = ownerId !== null
        ? ownerId
        : (this.mp && this.mp.active ? (this._activeCasterId || (this.player && this.player.id) || null) : null);
      const all = this._collectPlayerEntities(effOwner);
      if (selector.mode === 'last') {
        const ownerP = effOwner ? this._getPlayerById(effOwner) : this.player;
        const lastList = (ownerP && ownerP.lastCreated) || this.lastCreated || [];
        const lastSet = new Set(lastList);
        return all.filter((it) => lastSet.has(it.obj));
      }
      if (selector.mode === 'tag') {
        return all.filter((it) => it.obj.tag === selector.tag && (!selector.kind || it.type === selector.kind));
      }
      if (selector.mode === 'kind_all') {
        return all.filter((it) => it.type === selector.kind || (selector.tokiWord && it.obj.tokiWord === selector.tokiWord));
      }
      if (selector.mode === 'kind_nearest') {
        const matching = all.filter((it) => it.type === selector.kind || (selector.tokiWord && it.obj.tokiWord === selector.tokiWord));
        if (matching.length <= 1) return matching;
        matching.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
        return [matching[0]];
      }
      return [];
    }

    _removeEntity(item) {
      const removeFrom = (arr) => {
        const idx = arr.indexOf(item.obj);
        if (idx >= 0) arr.splice(idx, 1);
      };
      if (item.type === 'projectile') removeFrom(this.projectiles);
      else if (item.type === 'zone') removeFrom(this.zones);
      else if (item.type === 'turret') removeFrom(this.turrets);
      else if (item.type === 'wall') removeFrom(this.walls);
      else if (item.type === 'mine') removeFrom(this.mines);
      else if (item.type === 'minion') removeFrom(this.minions);
      else if (item.type === 'meteor') removeFrom(this.pendingMeteors);
    }

    _executeMutateStep(step, ox, oy, tx, ty) {
      const p = this.player;
      const ownerId = this._activeCasterId || (p && p.id) || 'p1';
      const cx = this._clampX(tx);
      const cy = this._clampY(ty);
      const matched = this._selectObjects(step.selector, cx, cy, ownerId);
      if (matched.length === 0) {
        if (p) this._addFloatingText(p.x, p.y - 36, `Нет объектов: ${step.selector ? step.selector.label : 'ni'}`, '#94a3b8', 0.9);
        return;
      }

      const ops = step.ops || [];
      const newClones = [];
      const replacedLast = [];

      for (let i = 0; i < matched.length; i++) {
        const item = matched[i];
        const obj = item.obj;

        if (ops.includes('dismiss')) {
          this._removeEntity(item);
          if (p) p.mana = Math.min(p.maxMana, p.mana + 4);
          this._spawnBurst(item.x, item.y, '#94a3b8', 8, 90);
          continue;
        }

        if (ops.includes('detonate')) {
          this._removeEntity(item);
          const blastRad = Math.max(95, obj.blastRadius || (obj.radius ? obj.radius * 1.4 : 110));
          const blastDmg = Math.max(40, Math.round((obj.damage || 45) * 1.35));
          const col = obj.color || '#f43f5e';
          const detOwner = obj.ownerId || ownerId;
          const detSpell = obj.spellRef ? { ...obj.spellRef, _ownerId: detOwner } : { _ownerId: detOwner };
          if (this.craters.length >= 18) this.craters.shift();
          this.craters.push({ x: item.x, y: item.y, radius: blastRad * 0.6, life: 5.5, maxLife: 5.5 });
          this.waves.push({ x: item.x, y: item.y, radius: 10, maxRadius: blastRad, color: col, life: 0.34, maxLife: 0.34 });
          this._spawnBurst(item.x, item.y, col, 20, 220);
          this._areaSpellHit(item.x, item.y, blastRad, blastDmg, detSpell);
          this._fireEntityHooks(obj, 'expire', item.x, item.y, item.x, item.y);
          Runecaster.Audio.playReaction('overload');
          continue;
        }

        if (ops.includes('transmute') && step.transmuteForm) {
          const oldTag = obj.tag;
          const oldDepth = obj.hookDepth || 0;
          const prevLast = this.lastCreated;
          this._removeEntity(item);
          const elToToki = {
            fire: 'seli', ice: 'lete', lightning: 'wawa', void: 'pimeja',
            poison: 'jaki', light: 'suno', water: 'telo', earth: 'kiwen',
            wind: 'kon', blood: 'moli', nature: 'kasi', time: 'tenpo',
            cosmic: 'mun', sound: 'kalama', mind: 'pilin',
          };
          const elWord = step.elements && step.elements.length ? (elToToki[step.elements[0]] || '') : '';
          const fakeStep = Runecaster.Spells.compileSpell(
            `${step.transmuteWord || 'sike'} ${elWord}`.trim()
          );
          if (fakeStep && fakeStep.valid) {
            fakeStep.form = step.transmuteForm;
            fakeStep.tag = oldTag;
            fakeStep.headWord = step.transmuteWord || null;
            this._executeStep(fakeStep, item.x, item.y, cx, cy, 1.0, false, oldDepth);
            if (this.lastCreated && this.lastCreated !== prevLast) {
              for (let k = 0; k < this.lastCreated.length; k++) {
                const spawned = this.lastCreated[k];
                if (item.type !== 'meteor' && spawned.x !== undefined && spawned.y !== undefined && step.transmuteForm !== 'projectile') {
                  spawned.x = item.x;
                  spawned.y = item.y;
                }
                replacedLast.push(spawned);
              }
            }
          }
          this._spawnBurst(item.x, item.y, '#c084fc', 14, 150);
          continue;
        }

        if (ops.includes('enlarge')) {
          if (obj.radius) obj.radius = Math.min(340, Math.round(obj.radius * 1.55));
          if (obj.blastRadius) obj.blastRadius = Math.min(340, Math.round(obj.blastRadius * 1.5));
          if (obj.damage) obj.damage = Math.round(obj.damage * 1.45);
        }
        if (ops.includes('colossal')) {
          if (obj.radius) obj.radius = Math.min(380, Math.round(obj.radius * 1.9));
          if (obj.blastRadius) obj.blastRadius = Math.min(380, Math.round(obj.blastRadius * 1.8));
          if (obj.damage) obj.damage = Math.round(obj.damage * 1.8);
        }
        if (ops.includes('shrink')) {
          if (obj.radius) obj.radius = Math.max(5, Math.round(obj.radius * 0.68));
          if (item.type === 'projectile') { obj.vx *= 1.3; obj.vy *= 1.3; }
          if (item.type === 'minion') obj.speed *= 1.3;
        }
        if (ops.includes('imbue') && step.elements && step.elements.length) {
          const newEl = step.elements[0];
          const elDef = Runecaster.Spells.ELEMENTS[newEl];
          obj.element = newEl;
          obj.elementsPresent = Array.from(new Set([...(obj.elementsPresent || []), ...step.elements]));
          if (elDef) obj.color = elDef.color;
          if (obj.spellRef) {
            obj.spellRef = {
              ...obj.spellRef,
              primaryElement: newEl,
              elements: Array.from(new Set([...(obj.spellRef.elements || []), ...step.elements])),
              modifiers: { ...(obj.spellRef.modifiers || {}), ...(step.modifiers || {}) },
              color: elDef ? elDef.color : obj.color,
            };
          }
          if (newEl === 'void' && item.type === 'zone') obj.pullStrength = Math.max(obj.pullStrength || 0, 235);
        }
        if (ops.includes('buff')) {
          if (obj.life !== undefined) obj.life += 4.0;
          if (obj.maxLife !== undefined) obj.maxLife = Math.max(obj.maxLife, obj.life);
          if (obj.damage) obj.damage = Math.round(obj.damage * 1.35);
          if (obj.fireCd) obj.fireCd = Math.max(0.18, obj.fireCd * 0.72);
          if (obj.attackCd) obj.attackCd = Math.max(0.2, obj.attackCd * 0.75);
        }
        if (ops.includes('freeze')) {
          obj.frozenTimer = Math.max(obj.frozenTimer || 0, 4.5);
          if (obj.life !== undefined) obj.life += 4.5;
          if (obj.maxLife !== undefined) obj.maxLife = Math.max(obj.maxLife, obj.life);
        }
        if (ops.includes('redirect')) {
          obj.frozenTimer = 0;
          if (item.type === 'projectile') {
            const spd = Math.max(540, Math.hypot(obj.vx, obj.vy) || 560);
            const a = Math.atan2(cy - obj.y, cx - obj.x);
            obj.vx = Math.cos(a) * spd;
            obj.vy = Math.sin(a) * spd;
            obj.orbit = false;
            obj.life = Math.max(obj.life || 0, 2.2);
          } else if (item.type === 'wall') {
            const dx = cx - item.x;
            const dy = cy - item.y;
            obj.x1 = this._clampX(obj.x1 + dx);
            obj.y1 = this._clampY(obj.y1 + dy);
            obj.x2 = this._clampX(obj.x2 + dx);
            obj.y2 = this._clampY(obj.y2 + dy);
          } else if (obj.x !== undefined && obj.y !== undefined) {
            obj.x = cx;
            obj.y = cy;
          }
        }
        if (ops.includes('homing') && item.type === 'projectile') {
          obj.frozenTimer = 0;
          obj.homing = true;
          obj.globalHoming = true;
          obj.life = Math.max(obj.life || 0, 2.6);
        }
        if (ops.includes('return') && item.type === 'projectile') {
          obj.frozenTimer = 0;
          obj.boomerang = true;
          obj.boomerangReturning = true;
          obj.hitIds.clear();
        }
        if (ops.includes('orbit') && item.type === 'projectile') {
          obj.frozenTimer = 0;
          obj.orbit = true;
          obj.orbitAngle = p ? Math.atan2(obj.y - p.y, obj.x - p.x) : 0;
          obj.orbitRadius = 78;
          obj.orbitSpeed = 5.0;
          obj.life = Math.max(obj.life || 0, 3.8);
        }
        if (ops.includes('clone')) {
          const capMap = {
            projectile: [this.projectiles, 60],
            minion: [this.minions, 16],
            turret: [this.turrets, 12],
            zone: [this.zones, 10],
            mine: [this.mines, 16],
            wall: [this.walls, 18],
          };
          const pair = capMap[item.type];
          if (pair && pair[0].length < pair[1]) {
            const ang = Math.atan2(obj.vy || 0, obj.vx || 1) + Math.PI * 0.5;
            const offX = Math.cos(ang) * 20;
            const offY = Math.sin(ang) * 20;
            let clone = null;
            if (item.type === 'projectile') {
              clone = Runecaster.Entities.createProjectile({
                x: this._clampX(obj.x + offX), y: this._clampY(obj.y + offY),
                vx: obj.vx, vy: obj.vy, radius: obj.radius, damage: obj.damage,
                element: obj.element, elementsPresent: obj.elementsPresent ? obj.elementsPresent.slice() : [],
                color: obj.color, life: Math.max(1.8, obj.life), pierce: obj.pierce, ricochet: obj.ricochet,
                homing: obj.homing, globalHoming: obj.globalHoming, boomerang: obj.boomerang,
                orbit: obj.orbit, orbitAngle: (obj.orbitAngle || 0) + 0.8, orbitRadius: obj.orbitRadius,
                orbitSpeed: obj.orbitSpeed, explosive: obj.explosive, splashRadius: obj.splashRadius,
                split: obj.split, chainJumps: obj.chainJumps, spellRef: obj.spellRef,
                tag: obj.tag, tokiWord: obj.tokiWord, hooks: obj.hooks, hookDepth: obj.hookDepth,
              });
            } else if (item.type === 'minion') {
              clone = Runecaster.Entities.createMinion({
                x: this._clampX(obj.x + offX), y: this._clampY(obj.y + offY),
                radius: obj.radius, speed: obj.speed, damage: obj.damage,
                element: obj.element, elementsPresent: obj.elementsPresent ? obj.elementsPresent.slice() : [],
                color: obj.color, duration: Math.max(3, obj.life), attackCd: obj.attackCd,
                spellRef: obj.spellRef, tag: obj.tag, tokiWord: obj.tokiWord, hooks: obj.hooks, hookDepth: obj.hookDepth,
              });
            } else if (item.type === 'turret') {
              clone = Runecaster.Entities.createTurret({
                x: this._clampX(obj.x + offX * 1.5), y: this._clampY(obj.y + offY * 1.5),
                damage: obj.damage, element: obj.element, elementsPresent: obj.elementsPresent ? obj.elementsPresent.slice() : [],
                color: obj.color, duration: Math.max(3, obj.life), fireCd: obj.fireCd, modifiers: obj.modifiers,
                spellRef: obj.spellRef, tag: obj.tag, tokiWord: obj.tokiWord, hooks: obj.hooks, hookDepth: obj.hookDepth,
              });
            } else if (item.type === 'zone') {
              clone = Runecaster.Entities.createZone({
                x: this._clampX(obj.x + offX * 2), y: this._clampY(obj.y + offY * 2),
                radius: obj.radius, damage: obj.damage, element: obj.element, elementsPresent: obj.elementsPresent ? obj.elementsPresent.slice() : [],
                color: obj.color, duration: Math.max(2, obj.life), tickRate: obj.tickRate,
                pullStrength: obj.pullStrength, pushStrength: obj.pushStrength, isGlobal: obj.isGlobal,
                spellRef: obj.spellRef, tag: obj.tag, tokiWord: obj.tokiWord, hooks: obj.hooks, hookDepth: obj.hookDepth,
              });
            } else if (item.type === 'mine') {
              clone = Runecaster.Entities.createMine({
                x: this._clampX(obj.x + offX * 1.5), y: this._clampY(obj.y + offY * 1.5),
                triggerRadius: obj.triggerRadius, blastRadius: obj.blastRadius, damage: obj.damage,
                element: obj.element, elementsPresent: obj.elementsPresent ? obj.elementsPresent.slice() : [],
                color: obj.color, duration: Math.max(4, obj.life), spellRef: obj.spellRef,
                tag: obj.tag, tokiWord: obj.tokiWord, hooks: obj.hooks, hookDepth: obj.hookDepth,
              });
            } else if (item.type === 'wall') {
              clone = Runecaster.Entities.createWall({
                x1: this._clampX(obj.x1 + offX * 1.5), y1: this._clampY(obj.y1 + offY * 1.5),
                x2: this._clampX(obj.x2 + offX * 1.5), y2: this._clampY(obj.y2 + offY * 1.5),
                thickness: obj.thickness, damage: obj.damage, element: obj.element,
                color: obj.color, duration: Math.max(3, obj.life), spellRef: obj.spellRef,
                tag: obj.tag, tokiWord: obj.tokiWord, hooks: obj.hooks, hookDepth: obj.hookDepth,
              });
            }
            if (clone) {
              const cloneOwner = obj.ownerId || ownerId;
              clone.ownerId = cloneOwner;
              if (clone.spellRef) clone.spellRef = { ...clone.spellRef, _ownerId: cloneOwner };
              clone.frozenTimer = obj.frozenTimer || 0;
              pair[0].push(clone);
              newClones.push(clone);
            }
          }
        }

        this.waves.push({ x: item.x, y: item.y, radius: 6, maxRadius: 48, color: obj.color || step.color || '#22d3ee', life: 0.22, maxLife: 0.22 });
        this._spawnBurst(item.x, item.y, obj.color || step.color || '#22d3ee', 8, 120);
      }

      if (replacedLast.length > 0) {
        if (p) p.lastCreated = replacedLast;
        this.lastCreated = replacedLast;
      } else if (newClones.length > 0) {
        const updatedLast = matched.map((m) => m.obj).concat(newClones);
        if (p) p.lastCreated = updatedLast;
        this.lastCreated = updatedLast;
      }
      Runecaster.Audio.playBrewReady();
    }

    _evaluateCondition(cond) {
      if (!cond) return false;
      const p = this.player;
      const ownerId = this._activeCasterId || (p && p.id) || null;
      const hostile = this.enemies.filter((e) => e.hp > 0 && !this._shouldIgnoreTarget(e, ownerId));
      let res = false;
      if (cond.type === 'low_hp') res = p ? (p.hp / p.maxHp) < 0.55 : false;
      else if (cond.type === 'low_mana') res = p ? (p.mana / p.maxMana) < 0.35 : false;
      else if (cond.type === 'many_enemies') res = hostile.length >= 5;
      else if (cond.type === 'has_boss') res = hostile.some((e) => e.isBoss);
      else if (cond.type === 'enemy_near') res = p ? hostile.some((e) => Math.hypot(e.x - p.x, e.y - p.y) < 190) : false;
      else if (cond.type === 'obj_exists') res = this._selectObjects(cond.selector, this.pointer.x, this.pointer.y, ownerId).length > 0;
      return cond.negated ? !res : res;
    }

    _executeHookStep(step) {
      const p = this.player;
      const ownerId = this._activeCasterId || (p && p.id) || null;
      const matched = this._selectObjects(step.selector, this.pointer.x, this.pointer.y, ownerId);
      if (matched.length === 0) {
        if (this.player) this._addFloatingText(this.player.x, this.player.y - 36, `Нет объектов для хука: ${step.selector.label}`, '#94a3b8', 0.9);
        return;
      }
      for (let i = 0; i < matched.length; i++) {
        const obj = matched[i].obj;
        if (!obj.hooks) obj.hooks = [];
        obj.hooks.push({ event: step.event, actionSteps: step.actionSteps || [] });
        this.waves.push({ x: matched[i].x, y: matched[i].y, radius: 6, maxRadius: 42, color: '#fbbf24', life: 0.24, maxLife: 0.24 });
      }
      if (this.player) this._addFloatingText(this.player.x, this.player.y - 36, `ХУК: ${step.event}`, '#fbbf24', 0.95);
    }

    _fireEntityHooks(entity, eventName, x, y, tx, ty) {
      if (!entity || !entity.hooks || entity.hooks.length === 0) return;
      if ((entity.hookDepth || 0) >= 2) return;
      const ownerId = entity.ownerId || (entity.spellRef && entity.spellRef._ownerId) || null;
      const ownerP = ownerId ? this._getPlayerById(ownerId) : this.player;
      this._withCaster(ownerP, () => {
        for (let i = 0; i < entity.hooks.length; i++) {
          const h = entity.hooks[i];
          if (h.event !== eventName) continue;
          const acts = h.actionSteps || [];
          for (let a = 0; a < acts.length; a++) {
            this._executeStep(acts[a], x, y, tx !== undefined ? tx : x, ty !== undefined ? ty : y, 0.85, false, (entity.hookDepth || 0) + 1);
          }
        }
      });
    }

    _tickEntityHooks(entity, dt, x, y) {
      if (!entity || !entity.hooks || entity.hooks.length === 0) return;
      const ownerId = entity.ownerId || (entity.spellRef && entity.spellRef._ownerId) || null;
      const ownerP = ownerId ? this._getPlayerById(ownerId) : this.player;
      const ptr = (ownerP && ownerP.pointer) || this.pointer;
      if (entity.hooks.some((h) => h.event === 'tick')) {
        entity.tickHookTimer = (entity.tickHookTimer !== undefined ? entity.tickHookTimer : 0.85) - dt;
        if (entity.tickHookTimer <= 0) {
          entity.tickHookTimer = 0.85;
          let targetX = ptr.x;
          let targetY = ptr.y;
          let best = null;
          let bestD = Infinity;
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (en.hp <= 0 || this._shouldIgnoreTarget(en, ownerId)) continue;
            const d = Math.hypot(en.x - x, en.y - y);
            if (d < bestD) { bestD = d; best = en; }
          }
          if (best) {
            targetX = best.x;
            targetY = best.y;
          }
          this._fireEntityHooks(entity, 'tick', x, y, targetX, targetY);
        }
      }
      if (entity.nearHookCd > 0) entity.nearHookCd = Math.max(0, entity.nearHookCd - dt);
      if (entity.nearHookCd <= 0 && entity.hooks.some((h) => h.event === 'near')) {
        for (let i = 0; i < this.enemies.length; i++) {
          const en = this.enemies[i];
          if (en.hp <= 0 || this._shouldIgnoreTarget(en, ownerId)) continue;
          if (Math.hypot(en.x - x, en.y - y) <= 95 + en.radius) {
            entity.nearHookCd = 0.75;
            this._fireEntityHooks(entity, 'near', x, y, en.x, en.y);
            break;
          }
        }
      }
    }

    _executeSpell(spell, ox, oy, tx, ty, mult, isEcho) {
      if (spell.selfHarm) {
        this._executeSelfHarmSpell(spell, mult);
        return;
      }
      const p = this.player;
      const ownerId = spell._ownerId || this._activeCasterId || (p && p.id) || 'p1';
      spell._ownerId = ownerId;
      const angle = Math.atan2(ty - oy, tx - ox);
      const cx = this._clampX(tx);
      const cy = this._clampY(ty);
      const mods = spell.modifiers;
      const elList = spell.elements.length ? spell.elements : ['arcane'];
      const durMult = mods.long ? 1.7 : 1.0;
      const arenaDiag = Math.hypot(this.width, this.height);
      const liveEnemies = this.enemies.filter((e) => e.hp > 0 && !this._shouldIgnoreTarget(e, ownerId));
      const hitDmg = Math.round(spell.damage * mult);

      if (!isEcho && spell.compoundName) {
        this._addFloatingText(ox, oy - 48, `✦ ${spell.compoundName.toUpperCase()}!`, spell.color, 1.08, -42);
      }

      switch (spell.form) {
        case 'projectile': {
          if (mods.global) {
            const spd = Math.max(580, spell.speed * 1.15);
            if (liveEnemies.length > 0) {
              const projCap = Math.min(24, liveEnemies.length);
              for (let i = 0; i < projCap; i++) {
                const t = liveEnemies[i];
                const a = Math.atan2(t.y - oy, t.x - ox);
                this.projectiles.push(
                  Runecaster.Entities.createProjectile({
                    x: ox + Math.cos(a) * 18,
                    y: oy + Math.sin(a) * 18,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd,
                    radius: spell.radius,
                    damage: hitDmg,
                    element: spell.primaryElement,
                    elementsPresent: elList,
                    color: spell.color,
                    pierce: spell.pierce,
                    ricochet: spell.ricochet,
                    homing: true,
                    globalHoming: true,
                    targetId: t.id,
                    boomerang: Boolean(mods.boomerang),
                    orbit: Boolean(mods.orbit),
                    orbitAngle: a,
                    orbitRadius: 72,
                    explosive: Boolean(mods.explosive),
                    splashRadius: mods.explosive ? 90 : 0,
                    split: Boolean(mods.split),
                    chainJumps: spell.chainJumps,
                    spellRef: spell,
                    life: 3.0 * durMult,
                  })
                );
              }
              for (let i = projCap; i < liveEnemies.length; i++) {
                const t = liveEnemies[i];
                this.lightnings.push({ points: [{ x: ox, y: oy }, { x: t.x, y: t.y }], color: spell.color, life: 0.28, maxLife: 0.28 });
                this._applySpellHit(t, hitDmg, spell, ox, oy);
              }
            } else {
              const ringCount = 12;
              for (let i = 0; i < ringCount; i++) {
                const a = angle + (i / ringCount) * Math.PI * 2;
                this.projectiles.push(
                  Runecaster.Entities.createProjectile({
                    x: ox + Math.cos(a) * 18,
                    y: oy + Math.sin(a) * 18,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd,
                    radius: spell.radius,
                    damage: hitDmg,
                    element: spell.primaryElement,
                    elementsPresent: elList,
                    color: spell.color,
                    pierce: spell.pierce,
                    ricochet: spell.ricochet,
                    homing: true,
                    globalHoming: true,
                    explosive: Boolean(mods.explosive),
                    splashRadius: mods.explosive ? 90 : 0,
                    split: Boolean(mods.split),
                    chainJumps: spell.chainJumps,
                    spellRef: spell,
                    life: 2.6 * durMult,
                  })
                );
              }
            }
            this._spawnBurst(ox, oy, spell.color, 18, 190);
            this.addShake(4, 0.12);
            break;
          }
          const total = spell.count;
          const spread = Math.min(0.85, 0.13 * (total - 1));
          for (let i = 0; i < total; i++) {
            const offset = total === 1 ? 0 : (i / (total - 1) - 0.5) * spread;
            const a = angle + offset;
            this.projectiles.push(
              Runecaster.Entities.createProjectile({
                x: ox + Math.cos(a) * 18,
                y: oy + Math.sin(a) * 18,
                vx: Math.cos(a) * spell.speed,
                vy: Math.sin(a) * spell.speed,
                radius: spell.radius,
                damage: hitDmg,
                element: spell.primaryElement,
                elementsPresent: elList,
                color: spell.color,
                pierce: spell.pierce,
                ricochet: spell.ricochet,
                homing: Boolean(mods.homing),
                boomerang: Boolean(mods.boomerang),
                orbit: Boolean(mods.orbit),
                orbitAngle: a,
                orbitRadius: 72,
                explosive: Boolean(mods.explosive),
                splashRadius: mods.explosive ? 90 : 0,
                split: Boolean(mods.split),
                chainJumps: spell.chainJumps,
                spellRef: spell,
                life: 2.2 * durMult,
              })
            );
          }
          break;
        }
        case 'spiral': {
          if (mods.global) {
            const spd = Math.max(540, spell.speed || 480);
            if (mods.orbit) {
              const orbitCount = 6;
              for (let i = 0; i < orbitCount; i++) {
                const a = angle + (i / orbitCount) * Math.PI * 2;
                this.projectiles.push(
                  Runecaster.Entities.createProjectile({
                    x: ox + Math.cos(a) * 38,
                    y: oy + Math.sin(a) * 38,
                    vx: Math.cos(a + 0.6) * spd,
                    vy: Math.sin(a + 0.6) * spd,
                    radius: Math.max(9, spell.radius),
                    damage: hitDmg,
                    element: spell.primaryElement,
                    elementsPresent: elList,
                    color: spell.color,
                    pierce: Math.max(2, spell.pierce),
                    ricochet: spell.ricochet,
                    orbit: true,
                    orbitAngle: a,
                    orbitRadius: 85,
                    orbitSpeed: 5.2,
                    boomerang: false,
                    explosive: Boolean(mods.explosive),
                    splashRadius: mods.explosive ? 85 : 0,
                    spellRef: spell,
                    life: 3.4 * durMult,
                  })
                );
              }
            }
            if (liveEnemies.length > 0) {
              const projCap = Math.min(24, liveEnemies.length);
              for (let i = 0; i < projCap; i++) {
                const target = liveEnemies[i];
                const a = Math.atan2(target.y - oy, target.x - ox);
                this.projectiles.push(
                  Runecaster.Entities.createProjectile({
                    x: ox + Math.cos(a) * 38,
                    y: oy + Math.sin(a) * 38,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd,
                    radius: Math.max(9, spell.radius),
                    damage: hitDmg,
                    element: spell.primaryElement,
                    elementsPresent: elList,
                    color: spell.color,
                    pierce: Math.max(2, spell.pierce),
                    ricochet: spell.ricochet,
                    orbit: false,
                    homing: true,
                    globalHoming: true,
                    targetId: target.id,
                    boomerang: false,
                    explosive: Boolean(mods.explosive),
                    splashRadius: mods.explosive ? 85 : 0,
                    spellRef: spell,
                    life: 3.2 * durMult,
                  })
                );
              }
              for (let i = projCap; i < liveEnemies.length; i++) {
                const t = liveEnemies[i];
                this.lightnings.push({ points: [{ x: ox, y: oy }, { x: t.x, y: t.y }], color: spell.color, life: 0.28, maxLife: 0.28 });
                this._applySpellHit(t, hitDmg, spell, ox, oy);
              }
            } else {
              const ringCount = 12;
              for (let i = 0; i < ringCount; i++) {
                const a = angle + (i / ringCount) * Math.PI * 2;
                this.projectiles.push(
                  Runecaster.Entities.createProjectile({
                    x: ox + Math.cos(a) * 38,
                    y: oy + Math.sin(a) * 38,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd,
                    radius: Math.max(9, spell.radius),
                    damage: hitDmg,
                    element: spell.primaryElement,
                    elementsPresent: elList,
                    color: spell.color,
                    pierce: Math.max(2, spell.pierce),
                    ricochet: spell.ricochet,
                    orbit: false,
                    homing: true,
                    globalHoming: true,
                    boomerang: false,
                    explosive: Boolean(mods.explosive),
                    splashRadius: mods.explosive ? 85 : 0,
                    spellRef: spell,
                    life: 3.2 * durMult,
                  })
                );
              }
            }
            this.waves.push({ x: ox, y: oy, radius: 14, maxRadius: arenaDiag * 0.55, color: spell.color, life: 0.36, maxLife: 0.36 });
            break;
          }
          const total = Math.max(3, spell.count);
          for (let i = 0; i < total; i++) {
            const a = angle + (i / total) * Math.PI * 2;
            const isOrbit = Boolean(mods.orbit || mods.boomerang);
            this.projectiles.push(
              Runecaster.Entities.createProjectile({
                x: ox + Math.cos(a) * 38,
                y: oy + Math.sin(a) * 38,
                vx: Math.cos(a + 0.6) * (spell.speed || 440),
                vy: Math.sin(a + 0.6) * (spell.speed || 440),
                radius: Math.max(9, spell.radius),
                damage: hitDmg,
                element: spell.primaryElement,
                elementsPresent: elList,
                color: spell.color,
                pierce: Math.max(2, spell.pierce),
                ricochet: spell.ricochet,
                orbit: isOrbit,
                orbitAngle: a,
                orbitRadius: 76,
                orbitSpeed: 4.8,
                boomerang: !isOrbit,
                explosive: Boolean(mods.explosive),
                splashRadius: mods.explosive ? 80 : 0,
                spellRef: spell,
                life: (isOrbit ? 3.8 : 2.2) * durMult,
              })
            );
          }
          break;
        }
        case 'slash': {
          if (mods.global) {
            const rad = Math.max(spell.radius, 220);
            this.slashes.push({
              x: ox, y: oy, angle, arcHalf: Math.PI, radius: rad, color: spell.color, life: 0.28, maxLife: 0.28,
            });
            this.projectiles = this.projectiles.filter((pr) => !this._isHostileProjectile(pr, ownerId));
            if (liveEnemies.length > 0) {
              for (let i = 0; i < liveEnemies.length; i++) {
                const en = liveEnemies[i];
                if (i < 24) {
                  this.slashes.push({
                    x: en.x,
                    y: en.y,
                    angle: (i % 2 === 0 ? 0.7 : -0.7) + angle * 0.2,
                    arcHalf: 1.3,
                    radius: 72,
                    color: spell.color,
                    life: 0.24,
                    maxLife: 0.24,
                  });
                }
                this._applySpellHit(en, hitDmg, spell, ox, oy);
                if (mods.explosive) this._triggerSplash(en.x, en.y, 75, Math.round(hitDmg * 0.55), spell, en.id);
                if (mods.chain && i < 6) this._chainFromEnemy(en, 3, Math.round(hitDmg * 0.6), spell, spell.color);
              }
            } else {
              for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                this.slashes.push({
                  x: this._clampX(ox + Math.cos(a) * 240),
                  y: this._clampY(oy + Math.sin(a) * 150),
                  angle: a,
                  arcHalf: 1.3,
                  radius: 78,
                  color: spell.color,
                  life: 0.24,
                  maxLife: 0.24,
                });
              }
            }
            this.addShake(6, 0.16);
            break;
          }
          const rad = spell.radius;
          const arcHalf = mods.giant || mods.colossal ? 1.45 : 1.05;
          this.slashes.push({
            x: ox, y: oy, angle, arcHalf, radius: rad, color: spell.color, life: 0.24, maxLife: 0.24,
          });
          // Cut enemy bullets inside slash arc
          this.projectiles = this.projectiles.filter((pr) => {
            if (!this._isHostileProjectile(pr, ownerId)) return true;
            const d = Math.hypot(pr.x - ox, pr.y - oy);
            if (d > rad) return true;
            const pa = Math.atan2(pr.y - oy, pr.x - ox);
            const diff = Math.abs(Math.atan2(Math.sin(pa - angle), Math.cos(pa - angle)));
            return diff > arcHalf;
          });
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (this._shouldIgnoreTarget(en, ownerId)) continue;
            const d = Math.hypot(en.x - ox, en.y - oy);
            if (d <= rad + en.radius) {
              const ea = Math.atan2(en.y - oy, en.x - ox);
              const diff = Math.abs(Math.atan2(Math.sin(ea - angle), Math.cos(ea - angle)));
              if (diff <= arcHalf + 0.25) {
                this._applySpellHit(en, hitDmg, spell, ox, oy);
                if (mods.explosive) this._triggerSplash(en.x, en.y, 80, Math.round(hitDmg * 0.6), spell, en.id);
                if (mods.chain) this._chainFromEnemy(en, Math.max(3, spell.chainJumps), Math.round(hitDmg * 0.65), spell, spell.color);
              }
            }
          }
          break;
        }
        case 'beam': {
          if (mods.global) {
            const len = arenaDiag;
            const width = Math.max(20, spell.radius);
            const hitIds = new Set();
            if (liveEnemies.length > 0) {
              for (let i = 0; i < liveEnemies.length; i++) {
                const en = liveEnemies[i];
                if (i < 20) {
                  const a = Math.atan2(en.y - oy, en.x - ox);
                  const ex = ox + Math.cos(a) * len;
                  const ey = oy + Math.sin(a) * len;
                  this.beams.push({ x1: ox, y1: oy, x2: ex, y2: ey, width, color: spell.color, life: 0.3, maxLife: 0.3 });

                  const dx = ex - ox;
                  const dy = ey - oy;
                  const lenSq = dx * dx + dy * dy || 1;
                  for (let j = 0; j < liveEnemies.length; j++) {
                    const cand = liveEnemies[j];
                    if (hitIds.has(cand.id)) continue;
                    const t = Math.max(0, Math.min(1, ((cand.x - ox) * dx + (cand.y - oy) * dy) / lenSq));
                    const px = ox + t * dx;
                    const py = oy + t * dy;
                    if (Math.hypot(cand.x - px, cand.y - py) <= cand.radius + width * 0.65) {
                      hitIds.add(cand.id);
                      this._applySpellHit(cand, hitDmg, spell, ox, oy);
                    }
                  }
                }
                if (!hitIds.has(en.id)) {
                  hitIds.add(en.id);
                  this._applySpellHit(en, hitDmg, spell, ox, oy);
                }
              }
            } else {
              const beamCount = 12;
              for (let b = 0; b < beamCount; b++) {
                const a = angle + (b / beamCount) * Math.PI * 2;
                this.beams.push({
                  x1: ox,
                  y1: oy,
                  x2: ox + Math.cos(a) * len,
                  y2: oy + Math.sin(a) * len,
                  width,
                  color: spell.color,
                  life: 0.3,
                  maxLife: 0.3,
                });
              }
            }
            this.addShake(7, 0.18);
            break;
          }
          const len = 820;
          const width = Math.max(18, spell.radius);
          const total = Math.min(4, spell.count);
          let firstBeamHit = null;
          for (let b = 0; b < total; b++) {
            const offset = total === 1 ? 0 : (b / (total - 1) - 0.5) * 0.28;
            const a = angle + offset;
            const ex = ox + Math.cos(a) * len;
            const ey = oy + Math.sin(a) * len;
            this.beams.push({ x1: ox, y1: oy, x2: ex, y2: ey, width, color: spell.color, life: 0.28, maxLife: 0.28 });

            const dx = ex - ox;
            const dy = ey - oy;
            const lenSq = dx * dx + dy * dy || 1;
            for (let i = 0; i < this.enemies.length; i++) {
              const en = this.enemies[i];
              if (this._shouldIgnoreTarget(en, ownerId)) continue;
              const t = Math.max(0, Math.min(1, ((en.x - ox) * dx + (en.y - oy) * dy) / lenSq));
              const px = ox + t * dx;
              const py = oy + t * dy;
              if (Math.hypot(en.x - px, en.y - py) <= en.radius + width * 0.65) {
                if (!firstBeamHit) firstBeamHit = en;
                this._applySpellHit(en, hitDmg, spell, ox, oy);
                if (mods.explosive) this._triggerSplash(en.x, en.y, 85, Math.round(hitDmg * 0.55), spell, en.id);
                if (mods.chain) this._chainFromEnemy(en, Math.max(3, spell.chainJumps), Math.round(hitDmg * 0.65), spell, spell.color);
                if (mods.split) this._emitShards(en.x, en.y, 3, Math.round(hitDmg * 0.4), spell, en.id);
              }
            }
          }
          if (mods.leaveZone) {
            const zx = firstBeamHit ? firstBeamHit.x : this._clampX(ox + Math.cos(angle) * 240);
            const zy = firstBeamHit ? firstBeamHit.y : this._clampY(oy + Math.sin(angle) * 240);
            this.zones.push(
              Runecaster.Entities.createZone({
                x: zx, y: zy, radius: Math.max(85, Math.round(spell.radius * 1.4)),
                damage: Math.max(12, Math.round(hitDmg * 0.35)),
                element: spell.primaryElement, elementsPresent: elList, color: spell.color,
                duration: 2.8 * durMult, tickRate: 0.36, pullStrength: mods.pull ? 180 : 0, spellRef: spell,
              })
            );
          }
          this.addShake(5, 0.14);
          break;
        }
        case 'chain_cast': {
          if (mods.global) {
            if (liveEnemies.length > 0) {
              for (let i = 0; i < liveEnemies.length; i++) {
                const t = liveEnemies[i];
                const prev = i > 0 ? liveEnemies[i - 1] : null;
                this.lightnings.push({ points: [{ x: ox, y: oy }, { x: t.x, y: t.y }], color: spell.color, life: 0.28, maxLife: 0.28 });
                if (prev && i < 20) {
                  this.lightnings.push({ points: [{ x: prev.x, y: prev.y }, { x: t.x, y: t.y }], color: spell.color, life: 0.24, maxLife: 0.24 });
                }
                this._applySpellHit(t, hitDmg, spell, ox, oy);
              }
            } else {
              for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                this.lightnings.push({
                  points: [{ x: ox, y: oy }, { x: ox + Math.cos(a) * 320, y: oy + Math.sin(a) * 320 }],
                  color: spell.color,
                  life: 0.28,
                  maxLife: 0.28,
                });
              }
              this.waves.push({ x: ox, y: oy, radius: 12, maxRadius: 320, color: spell.color, life: 0.3, maxLife: 0.3 });
            }
            this.addShake(6, 0.16);
            break;
          }
          let first = null;
          let bestDist = 520;
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (this._shouldIgnoreTarget(en, ownerId)) continue;
            const d = Math.hypot(en.x - cx, en.y - cy);
            if (d < bestDist) { bestDist = d; first = en; }
          }
          if (!first) {
            this.lightnings.push({ points: [{ x: ox, y: oy }, { x: cx, y: cy }], color: spell.color, life: 0.24, maxLife: 0.24 });
          } else {
            const jumps = Math.max(4, spell.chainJumps + spell.count);
            this.lightnings.push({ points: [{ x: ox, y: oy }, { x: first.x, y: first.y }], color: spell.color, life: 0.26, maxLife: 0.26 });
            this._applySpellHit(first, hitDmg, spell, ox, oy);
            if (mods.explosive) this._triggerSplash(first.x, first.y, 80, Math.round(hitDmg * 0.6), spell, first.id);
            this._chainFromEnemy(first, jumps, Math.round(spell.damage * 0.8 * mult), spell, spell.color);
          }
          break;
        }
        case 'wave': {
          const hitEnemies = [];
          if (mods.global) {
            const rad = Math.max(spell.radius, arenaDiag);
            this.waves.push({ x: ox, y: oy, radius: 14, maxRadius: rad, color: spell.color, life: 0.55, maxLife: 0.55 });
            this.waves.push({ x: ox, y: oy, radius: 10, maxRadius: rad * 0.65, color: spell.color, life: 0.38, maxLife: 0.38 });
            if (mods.ricochet || spell.primaryElement === 'void') {
              this.projectiles = this.projectiles.filter((pr) => !this._isHostileProjectile(pr, ownerId));
            }
            for (let i = 0; i < liveEnemies.length; i++) {
              const en = liveEnemies[i];
              hitEnemies.push(en);
              this._applySpellHit(en, hitDmg, spell, ox, oy);
            }
            if (mods.explosive) {
              for (let k = 0; k < Math.min(3, hitEnemies.length); k++) {
                this._triggerSplash(hitEnemies[k].x, hitEnemies[k].y, 75, Math.round(hitDmg * 0.5), spell, hitEnemies[k].id);
              }
            }
            if (mods.chain) {
              for (let k = 0; k < Math.min(3, hitEnemies.length); k++) {
                this._chainFromEnemy(hitEnemies[k], Math.max(3, spell.chainJumps), Math.round(hitDmg * 0.6), spell, spell.color);
              }
            }
            if (mods.split) this._emitShards(ox, oy, 6, Math.round(hitDmg * 0.45), spell, null);
            if (mods.leaveZone) {
              this.zones.push(
                Runecaster.Entities.createZone({
                  x: ox, y: oy, radius: Math.round(spell.radius * 1.15), damage: Math.max(12, Math.round(hitDmg * 0.38)),
                  element: spell.primaryElement, elementsPresent: elList, color: spell.color,
                  duration: 3.0 * durMult, tickRate: 0.36, pullStrength: mods.pull ? 180 : 0, spellRef: spell,
                })
              );
            }
            this._spawnBurst(ox, oy, spell.color, 30, 260);
            this.addShake(7, 0.2);
            break;
          }
          const rad = spell.radius;
          this.waves.push({ x: ox, y: oy, radius: 14, maxRadius: rad, color: spell.color, life: 0.36, maxLife: 0.36 });
          if (mods.ricochet || spell.primaryElement === 'void') {
            this.projectiles = this.projectiles.filter((pr) => !this._isHostileProjectile(pr, ownerId) || Math.hypot(pr.x - ox, pr.y - oy) > rad);
          }
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (this._shouldIgnoreTarget(en, ownerId)) continue;
            if (Math.hypot(en.x - ox, en.y - oy) <= rad + en.radius) {
              hitEnemies.push(en);
              this._applySpellHit(en, hitDmg, spell, ox, oy);
            }
          }
          if (mods.explosive) {
            for (let k = 0; k < Math.min(3, hitEnemies.length); k++) {
              this._triggerSplash(hitEnemies[k].x, hitEnemies[k].y, 75, Math.round(hitDmg * 0.5), spell, hitEnemies[k].id);
            }
          }
          if (mods.chain) {
            for (let k = 0; k < Math.min(3, hitEnemies.length); k++) {
              this._chainFromEnemy(hitEnemies[k], Math.max(3, spell.chainJumps), Math.round(hitDmg * 0.6), spell, spell.color);
            }
          }
          if (mods.split) this._emitShards(ox, oy, 6, Math.round(hitDmg * 0.45), spell, null);
          if (mods.leaveZone) {
            this.zones.push(
              Runecaster.Entities.createZone({
                x: ox, y: oy, radius: Math.round(rad * 0.85), damage: Math.max(12, Math.round(hitDmg * 0.38)),
                element: spell.primaryElement, elementsPresent: elList, color: spell.color,
                duration: 3.0 * durMult, tickRate: 0.36, pullStrength: mods.pull ? 180 : 0, spellRef: spell,
              })
            );
          }
          this._spawnBurst(ox, oy, spell.color, 20, 210);
          break;
        }
        case 'blast': {
          const rad = spell.radius;
          const hitEnemies = [];
          if (mods.global) {
            this.waves.push({ x: ox, y: oy, radius: 14, maxRadius: arenaDiag * 0.85, color: spell.color, life: 0.45, maxLife: 0.45 });
            this._spawnBurst(ox, oy, spell.color, 20, 220);
            for (let i = 0; i < liveEnemies.length; i++) {
              const en = liveEnemies[i];
              hitEnemies.push(en);
              this._applySpellHit(en, hitDmg, spell, ox, oy);
              this.waves.push({ x: en.x, y: en.y, radius: 8, maxRadius: 65, color: spell.color, life: 0.25, maxLife: 0.25 });
              this._spawnBurst(en.x, en.y, spell.color, 8, 120);
            }
            this.addShake(6, 0.18);
          } else {
            this.waves.push({ x: cx, y: cy, radius: 12, maxRadius: rad, color: spell.color, life: 0.3, maxLife: 0.3 });
            this._spawnBurst(cx, cy, spell.color, 18, 190);
            for (let i = 0; i < this.enemies.length; i++) {
              const en = this.enemies[i];
              if (this._shouldIgnoreTarget(en, ownerId)) continue;
              if (Math.hypot(en.x - cx, en.y - cy) <= rad + en.radius) {
                hitEnemies.push(en);
                this._applySpellHit(en, hitDmg, spell, ox, oy);
              }
            }
            this.addShake(4, 0.12);
          }
          if (mods.explosive) {
            for (let k = 0; k < Math.min(3, hitEnemies.length); k++) {
              this._triggerSplash(hitEnemies[k].x, hitEnemies[k].y, 75, Math.round(hitDmg * 0.55), spell, hitEnemies[k].id);
            }
          }
          if (mods.chain && hitEnemies.length > 0) {
            this._chainFromEnemy(hitEnemies[0], Math.max(3, spell.chainJumps), Math.round(hitDmg * 0.65), spell, spell.color);
          }
          if (mods.split) this._emitShards(cx, cy, 4, Math.round(hitDmg * 0.45), spell, null);
          if (mods.leaveZone) {
            this.zones.push(
              Runecaster.Entities.createZone({
                x: cx, y: cy, radius: Math.round(rad * 0.8), damage: Math.max(12, Math.round(hitDmg * 0.35)),
                element: spell.primaryElement, elementsPresent: elList, color: spell.color,
                duration: 2.8 * durMult, tickRate: 0.36, pullStrength: mods.pull ? 180 : 0, spellRef: spell,
              })
            );
          }
          break;
        }
        case 'zone': {
          if (mods.global) {
            const rad = Math.max(spell.radius * 2.2, arenaDiag * 0.54);
            this.zones.push(
              Runecaster.Entities.createZone({
                x: cx, y: cy,
                radius: rad,
                damage: hitDmg,
                element: spell.primaryElement,
                elementsPresent: elList,
                color: spell.color,
                duration: (mods.giant ? 4.4 : 3.4) * durMult,
                tickRate: 0.36,
                pullStrength: mods.pull || spell.primaryElement === 'void' ? 255 : 0,
                pushStrength: mods.push ? 235 : 0,
                isGlobal: true,
                spellRef: spell,
              })
            );
            this.waves.push({ x: cx, y: cy, radius: 18, maxRadius: arenaDiag * 0.75, color: spell.color, life: 0.42, maxLife: 0.42 });
            break;
          }
          this.zones.push(
            Runecaster.Entities.createZone({
              x: cx, y: cy,
              radius: spell.radius,
              damage: hitDmg,
              element: spell.primaryElement,
              elementsPresent: elList,
              color: spell.color,
              duration: (mods.giant ? 4.4 : 3.4) * durMult,
              tickRate: 0.36,
              pullStrength: mods.pull || spell.primaryElement === 'void' ? 235 : 0,
              pushStrength: mods.push ? 220 : 0,
              followPlayer: Boolean(mods.orbit),
              spellRef: spell,
            })
          );
          break;
        }
        case 'wall': {
          if (mods.global) {
            const sides = 6;
            const ringR = Math.max(130, Math.min(220, spell.radius * 0.8));
            for (let i = 0; i < sides; i++) {
              const a1 = (i / sides) * Math.PI * 2;
              const a2 = ((i + 1) / sides) * Math.PI * 2;
              this.walls.push(
                Runecaster.Entities.createWall({
                  x1: this._clampX(cx + Math.cos(a1) * ringR),
                  y1: this._clampY(cy + Math.sin(a1) * ringR),
                  x2: this._clampX(cx + Math.cos(a2) * ringR),
                  y2: this._clampY(cy + Math.sin(a2) * ringR),
                  damage: hitDmg,
                  element: spell.primaryElement,
                  elementsPresent: elList,
                  color: spell.color,
                  duration: 6.0 * durMult,
                  spellRef: spell,
                })
              );
            }
            this.waves.push({ x: cx, y: cy, radius: 14, maxRadius: arenaDiag * 0.85, color: spell.color, life: 0.42, maxLife: 0.42 });
            const wallHitDmg = Math.round(hitDmg * 0.75);
            for (let i = 0; i < liveEnemies.length; i++) {
              this._applySpellHit(liveEnemies[i], wallHitDmg, spell, cx, cy);
            }
            break;
          }
          if (mods.orbit) {
            const sides = 4;
            const ringR = 95;
            for (let i = 0; i < sides; i++) {
              const a1 = (i / sides) * Math.PI * 2 + Math.PI * 0.25;
              const a2 = ((i + 1) / sides) * Math.PI * 2 + Math.PI * 0.25;
              this.walls.push(
                Runecaster.Entities.createWall({
                  x1: this._clampX(ox + Math.cos(a1) * ringR),
                  y1: this._clampY(oy + Math.sin(a1) * ringR),
                  x2: this._clampX(ox + Math.cos(a2) * ringR),
                  y2: this._clampY(oy + Math.sin(a2) * ringR),
                  damage: hitDmg,
                  element: spell.primaryElement,
                  elementsPresent: elList,
                  color: spell.color,
                  duration: 5.5 * durMult,
                  spellRef: spell,
                })
              );
            }
            break;
          }
          const perp = angle + Math.PI / 2;
          const halfLen = Math.max(75, spell.radius * 0.75);
          this.walls.push(
            Runecaster.Entities.createWall({
              x1: this._clampX(cx + Math.cos(perp) * halfLen),
              y1: this._clampY(cy + Math.sin(perp) * halfLen),
              x2: this._clampX(cx - Math.cos(perp) * halfLen),
              y2: this._clampY(cy - Math.sin(perp) * halfLen),
              damage: hitDmg,
              element: spell.primaryElement,
              elementsPresent: elList,
              color: spell.color,
              duration: 5.5 * durMult,
              spellRef: spell,
            })
          );
          break;
        }
        case 'mine': {
          if (mods.global) {
            if (liveEnemies.length > 0) {
              const cap = 16;
              const pickAll = liveEnemies.length <= cap;
              const count = pickAll ? liveEnemies.length : cap;
              const blastRadius = pickAll ? spell.radius : Math.round(spell.radius * 1.35);
              for (let i = 0; i < count; i++) {
                const idx = pickAll ? i : Math.floor((i * liveEnemies.length) / count);
                const en = liveEnemies[idx];
                const mine = Runecaster.Entities.createMine({
                  x: this._clampX(en.x),
                  y: this._clampY(en.y),
                  blastRadius,
                  damage: hitDmg,
                  element: spell.primaryElement,
                  elementsPresent: elList,
                  color: spell.color,
                  duration: 12 * durMult,
                  spellRef: spell,
                });
                mine.armTimer = 0.12;
                this.mines.push(mine);
              }
            } else {
              const total = 10;
              for (let i = 0; i < total; i++) {
                const a = (i / total) * Math.PI * 2;
                const r = i % 2 === 0 ? 150 : 280;
                const mine = Runecaster.Entities.createMine({
                  x: this._clampX(this.width * 0.5 + Math.cos(a) * r),
                  y: this._clampY((this.height - this.playBottomMargin) * 0.5 + Math.sin(a) * (r * 0.55)),
                  blastRadius: spell.radius,
                  damage: hitDmg,
                  element: spell.primaryElement,
                  elementsPresent: elList,
                  color: spell.color,
                  duration: 12 * durMult,
                  spellRef: spell,
                });
                mine.armTimer = 0.12;
                this.mines.push(mine);
              }
            }
            break;
          }
          if (mods.orbit) {
            const total = Math.max(4, Math.min(6, spell.count));
            for (let i = 0; i < total; i++) {
              const a = (i / total) * Math.PI * 2;
              this.mines.push(
                Runecaster.Entities.createMine({
                  x: this._clampX(ox + Math.cos(a) * 95),
                  y: this._clampY(oy + Math.sin(a) * 95),
                  blastRadius: spell.radius,
                  damage: hitDmg,
                  element: spell.primaryElement,
                  elementsPresent: elList,
                  color: spell.color,
                  duration: 12 * durMult,
                  spellRef: spell,
                })
              );
            }
            break;
          }
          const total = Math.min(6, spell.count);
          for (let i = 0; i < total; i++) {
            const a = (i / total) * Math.PI * 2;
            const d = total === 1 ? 0 : 48;
            this.mines.push(
              Runecaster.Entities.createMine({
                x: this._clampX(cx + Math.cos(a) * d),
                y: this._clampY(cy + Math.sin(a) * d),
                blastRadius: spell.radius,
                damage: hitDmg,
                element: spell.primaryElement,
                elementsPresent: elList,
                color: spell.color,
                duration: 12 * durMult,
                spellRef: spell,
              })
            );
          }
          break;
        }
        case 'meteor': {
          if (mods.global) {
            if (liveEnemies.length > 0) {
              const cap = 24;
              const pickAll = liveEnemies.length <= cap;
              const count = pickAll ? liveEnemies.length : cap;
              const radius = pickAll ? spell.radius : Math.round(spell.radius * 1.35);
              for (let i = 0; i < count; i++) {
                const idx = pickAll ? i : Math.floor((i * liveEnemies.length) / count);
                const t = liveEnemies[idx];
                const d = 0.36 + Math.min(i, 12) * 0.05;
                this.pendingMeteors.push({
                  x: t.x,
                  y: t.y,
                  radius,
                  delay: d,
                  maxDelay: d,
                  damage: Math.round(spell.damage * 0.85 * mult),
                  spell,
                  color: spell.color,
                });
              }
            } else {
              const total = 8;
              const centerY = (this.height - this.playBottomMargin) * 0.5;
              for (let i = 0; i < total; i++) {
                const a = (i / total) * Math.PI * 2 + 0.25;
                const rx = this.width * (i % 2 === 0 ? 0.34 : 0.18);
                const ry = (this.height - this.playBottomMargin) * (i % 2 === 0 ? 0.3 : 0.16);
                const d = 0.36 + i * 0.06;
                this.pendingMeteors.push({
                  x: this._clampX(this.width * 0.5 + Math.cos(a) * rx),
                  y: this._clampY(centerY + Math.sin(a) * ry),
                  radius: spell.radius,
                  delay: d,
                  maxDelay: d,
                  damage: hitDmg,
                  spell,
                  color: spell.color,
                });
              }
            }
            break;
          }
          const total = Math.min(8, spell.count);
          for (let i = 0; i < total; i++) {
            const ang = (i / total) * Math.PI * 2 + Math.random() * 0.5;
            const dist = i === 0 ? 0 : 75;
            this.pendingMeteors.push({
              x: this._clampX(cx + Math.cos(ang) * dist),
              y: this._clampY(cy + Math.sin(ang) * dist),
              radius: spell.radius,
              delay: 0.48 + i * 0.16,
              maxDelay: 0.48 + i * 0.16,
              damage: hitDmg,
              spell,
              color: spell.color,
            });
          }
          break;
        }
        case 'shield': {
          const hadDebuff = (p.selfBurn > 0 || p.selfPoison > 0 || p.selfFreeze > 0 || p.selfSlow > 0 || p.selfStun > 0);
          if (mods.global) {
            p.shieldTimer = 8.0 * durMult;
            p.shieldCharges = 4 + (mods.power ? 1 : 0) + (mods.giant ? 1 : 0);
            p.shieldReflect = true;
            p.shieldColor = spell.color;
            const healAmt = (mods.vampiric && mods.mana_drain) ? 45 : (mods.vampiric || spell.primaryElement === 'light') ? 35 : 15;
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            this._addFloatingText(p.x, p.y - 36, `+${healAmt} HP`, '#4ade80', 1.05);
            if (mods.mana_drain) {
              p.mana = Math.min(p.maxMana, p.mana + 45);
              this._addFloatingText(p.x, p.y - 54, '+45 МАНА', '#38bdf8', 0.98);
            }
            if (mods.vampiric && mods.mana_drain) {
              p.selfBurn = 0; p.selfPoison = 0; p.selfFreeze = 0; p.selfSlow = 0; p.selfStun = 0;
              if (hadDebuff) this._addFloatingText(p.x, p.y - 70, 'ОЧИЩЕНИЕ!', '#bae6fd', 1.0);
            }
            if (mods.fast) {
              p.hasteTimer = Math.max(p.hasteTimer || 0, 4.0);
              this._addFloatingText(p.x, p.y - 72, 'УСКОРЕНИЕ!', '#fde047', 0.96);
            }
            for (let i = 0; i < this.projectiles.length; i++) {
              const pr = this.projectiles[i];
              if (this._isHostileProjectile(pr, ownerId)) {
                pr.fromEnemy = false;
                pr.ownerId = ownerId;
                if (pr.spellRef) pr.spellRef = { ...pr.spellRef, _ownerId: ownerId };
                if (pr.hitIds) pr.hitIds.clear();
                pr.reflected = true;
                pr.vx = -pr.vx * 1.8;
                pr.vy = -pr.vy * 1.8;
                pr.damage = Math.round(pr.damage * 1.6);
                pr.color = '#67e8f9';
                pr.life = Math.max(pr.life || 0, 1.6);
              }
            }
            this.waves.push({ x: ox, y: oy, radius: 16, maxRadius: arenaDiag, color: spell.color, life: 0.48, maxLife: 0.48 });
            for (let i = 0; i < liveEnemies.length; i++) {
              this._applySpellHit(liveEnemies[i], hitDmg, spell, ox, oy);
            }
            break;
          }
          p.shieldTimer = 5.5 * durMult;
          p.shieldCharges = 2 + (mods.power ? 1 : 0) + (mods.giant ? 1 : 0);
          p.shieldReflect = Boolean(mods.ricochet || spell.primaryElement === 'light' || spell.primaryElement === 'ice');
          p.shieldColor = spell.color;
          if (mods.vampiric || spell.primaryElement === 'light') {
            const healAmt = (mods.vampiric && mods.mana_drain) ? 30 : 20;
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            this._addFloatingText(p.x, p.y - 36, `+${healAmt} HP`, '#4ade80', 1.0);
          }
          if (mods.mana_drain) {
            p.mana = Math.min(p.maxMana, p.mana + 35);
            this._addFloatingText(p.x, p.y - 54, '+35 МАНА', '#38bdf8', 0.96);
          }
          if (mods.vampiric && mods.mana_drain) {
            p.selfBurn = 0; p.selfPoison = 0; p.selfFreeze = 0; p.selfSlow = 0; p.selfStun = 0;
            if (hadDebuff) this._addFloatingText(p.x, p.y - 70, 'ОЧИЩЕНИЕ!', '#bae6fd', 1.0);
          }
          if (mods.fast) {
            p.hasteTimer = Math.max(p.hasteTimer || 0, 4.0);
            this._addFloatingText(p.x, p.y - 72, 'УСКОРЕНИЕ!', '#fde047', 0.96);
          }
          this.waves.push({ x: ox, y: oy, radius: 12, maxRadius: spell.radius, color: spell.color, life: 0.34, maxLife: 0.34 });
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (this._shouldIgnoreTarget(en, ownerId)) continue;
            if (Math.hypot(en.x - ox, en.y - oy) <= spell.radius + en.radius) {
              this._applySpellHit(en, hitDmg, spell, ox, oy);
            }
          }
          break;
        }
        case 'blink': {
          if (!isEcho && mods.global) {
            const startX = p.x;
            const startY = p.y;
            this._areaSpellHit(startX, startY, spell.radius * 0.85, Math.round(spell.damage * 0.85 * mult), spell);
            this.waves.push({ x: startX, y: startY, radius: 12, maxRadius: spell.radius, color: spell.color, life: 0.32, maxLife: 0.32 });

            if (liveEnemies.length > 0) {
              const sorted = liveEnemies.slice().sort((a, b) => Math.hypot(a.x - startX, a.y - startY) - Math.hypot(b.x - startX, b.y - startY));
              const chainCap = Math.min(10, sorted.length);
              let curX = startX;
              let curY = startY;
              for (let i = 0; i < chainCap; i++) {
                const t = sorted[i];
                this.lightnings.push({ points: [{ x: curX, y: curY }, { x: t.x, y: t.y }], color: spell.color, life: 0.3, maxLife: 0.3 });
                this.waves.push({ x: t.x, y: t.y, radius: 10, maxRadius: spell.radius * 0.85, color: spell.color, life: 0.28, maxLife: 0.28 });
                this._applySpellHit(t, hitDmg, spell, curX, curY);
                curX = t.x;
                curY = t.y;
              }
              for (let i = chainCap; i < sorted.length; i++) {
                const t = sorted[i];
                this.lightnings.push({ points: [{ x: curX, y: curY }, { x: t.x, y: t.y }], color: spell.color, life: 0.28, maxLife: 0.28 });
                this._applySpellHit(t, hitDmg, spell, curX, curY);
              }
              this.lightnings.push({ points: [{ x: curX, y: curY }, { x: cx, y: cy }], color: spell.color, life: 0.3, maxLife: 0.3 });
            } else {
              this.lightnings.push({ points: [{ x: startX, y: startY }, { x: cx, y: cy }], color: spell.color, life: 0.32, maxLife: 0.32 });
            }

            p.x = cx;
            p.y = cy;
            p.hasMoveTarget = false;
            p.invulnTimer = Math.max(p.invulnTimer, 0.75);
            this._areaSpellHit(cx, cy, spell.radius, hitDmg, spell);
            this.waves.push({ x: cx, y: cy, radius: 12, maxRadius: spell.radius * 1.15, color: spell.color, life: 0.36, maxLife: 0.36 });
            break;
          }
          if (!isEcho) {
            const startX = p.x;
            const startY = p.y;
            const dx = cx - startX;
            const dy = cy - startY;
            const d = Math.hypot(dx, dy);
            const dist = Math.min(d, 400);
            const destX = d > 1 ? this._clampX(startX + (dx / d) * dist) : startX;
            const destY = d > 1 ? this._clampY(startY + (dy / d) * dist) : startY;

            this._areaSpellHit(startX, startY, spell.radius * 0.85, Math.round(spell.damage * 0.85 * mult), spell);
            this.waves.push({ x: startX, y: startY, radius: 10, maxRadius: spell.radius * 0.85, color: spell.color, life: 0.3, maxLife: 0.3 });

            p.x = destX;
            p.y = destY;
            p.hasMoveTarget = false;
            p.invulnTimer = Math.max(p.invulnTimer, 0.35);

            if (mods.push || mods.stun) {
              this.beams.push({ x1: startX, y1: startY, x2: destX, y2: destY, width: Math.max(28, spell.radius * 0.35), color: spell.color, life: 0.32, maxLife: 0.32 });
              const sdx = destX - startX;
              const sdy = destY - startY;
              const sLenSq = sdx * sdx + sdy * sdy || 1;
              for (let j = 0; j < this.enemies.length; j++) {
                const en = this.enemies[j];
                if (this._shouldIgnoreTarget(en, ownerId)) continue;
                const t = Math.max(0, Math.min(1, ((en.x - startX) * sdx + (en.y - startY) * sdy) / sLenSq));
                const px = startX + t * sdx;
                const py = startY + t * sdy;
                if (Math.hypot(en.x - px, en.y - py) <= en.radius + 42) {
                  this._applySpellHit(en, hitDmg, spell, startX, startY);
                  en.statuses.stun = Math.max(en.statuses.stun, 1.2);
                  const segLen = Math.hypot(sdx, sdy) || 1;
                  if (en.isPlayerProxy) {
                    this._applyProxyEffect(en, {
                      stun: 0.85,
                      knockVx: (sdx / segLen) * 260,
                      knockVy: (sdy / segLen) * 260,
                    });
                  } else {
                    en.vx += (sdx / segLen) * 260;
                    en.vy += (sdy / segLen) * 260;
                  }
                }
              }
            }

            this._areaSpellHit(destX, destY, spell.radius, hitDmg, spell);
            this.waves.push({ x: destX, y: destY, radius: 10, maxRadius: spell.radius, color: spell.color, life: 0.34, maxLife: 0.34 });
            this.lightnings.push({ points: [{ x: startX, y: startY }, { x: destX, y: destY }], color: spell.color, life: 0.28, maxLife: 0.28 });
            if (mods.leaveZone) {
              const zx = spell.primaryElement === 'time' ? startX : destX;
              const zy = spell.primaryElement === 'time' ? startY : destY;
              this.zones.push(
                Runecaster.Entities.createZone({
                  x: zx, y: zy, radius: Math.round(spell.radius * 0.85), damage: Math.max(12, Math.round(hitDmg * 0.35)),
                  element: spell.primaryElement, elementsPresent: elList, color: spell.color,
                  duration: 3.0 * durMult, tickRate: 0.36, pullStrength: mods.pull || spell.primaryElement === 'void' ? 215 : 0, spellRef: spell,
                })
              );
            }
          }
          break;
        }
        case 'turret': {
          const total = mods.global ? 6 : Math.min(4, spell.count);
          const offR = mods.global ? Math.min(220, this.height * 0.32) : (total === 1 ? 0 : 42);
          for (let i = 0; i < total; i++) {
            const a = (i / total) * Math.PI * 2;
            const turret = Runecaster.Entities.createTurret({
              x: this._clampX(cx + Math.cos(a) * offR),
              y: this._clampY(cy + Math.sin(a) * offR),
              damage: hitDmg,
              element: spell.primaryElement,
              elementsPresent: elList,
              color: spell.color,
              duration: (mods.giant ? 10 : 7.5) * durMult,
              fireCd: mods.fast ? 0.32 : 0.52,
              modifiers: mods,
              spellRef: spell,
            });
            turret.slotIndex = i;
            turret._shotIdx = 0;
            this.turrets.push(turret);
          }
          this._spawnBurst(cx, cy, spell.color, 14, 120);
          break;
        }
        case 'minion': {
          const mRadius = mods.colossal ? 22 : mods.giant ? 19 : 15;
          if (mods.global) {
            const total = Math.min(8, Math.max(6, spell.count));
            for (let i = 0; i < total; i++) {
              const target = liveEnemies.length > 0 ? liveEnemies[i % liveEnemies.length] : null;
              const a = (i / total) * Math.PI * 2;
              const sx = target ? this._clampX(target.x + Math.cos(a) * 44) : this._clampX(ox + Math.cos(a) * 160);
              const sy = target ? this._clampY(target.y + Math.sin(a) * 44) : this._clampY(oy + Math.sin(a) * 120);
              this.minions.push(
                Runecaster.Entities.createMinion({
                  x: sx,
                  y: sy,
                  radius: mRadius,
                  damage: hitDmg,
                  speed: mods.fast ? 320 : 265,
                  element: spell.primaryElement,
                  elementsPresent: elList,
                  color: spell.color,
                  duration: 8.5 * durMult,
                  attackCd: mods.fast ? 0.36 : 0.55,
                  spellRef: spell,
                })
              );
            }
            this._spawnBurst(ox, oy, spell.color, 18, 150);
            break;
          }
          const total = Math.min(4, spell.count);
          for (let i = 0; i < total; i++) {
            const a = (i / total) * Math.PI * 2;
            this.minions.push(
              Runecaster.Entities.createMinion({
                x: this._clampX(ox + Math.cos(a) * 34),
                y: this._clampY(oy + Math.sin(a) * 34),
                radius: mRadius,
                damage: hitDmg,
                speed: mods.fast ? 290 : 225,
                element: spell.primaryElement,
                elementsPresent: elList,
                color: spell.color,
                duration: 8.5 * durMult,
                attackCd: mods.fast ? 0.36 : 0.55,
                spellRef: spell,
              })
            );
          }
          this._spawnBurst(ox, oy, spell.color, 14, 120);
          break;
        }
      }
    }

    _triggerSplash(x, y, radius, damage, spell, excludeId) {
      const col = (spell && spell.color) || '#ff5722';
      const ownerId = (spell && spell._ownerId) || this._activeCasterId || null;
      this.waves.push({ x, y, radius: 8, maxRadius: radius, color: col, life: 0.24, maxLife: 0.24 });
      for (let i = 0; i < this.enemies.length; i++) {
        const other = this.enemies[i];
        if (this._shouldIgnoreTarget(other, ownerId)) continue;
        if (other.id !== excludeId && Math.hypot(other.x - x, other.y - y) <= radius) {
          this._applySpellHit(other, damage, spell, x, y);
        }
      }
    }

    _emitShards(x, y, count, damage, spell, excludeId, ownerOverride) {
      const col = (spell && spell.color) || '#93c5fd';
      const el = (spell && spell.primaryElement) || 'arcane';
      const els = (spell && spell.elements) || [];
      const ownerId = ownerOverride || (spell && spell._ownerId) || this._activeCasterId || 'p1';
      const hitIds = (excludeId instanceof Set || Array.isArray(excludeId))
        ? new Set(excludeId)
        : (excludeId ? new Set([excludeId]) : new Set());
      for (let s = 0; s < count; s++) {
        const a = (s / count) * Math.PI * 2 + 0.2;
        const sh = Runecaster.Entities.createProjectile({
          x, y, vx: Math.cos(a) * 500, vy: Math.sin(a) * 500,
          radius: 5, damage, element: el, elementsPresent: els, color: col,
          life: 0.7, isShard: true, spellRef: spell, hitIds: new Set(hitIds),
        });
        sh.ownerId = ownerId;
        this.projectiles.push(sh);
      }
    }

    _areaSpellHit(x, y, radius, damage, spell) {
      const ownerId = (spell && spell._ownerId) || this._activeCasterId || null;
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (this._shouldIgnoreTarget(en, ownerId)) continue;
        if (Math.hypot(en.x - x, en.y - y) <= radius + en.radius) {
          this._applySpellHit(en, damage, spell, x, y);
        }
      }
    }

    _applyPvpSpellHit(proxy, baseDamage, spell, srcX, srcY) {
      const targetP = this._getPlayerById(proxy.playerId);
      if (!targetP || targetP.hp <= 0 || targetP.invulnTimer > 0) return;

      const mods = (spell && spell.modifiers) || {};
      const elList = spell && spell.elements && spell.elements.length ? spell.elements : [];
      const primary = (spell && spell.primaryElement) || 'arcane';
      const ownerId = (spell && spell._ownerId) || this._activeCasterId || null;
      const casterP = ownerId ? this._getPlayerById(ownerId) : null;

      if (targetP.shieldTimer > 0 && targetP.shieldCharges > 0) {
        targetP.shieldCharges--;
        targetP.invulnTimer = 0.4;
        if (targetP.shieldCharges <= 0) targetP.shieldTimer = 0;
        this._addFloatingText(targetP.x, targetP.y - 32, 'БЛОК ЩИТОМ', targetP.shieldColor || '#67e8f9', 0.95);
        this._spawnBurst(targetP.x, targetP.y, targetP.shieldColor || '#67e8f9', 12, 140);
        Runecaster.Audio.playShieldBreak();
        return;
      }

      let dmg = baseDamage;
      if (proxy.statuses.poison > 0) dmg = Math.round(dmg * 1.25);
      if (proxy.statuses.curse > 0) dmg = Math.round(dmg * 1.35);
      if (mods.execute && targetP.hp / targetP.maxHp <= 0.35) {
        dmg = Math.round(dmg * 1.6);
      }

      let reacted = false;
      for (let i = 0; i < elList.length; i++) {
        const res = Runecaster.Spells.checkReaction(proxy.statuses, elList[i]);
        if (res) {
          res.consume.forEach((k) => { proxy.statuses[k] = 0; });
          this._triggerReaction(res.reaction, proxy, dmg, ownerId);
          dmg = Math.round(dmg * (res.reaction.id === 'superconduct' ? 1.85 : 1.22));
          reacted = true;
          break;
        }
      }
      if (!reacted && spell && spell.fusionReaction && (!proxy._fusionCd || proxy._fusionCd <= 0)) {
        proxy._fusionCd = 0.85;
        this._triggerReaction(spell.fusionReaction, proxy, dmg, ownerId);
        dmg = Math.round(dmg * (spell.fusionReaction.id === 'superconduct' ? 1.45 : 1.2));
      }

      const stDur = mods.long ? 1.3 : 1.0;
      for (let i = 0; i < elList.length; i++) {
        const el = elList[i];
        if (el === 'fire' || el === 'cosmic') { proxy.statuses.burn = Math.max(proxy.statuses.burn, 2.5 * stDur); targetP.selfBurn = Math.max(targetP.selfBurn, 2.0 * stDur); }
        else if (el === 'ice') { proxy.statuses.chill = Math.max(proxy.statuses.chill, 2.2 * stDur); targetP.selfSlow = Math.max(targetP.selfSlow, 1.4 * stDur); }
        else if (el === 'lightning') proxy.statuses.shock = Math.max(proxy.statuses.shock, 2.5 * stDur);
        else if (el === 'void') proxy.statuses.voidMark = Math.max(proxy.statuses.voidMark, 3.0 * stDur);
        else if (el === 'poison') { proxy.statuses.poison = Math.max(proxy.statuses.poison, 2.5 * stDur); targetP.selfPoison = Math.max(targetP.selfPoison, 2.0 * stDur); }
        else if (el === 'water') proxy.statuses.wet = Math.max(proxy.statuses.wet, 2.5 * stDur);
        else if (el === 'wind') proxy.statuses.wind = Math.max(proxy.statuses.wind, 2.2 * stDur);
        else if (el === 'earth') proxy.statuses.earth = Math.max(proxy.statuses.earth, 2.2 * stDur);
      }
      if (mods.freeze) targetP.selfFreeze = Math.max(targetP.selfFreeze, 0.85 * stDur);
      if (mods.stun) targetP.selfStun = Math.max(targetP.selfStun, 0.65 * stDur);
      if (mods.slow) targetP.selfSlow = Math.max(targetP.selfSlow, 1.5 * stDur);

      if (srcX !== undefined && (mods.push || mods.pullToPlayer)) {
        const sign = mods.pullToPlayer && casterP ? -1 : 1;
        const rx = mods.pullToPlayer && casterP ? targetP.x - casterP.x : targetP.x - srcX;
        const ry = mods.pullToPlayer && casterP ? targetP.y - casterP.y : targetP.y - srcY;
        const d = Math.hypot(rx, ry) || 1;
        targetP.knockVx += (rx / d) * 260 * sign;
        targetP.knockVy += (ry / d) * 260 * sign;
      }

      if ((mods.vampiric || elList.includes('light')) && casterP) {
        casterP.hp = Math.min(casterP.maxHp, casterP.hp + (mods.vampiric ? 4 : 2));
      }
      if (mods.mana_drain && casterP) {
        casterP.mana = Math.min(casterP.maxMana, casterP.mana + 5);
      }

      const finalDmg = Math.max(4, Math.round(dmg * 0.55));
      targetP.hp = Math.max(0, targetP.hp - finalDmg);
      proxy.hp = targetP.hp;
      targetP.hurtFlash = 0.2;
      targetP.invulnTimer = 0.14;

      const elColor = Runecaster.Spells.ELEMENTS[primary] ? Runecaster.Spells.ELEMENTS[primary].color : '#f43f5e';
      this._addFloatingText(targetP.x + (Math.random() - 0.5) * 14, targetP.y - targetP.radius - 10, `-${finalDmg}`, elColor, finalDmg >= 45 ? 1.15 : 0.95);
      this._spawnBurst(targetP.x, targetP.y, elColor, 7, 120);
      Runecaster.Audio.playHurt();
      this._checkPvpRoundEnd();
    }

    _checkPvpRoundEnd() {
      if (!this.mp.active || this.mp.subMode !== 'pvp' || this.mp.roundResetTimer > 0) return;
      const p1 = this._getPlayerById('p1');
      const p2 = this._getPlayerById('p2');
      if (!p1 || !p2) return;
      if (p1.hp <= 0 || p2.hp <= 0) {
        const winner = p1.hp <= 0 && p2.hp <= 0 ? null : (p2.hp <= 0 ? 'p1' : 'p2');
        if (winner === 'p1') {
          this.mp.scores.p1++;
          this.mp.roundBanner = `ПОБЕДА ${p1.name.toUpperCase()}!`;
        } else if (winner === 'p2') {
          this.mp.scores.p2++;
          this.mp.roundBanner = `ПОБЕДА ${p2.name.toUpperCase()}!`;
        } else {
          this.mp.roundBanner = 'НИЧЬЯ!';
        }
        this.mp.roundResetTimer = 2.6;
        this._addFloatingText(this.width * 0.5, 160, this.mp.roundBanner, '#fde047', 1.4, -18);
      }
    }

    _damageReactionTarget(target, amount, ownerId) {
      if (!target || this._shouldIgnoreTarget(target, ownerId)) return;
      if (target.isPlayerProxy) {
        const targetP = this._getPlayerById(target.playerId);
        if (!targetP || targetP.hp <= 0 || targetP.invulnTimer > 0) return;
        const scaled = Math.max(4, Math.round(amount * 0.5));
        targetP.hp = Math.max(0, targetP.hp - scaled);
        target.hp = targetP.hp;
        targetP.hurtFlash = 0.16;
        this._addFloatingText(targetP.x, targetP.y - 26, `-${scaled}`, '#fb923c', 0.95);
        this._checkPvpRoundEnd();
        return;
      }
      target.hp -= amount;
      target.hitFlash = 0.1;
    }

    _applySpellHit(enemy, baseDamage, spell, srcX, srcY) {
      if (!enemy || enemy.hp <= 0) return;
      const ownerId = (spell && spell._ownerId) || this._activeCasterId || null;
      if (this._shouldIgnoreTarget(enemy, ownerId)) return;
      if (enemy.isPlayerProxy) {
        this._applyPvpSpellHit(enemy, baseDamage, spell, srcX, srcY);
        return;
      }

      const casterP = ownerId ? this._getPlayerById(ownerId) : this.player;

      const mods = (spell && spell.modifiers) || {};
      const elList = spell && spell.elements && spell.elements.length ? spell.elements : [];
      const primary = (spell && spell.primaryElement) || 'arcane';
      let dmg = baseDamage;

      if (enemy.statuses.poison > 0) dmg = Math.round(dmg * 1.25);
      if (enemy.statuses.curse > 0) dmg = Math.round(dmg * 1.35);

      if (mods.execute) {
        const ratio = enemy.hp / enemy.maxHp;
        if (!enemy.isBoss && !enemy.isDummy && ratio <= 0.25) {
          dmg = enemy.hp + 10;
          this._addFloatingText(enemy.x, enemy.y - 34, 'КАЗНЬ!', '#f43f5e', 1.2);
        } else if (ratio <= 0.4) {
          dmg = Math.round(dmg * 2.1);
        }
      }

      if (enemy.armored && !mods.pierce && !elList.includes('poison') && !elList.includes('lightning')) {
        dmg = Math.max(4, Math.round(dmg * 0.6));
      }

      if (enemy.shieldHp > 0 && enemy.shieldElement) {
        const elDef = Runecaster.Spells.ELEMENTS[enemy.shieldElement];
        const opp = elDef ? elDef.opposite : null;
        if (opp && elList.includes(opp)) {
          enemy.shieldHp = 0;
          enemy.statuses.stun = Math.max(enemy.statuses.stun, 1.3);
          this._addFloatingText(enemy.x, enemy.y - 30, 'ЩИТ РАЗБИТ!', '#fde047', 1.15);
          this._spawnBurst(enemy.x, enemy.y, elDef.color, 18, 170);
          Runecaster.Audio.playShieldBreak();
        } else {
          const sDmg = Math.max(2, Math.round(dmg * 0.5));
          enemy.shieldHp = Math.max(0, enemy.shieldHp - sDmg);
          enemy.hitFlash = 0.1;
          this._addFloatingText(enemy.x, enemy.y - 20, `${sDmg}`, '#cbd5e1', 0.85);
          if (enemy.shieldHp === 0) {
            this._addFloatingText(enemy.x, enemy.y - 30, 'ЩИТ СНЯТ', '#fde047', 1.0);
            Runecaster.Audio.playShieldBreak();
          }
          return;
        }
      }

      let reacted = false;
      for (let i = 0; i < elList.length; i++) {
        const res = Runecaster.Spells.checkReaction(enemy.statuses, elList[i]);
        if (res) {
          res.consume.forEach((k) => { enemy.statuses[k] = 0; });
          this._triggerReaction(res.reaction, enemy, dmg, ownerId);
          dmg = Math.round(dmg * (res.reaction.id === 'superconduct' ? 2.2 : res.reaction.id === 'void_detonation' ? 1.4 : 1.25));
          reacted = true;
          break;
        }
      }
      if (!reacted && spell && spell.fusionReaction && (!enemy._fusionCd || enemy._fusionCd <= 0)) {
        enemy._fusionCd = 0.85;
        this._triggerReaction(spell.fusionReaction, enemy, dmg, ownerId);
        dmg = Math.round(dmg * (spell.fusionReaction.id === 'superconduct' ? 1.6 : 1.25));
      }

      const stDur = mods.long ? 1.45 : 1.0;
      for (let i = 0; i < elList.length; i++) {
        const el = elList[i];
        if (el === 'fire' || el === 'cosmic') {
          enemy.statuses.burn = Math.max(enemy.statuses.burn, 3.2 * stDur);
          enemy.statuses.burnDmg = Math.max(enemy.statuses.burnDmg, Math.max(6, Math.round(dmg * 0.22)));
        } else if (el === 'ice') {
          enemy.statuses.chill = Math.max(enemy.statuses.chill, 3.2 * stDur);
        } else if (el === 'lightning') {
          enemy.statuses.shock = Math.max(enemy.statuses.shock, 3.2 * stDur);
        } else if (el === 'void') {
          enemy.statuses.voidMark = Math.max(enemy.statuses.voidMark, 3.8 * stDur);
        } else if (el === 'poison') {
          enemy.statuses.poison = Math.max(enemy.statuses.poison, 4.0 * stDur);
          enemy.statuses.poisonDmg = Math.max(enemy.statuses.poisonDmg, Math.max(5, Math.round(dmg * 0.18)));
        } else if (el === 'water') {
          enemy.statuses.wet = Math.max(enemy.statuses.wet, 4.5 * stDur);
        } else if (el === 'wind') {
          enemy.statuses.wind = Math.max(enemy.statuses.wind, 3.5 * stDur);
        } else if (el === 'earth') {
          enemy.statuses.earth = Math.max(enemy.statuses.earth, 3.5 * stDur);
        } else if (el === 'nature') {
          enemy.statuses.root = Math.max(enemy.statuses.root, 1.4 * stDur);
        } else if (el === 'time') {
          enemy.statuses.chill = Math.max(enemy.statuses.chill, 3.8 * stDur);
        } else if (el === 'mind') {
          enemy.statuses.fear = Math.max(enemy.statuses.fear, 2.0 * stDur);
        } else if (el === 'sound') {
          enemy.statuses.stun = Math.max(enemy.statuses.stun, 0.85 * stDur);
        } else if (el === 'blood') {
          enemy.statuses.curse = Math.max(enemy.statuses.curse, 3.8 * stDur);
        }
      }

      if (mods.freeze) enemy.statuses.freeze = Math.max(enemy.statuses.freeze, 2.0 * stDur);
      if (mods.burn) {
        enemy.statuses.burn = Math.max(enemy.statuses.burn, 3.5 * stDur);
        enemy.statuses.burnDmg = Math.max(enemy.statuses.burnDmg, Math.max(7, Math.round(dmg * 0.25)));
      }
      if (mods.poison_mod) {
        enemy.statuses.poison = Math.max(enemy.statuses.poison, 4.0 * stDur);
        enemy.statuses.poisonDmg = Math.max(enemy.statuses.poisonDmg, Math.max(6, Math.round(dmg * 0.2)));
      }
      if (mods.stun) enemy.statuses.stun = Math.max(enemy.statuses.stun, 1.2 * stDur);
      if (mods.slow) enemy.statuses.chill = Math.max(enemy.statuses.chill, 3.2 * stDur);
      if (mods.fear) enemy.statuses.fear = Math.max(enemy.statuses.fear, 2.4 * stDur);
      if (mods.curse) enemy.statuses.curse = Math.max(enemy.statuses.curse, 4.5 * stDur);

      if (mods.banish && !enemy.isBoss && !enemy.isDummy && casterP) {
        const dx = enemy.x - casterP.x;
        const dy = enemy.y - casterP.y;
        const d = Math.hypot(dx, dy) || 1;
        enemy.x = this._clampX(enemy.x + (dx / d) * 180);
        enemy.y = this._clampY(enemy.y + (dy / d) * 180);
      }

      if (mods.pullToPlayer && casterP && !enemy.isDummy) {
        const dx = casterP.x - enemy.x;
        const dy = casterP.y - enemy.y;
        const d = Math.hypot(dx, dy) || 1;
        enemy.vx += (dx / d) * 480;
        enemy.vy += (dy / d) * 480;
      } else if (mods.push && srcX !== undefined && !enemy.isDummy) {
        const dx = enemy.x - srcX;
        const dy = enemy.y - srcY;
        const d = Math.hypot(dx, dy) || 1;
        const force = spell && spell.form === 'blast' ? 540 : 320;
        enemy.vx += (dx / d) * force;
        enemy.vy += (dy / d) * force;
      }
      if (mods.pull && !enemy.isDummy) {
        for (let j = 0; j < this.enemies.length; j++) {
          const other = this.enemies[j];
          if (other.id === enemy.id || other.isDummy || other.isPlayerProxy) continue;
          const dx = enemy.x - other.x;
          const dy = enemy.y - other.y;
          const d = Math.hypot(dx, dy);
          if (d > 6 && d < 175) {
            other.vx += (dx / d) * 260;
            other.vy += (dy / d) * 260;
          }
        }
      }
      if ((mods.vampiric || elList.includes('light')) && casterP) {
        const heal = mods.vampiric ? Math.max(2, Math.round(dmg * 0.08)) : 1;
        casterP.hp = Math.min(casterP.maxHp, casterP.hp + heal);
      }
      if (mods.mana_drain && casterP) {
        casterP.mana = Math.min(casterP.maxMana, casterP.mana + 5);
      }

      enemy.hp -= dmg;
      enemy.hitFlash = 0.11;
      const elColor = Runecaster.Spells.ELEMENTS[primary] ? Runecaster.Spells.ELEMENTS[primary].color : '#93c5fd';
      this._addFloatingText(enemy.x + (Math.random() - 0.5) * 14, enemy.y - enemy.radius - 6, `${dmg}`, elColor, dmg >= 75 ? 1.15 : 0.92);
      this._spawnBurst(enemy.x, enemy.y, elColor, 5, 95);

      if (enemy.isDummy && enemy.hp <= 0) {
        enemy.hp = enemy.maxHp;
        this._addFloatingText(enemy.x, enemy.y - 36, 'РЕГЕНЕРАЦИЯ МАНЕКЕНА', '#94a3b8', 0.9);
      }
    }

    _triggerReaction(reaction, enemy, baseDmg, ownerId = null) {
      Runecaster.Audio.playReaction(reaction.id);

      const rDmg = Math.round(Math.max(28, baseDmg * 0.8));
      const rRad = 125;
      const casterP = ownerId ? this._getPlayerById(ownerId) : this.player;

      this._addFloatingText(enemy.x, enemy.y - enemy.radius - 26, reaction.name, reaction.accent, 1.2, -52);
      this.waves.push({ x: enemy.x, y: enemy.y, radius: 10, maxRadius: rRad, color: reaction.accent, life: 0.3, maxLife: 0.3 });
      this._spawnBurst(enemy.x, enemy.y, reaction.accent, 18, 210);

      const mkShard = (x, y, vx, vy, damage, element, color, life) => {
        const sh = Runecaster.Entities.createProjectile({
          x, y, vx, vy, radius: 6, damage, element, color, life, isShard: true, hitIds: new Set([enemy.id]),
        });
        sh.ownerId = ownerId || 'p1';
        return sh;
      };

      if (reaction.id === 'thermo' || reaction.id === 'acid_blast' || reaction.id === 'magma_quake') {
        if (reaction.id === 'magma_quake') {
          enemy.statuses.stun = Math.max(enemy.statuses.stun, 1.5);
          this._applyProxyEffect(enemy, { stun: 0.9 });
        }
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          if (other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= rRad) {
            this._damageReactionTarget(other, rDmg, ownerId);
            if (reaction.id === 'acid_blast') other.armored = false;
            if (reaction.id === 'magma_quake') {
              other.statuses.stun = Math.max(other.statuses.stun, 1.0);
              this._applyProxyEffect(other, { stun: 0.7 });
            }
          }
        }
      } else if (reaction.id === 'deep_freeze') {
        enemy.statuses.freeze = Math.max(enemy.statuses.freeze, 3.0);
        this._applyProxyEffect(enemy, { freeze: 1.2 });
        this._damageReactionTarget(enemy, Math.round(rDmg * 0.6), ownerId);
      } else if (reaction.id === 'electroshock') {
        const wetFoes = this.enemies.filter((e) => !this._shouldIgnoreTarget(e, ownerId) && (e.id === enemy.id || e.statuses.wet > 0 || Math.hypot(e.x - enemy.x, e.y - enemy.y) < rRad));
        const pts = [];
        for (let i = 0; i < wetFoes.length; i++) {
          const target = wetFoes[i];
          pts.push({ x: target.x, y: target.y });
          this._damageReactionTarget(target, rDmg, ownerId);
        }
        if (pts.length > 1) this.lightnings.push({ points: pts, color: '#38bdf8', life: 0.3, maxLife: 0.3 });
      } else if (reaction.id === 'fire_tornado') {
        const z = Runecaster.Entities.createZone({
          x: enemy.x, y: enemy.y, radius: 130, damage: Math.round(rDmg * 0.4), element: 'fire', elementsPresent: ['fire', 'wind'],
          color: '#fb7185', duration: 2.6, tickRate: 0.35, pullStrength: 160,
        });
        z.ownerId = ownerId || 'p1';
        this.zones.push(z);
      } else if (reaction.id === 'superconduct') {
        for (let s = 0; s < 4; s++) {
          const ang = (s / 4) * Math.PI * 2 + Math.random() * 0.5;
          this.projectiles.push(mkShard(enemy.x, enemy.y, Math.cos(ang) * 520, Math.sin(ang) * 520, Math.round(rDmg * 0.55), 'ice', '#bae6fd', 0.65));
        }
      } else if (reaction.id === 'overload') {
        this.addShake(5, 0.14);
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          const dx = other.x - enemy.x;
          const dy = other.y - enemy.y;
          const d = Math.hypot(dx, dy);
          if (d <= rRad) {
            if (other.id !== enemy.id) this._damageReactionTarget(other, rDmg, ownerId);
            const nx = d > 1 ? dx / d : 1;
            const ny = d > 1 ? dy / d : 0;
            if (other.isPlayerProxy) this._applyProxyEffect(other, { knockVx: nx * 300, knockVy: ny * 300 });
            else { other.vx += nx * 320; other.vy += ny * 320; }
          }
        }
      } else if (reaction.id === 'void_detonation') {
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (other.isDummy || this._shouldIgnoreTarget(other, ownerId)) continue;
          const dx = enemy.x - other.x;
          const dy = enemy.y - other.y;
          const d = Math.hypot(dx, dy);
          if (d > 5 && d <= rRad * 1.35) {
            if (other.isPlayerProxy) this._applyProxyEffect(other, { knockVx: (dx / d) * 260, knockVy: (dy / d) * 260 });
            else { other.vx += (dx / d) * 290; other.vy += (dy / d) * 290; }
            if (other.id !== enemy.id) this._damageReactionTarget(other, Math.round(rDmg * 0.65), ownerId);
          }
        }
      } else if (reaction.id === 'steam_blast') {
        enemy.statuses.chill = Math.max(enemy.statuses.chill, 2.0);
        enemy.statuses.burn = Math.max(enemy.statuses.burn, 2.0);
        this._applyProxyEffect(enemy, { slow: 1.5, burn: 2.0 });
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          const dx = other.x - enemy.x;
          const dy = other.y - enemy.y;
          const d = Math.hypot(dx, dy);
          if (d <= rRad) {
            if (other.id !== enemy.id) this._damageReactionTarget(other, rDmg, ownerId);
            other.statuses.chill = Math.max(other.statuses.chill, 1.5);
            const nx = d > 1 ? dx / d : 1;
            const ny = d > 1 ? dy / d : 0;
            if (other.isPlayerProxy) this._applyProxyEffect(other, { slow: 1.2, knockVx: nx * 240, knockVy: ny * 240 });
            else { other.vx += nx * 240; other.vy += ny * 240; }
          }
        }
      } else if (reaction.id === 'eclipse') {
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          const d = Math.hypot(enemy.x - other.x, enemy.y - other.y);
          if (d <= rRad * 1.4) {
            if (!other.isDummy && d > 5) {
              if (other.isPlayerProxy) this._applyProxyEffect(other, { knockVx: ((enemy.x - other.x) / d) * 240, knockVy: ((enemy.y - other.y) / d) * 240 });
              else { other.vx += ((enemy.x - other.x) / d) * 260; other.vy += ((enemy.y - other.y) / d) * 260; }
            }
            if (other.id !== enemy.id) this._damageReactionTarget(other, rDmg, ownerId);
          }
        }
        if (casterP) {
          casterP.hp = Math.min(casterP.maxHp, casterP.hp + 8);
          this._addFloatingText(casterP.x, casterP.y - 32, '+8 HP', '#e879f9', 0.92);
        }
      } else if (reaction.id === 'blizzard') {
        enemy.statuses.freeze = Math.max(enemy.statuses.freeze, 1.6);
        this._applyProxyEffect(enemy, { freeze: 1.0 });
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= rRad) {
            other.statuses.chill = Math.max(other.statuses.chill, 2.5);
            this._applyProxyEffect(other, { slow: 1.5 });
          }
        }
        for (let s = 0; s < 5; s++) {
          const ang = (s / 5) * Math.PI * 2 + Math.random() * 0.4;
          this.projectiles.push(mkShard(enemy.x, enemy.y, Math.cos(ang) * 500, Math.sin(ang) * 500, Math.round(rDmg * 0.5), 'ice', '#7dd3fc', 0.65));
        }
      } else if (reaction.id === 'thunderclap') {
        enemy.statuses.stun = Math.max(enemy.statuses.stun, 1.4);
        this._applyProxyEffect(enemy, { stun: 0.85 });
        const pts = [{ x: enemy.x, y: enemy.y }];
        let hits = 0;
        for (let i = 0; i < this.enemies.length && hits < 4; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          if (other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= rRad * 1.8) {
            other.statuses.stun = Math.max(other.statuses.stun, 0.9);
            this._applyProxyEffect(other, { stun: 0.65 });
            this._damageReactionTarget(other, Math.round(rDmg * 0.85), ownerId);
            pts.push({ x: other.x, y: other.y });
            hits++;
          }
        }
        if (pts.length > 1) this.lightnings.push({ points: pts, color: '#fde047', life: 0.3, maxLife: 0.3 });
      } else if (reaction.id === 'spore_burst') {
        enemy.statuses.root = Math.max(enemy.statuses.root, 2.0);
        this._applyProxyEffect(enemy, { freeze: 0.9, poison: 2.5 });
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= rRad) {
            other.statuses.root = Math.max(other.statuses.root, 2.0);
            other.statuses.poison = Math.max(other.statuses.poison, 3.0);
            this._applyProxyEffect(other, { freeze: 0.8, poison: 2.0 });
          }
        }
        for (let s = 0; s < 5; s++) {
          const ang = (s / 5) * Math.PI * 2 + Math.random() * 0.4;
          this.projectiles.push(mkShard(enemy.x, enemy.y, Math.cos(ang) * 480, Math.sin(ang) * 480, Math.round(rDmg * 0.45), 'poison', '#86efac', 0.65));
        }
      } else if (reaction.id === 'necrosis') {
        enemy.armored = false;
        const missing = Math.max(0, (enemy.maxHp || 0) - enemy.hp);
        const execBonus = Math.min(260, rDmg + Math.round(missing * 0.12));
        this._damageReactionTarget(enemy, execBonus, ownerId);
        if (casterP) casterP.hp = Math.min(casterP.maxHp, casterP.hp + 6);
      } else if (reaction.id === 'solar_flare') {
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= rRad) {
            if (other.id !== enemy.id) this._damageReactionTarget(other, rDmg, ownerId);
            other.statuses.burn = Math.max(other.statuses.burn, 2.5);
            this._applyProxyEffect(other, { burn: 2.2 });
          }
        }
        if (casterP) casterP.hp = Math.min(casterP.maxHp, casterP.hp + 10);
      } else if (reaction.id === 'chrono_rift') {
        enemy.statuses.freeze = Math.max(enemy.statuses.freeze, 2.0);
        this._applyProxyEffect(enemy, { freeze: 1.0 });
        this._damageReactionTarget(enemy, rDmg, ownerId);
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          if (other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= rRad) {
            other.statuses.freeze = Math.max(other.statuses.freeze, 2.0);
            this._applyProxyEffect(other, { freeze: 1.0 });
            this._damageReactionTarget(other, Math.round(rDmg * 0.75), ownerId);
          }
        }
      } else if (reaction.id === 'holy_tide') {
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (this._shouldIgnoreTarget(other, ownerId)) continue;
          if (other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= rRad) {
            this._damageReactionTarget(other, Math.round(rDmg * 0.75), ownerId);
          }
        }
        if (casterP) {
          casterP.hp = Math.min(casterP.maxHp, casterP.hp + 10);
          casterP.mana = Math.min(casterP.maxMana, casterP.mana + 12);
        }
      }
    }

    _enforceEntityCaps() {
      const cap = (arr, max) => {
        if (arr.length > max) arr.splice(0, arr.length - max);
      };
      cap(this.projectiles, 140);
      cap(this.zones, 18);
      cap(this.turrets, 14);
      cap(this.walls, 22);
      cap(this.mines, 24);
      cap(this.minions, 20);
      cap(this.pendingMeteors, 28);
      cap(this.pendingEchoes, 80);
      cap(this.waves, 35);
      cap(this.beams, 30);
      cap(this.lightnings, 30);
      cap(this.slashes, 30);
      cap(this.particles, 220);
      cap(this.floatingTexts, 36);
      cap(this.craters, 14);
    }

    update(rawDt) {
      const dt = Math.min(rawDt, 0.05);
      this.time += dt;

      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

      if (this.mp.active && this.mp.role === 'guest') {
        this._updateVisualEffects(dt);
        for (let i = 0; i < this.projectiles.length; i++) {
          const pr = this.projectiles[i];
          if (pr.frozenTimer > 0) continue;
          pr.x += (pr.vx || 0) * dt;
          pr.y += (pr.vy || 0) * dt;
        }
        if (this.player && this.pointer) {
          const lp = this.player;
          lp.aimAngle = Math.atan2(this.pointer.y - lp.y, this.pointer.x - lp.x);
          if (this.state === 'playing' && !lp.downed && lp.hp > 0 && lp.selfFreeze <= 0 && lp.selfStun <= 0) {
            const moveSpeed = (lp.selfSlow > 0 ? lp.speed * 0.45 : lp.speed) * (lp.hasteTimer > 0 ? 1.42 : 1.0);
            let mx = (this.moveKeys.right ? 1 : 0) - (this.moveKeys.left ? 1 : 0);
            let my = (this.moveKeys.down ? 1 : 0) - (this.moveKeys.up ? 1 : 0);
            let mvLen = Math.hypot(mx, my);
            if (mvLen === 0 && this.moveVec) {
              const vx = this.moveVec.x || 0;
              const vy = this.moveVec.y || 0;
              const vLen = Math.hypot(vx, vy);
              if (vLen > 0.05) {
                mx = vx;
                my = vy;
                mvLen = Math.max(1, vLen);
              }
            }
            if (mvLen > 0) {
              lp.x = this._clampX(lp.x + (mx / mvLen) * moveSpeed * dt);
              lp.y = this._clampY(lp.y + (my / mvLen) * moveSpeed * dt);
              lp.hasMoveTarget = false;
            } else {
              if (this.pointer.rmbDown) {
                lp.targetX = this._clampX(this.pointer.x);
                lp.targetY = this._clampY(this.pointer.y);
                lp.hasMoveTarget = true;
              }
              if (lp.hasMoveTarget) {
                const dx = lp.targetX - lp.x;
                const dy = lp.targetY - lp.y;
                const dist = Math.hypot(dx, dy);
                if (dist <= 6) {
                  lp.hasMoveTarget = false;
                } else {
                  const step = Math.min(dist, moveSpeed * dt);
                  lp.x = this._clampX(lp.x + (dx / dist) * step);
                  lp.y = this._clampY(lp.y + (dy / dist) * step);
                }
              }
            }
          }
        }
        for (let i = 0; i < this.players.length; i++) {
          const pl = this.players[i];
          if (pl.netTargetX !== undefined) {
            const dx = pl.netTargetX - pl.x;
            const dy = pl.netTargetY - pl.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 12100) {
              pl.x = pl.netTargetX;
              pl.y = pl.netTargetY;
            } else {
              const alpha = Math.min(1, dt * (pl === this.player ? 8 : 20));
              pl.x += dx * alpha;
              pl.y += dy * alpha;
            }
          }
        }
        if (this.state === 'playing' && this.player) {
          this.mp.inputAccum += dt;
          const rx = Math.round(this.pointer.x);
          const ry = Math.round(this.pointer.y);
          const mvx = Math.round(((this.moveVec && this.moveVec.x) || 0) * 20) / 20;
          const mvy = Math.round(((this.moveVec && this.moveVec.y) || 0) * 20) / 20;
          const stateKey = `${this.moveKeys.up ? 1 : 0}${this.moveKeys.down ? 1 : 0}${this.moveKeys.left ? 1 : 0}${this.moveKeys.right ? 1 : 0}|${mvx},${mvy}|${this.pointer.rmbDown ? 1 : 0}|${this.isTyping ? 1 : 0}|${this.player.activeSlot || 0}`;
          const ptrKey = `${rx},${ry}`;
          const stateChanged = stateKey !== this._lastSentInputKey;
          const ptrMoved = ptrKey !== this._lastSentPtrKey && this.mp.inputAccum >= 0.033;
          const keepalive = this.mp.inputAccum >= 0.2;
          if (stateChanged || ptrMoved || keepalive) {
            this.mp.inputAccum = 0;
            this._lastSentInputKey = stateKey;
            this._lastSentPtrKey = ptrKey;
            if (Runecaster.Net && Runecaster.Net.send) {
              Runecaster.Net.send(
                {
                  type: 'input',
                  moveKeys: { ...this.moveKeys },
                  moveVec: { x: mvx, y: mvy },
                  pointer: { x: rx, y: ry, rmbDown: Boolean(this.pointer.rmbDown) },
                  isTyping: Boolean(this.isTyping),
                  activeSlot: this.player.activeSlot || 0,
                },
                { droppable: !stateChanged }
              );
            }
          }
        }
        return;
      }

      const hostMpActive = this.mp.active && this.mp.role === 'host' && (this.state === 'playing' || this.state === 'grimoire' || this.state === 'paused');
      if ((!hostMpActive && this.state !== 'playing') || !this.player) return;
      if (this.hitstop > 0) { this.hitstop -= dt; return; }

      if (this.mp.active && this.mp.role === 'host') {
        const p1 = this._getPlayerById('p1');
        if (p1) {
          if (this.state === 'playing') {
            p1.moveKeys = this.moveKeys;
            p1.moveVec = this.moveVec;
            p1.pointer = this.pointer;
            p1.isTyping = this.isTyping;
          } else {
            p1.moveKeys = { up: false, down: false, left: false, right: false };
            p1.moveVec = { x: 0, y: 0 };
            if (p1.pointer) p1.pointer.rmbDown = false;
            p1.isTyping = false;
          }
        }
        if (this.mp.subMode === 'pvp' && this.mp.roundResetTimer > 0) {
          this.mp.roundResetTimer = Math.max(0, this.mp.roundResetTimer - dt);
          if (this.mp.roundResetTimer <= 0) {
            this._resetPvpRound();
          }
        }
      }

      const simDt = (this.mp.active || !this.isTyping) ? dt : dt * this.player.typingSlowScale;

      this._updatePlayerAndSlots(dt, simDt);
      this._updatePendingEffects(simDt);
      this._updateZones(simDt);
      this._updateWallsAndMines(simDt);
      this._updateTurretsAndMinions(simDt);
      this._updateProjectiles(simDt);
      this._updateEnemies(simDt);
      this._updateManaOrbs(simDt);
      this._updateVisualEffects(dt);

      if (this.mode === 'arena' || (this.mp.active && this.mp.subMode === 'coop')) {
        this._updateWaveDirector(simDt);
      }

      this._enforceEntityCaps();

      if (this.mp.active && this.mp.role === 'host') {
        this.mp.syncAccum += dt;
        if (this.mp.syncAccum >= 0.04) {
          this.mp.syncAccum = 0;
          if (Runecaster.Net && Runecaster.Net.send) {
            Runecaster.Net.send(this.serializeState(), { droppable: true });
          }
        }
      }
    }

    _resetPvpRound() {
      const cy = (this.height - this.playBottomMargin) * 0.5 + 15;
      const p1 = this._getPlayerById('p1');
      const p2 = this._getPlayerById('p2');
      this.projectiles = [];
      this.zones = [];
      this.turrets = [];
      this.walls = [];
      this.mines = [];
      this.minions = [];
      this.slashes = [];
      this.waves = [];
      this.beams = [];
      this.lightnings = [];
      this.pendingMeteors = [];
      this.pendingEchoes = [];
      this.lastCreated = [];
      this.mp.roundBanner = '';

      const resetOne = (pl, x, aim) => {
        if (!pl) return;
        pl.x = x; pl.y = cy;
        pl.targetX = x; pl.targetY = cy; pl.hasMoveTarget = false;
        pl.hp = pl.maxHp; pl.mana = pl.maxMana;
        pl.downed = false; pl.invulnTimer = 0.8; pl.hasteTimer = 0;
        pl.shieldTimer = 0; pl.shieldCharges = 0;
        pl.selfBurn = 0; pl.selfPoison = 0; pl.selfFreeze = 0; pl.selfSlow = 0; pl.selfStun = 0;
        pl.knockVx = 0; pl.knockVy = 0; pl.aimAngle = aim;
        pl.lastCreated = [];
      };
      resetOne(p1, 320, 0);
      resetOne(p2, 960, Math.PI);
      if (p1 && p2) {
        this.enemies = [this._createPvpProxy(p1), this._createPvpProxy(p2)];
      }
      this._addFloatingText(this.width * 0.5, cy - 80, 'НОВЫЙ РАУНД!', '#fde047', 1.3, -24);
    }

    _updatePlayerAndSlots(dt, simDt) {
      const list = (this.mp.active && this.players.length > 0) ? this.players : [this.player];
      for (let idx = 0; idx < list.length; idx++) {
        const p = list[idx];
        if (!p) continue;
        this._updateSinglePlayer(p, dt, simDt);
      }
    }

    _updateSinglePlayer(p, dt, simDt) {
      for (let i = 0; i < p.slots.length; i++) {
        const s = p.slots[i];
        if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
        if (s.status === 'brewing') {
          s.brewProgress += dt;
          if (s.brewProgress >= s.brewTime) {
            s.brewProgress = s.brewTime;
            s.status = 'ready';
            if (p === this.player) Runecaster.Audio.playBrewReady();
            this._addFloatingText(p.x, p.y - 36, `ГОТОВО [${i + 1}]: ${s.spell.displayName}`, s.spell.color, 1.0);
          }
        }
      }

      if (p.downed || p.hp <= 0) return;

      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.hasteTimer > 0) p.hasteTimer = Math.max(0, p.hasteTimer - dt);
      if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - simDt);
      if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
      if (p.selfFreeze > 0) p.selfFreeze = Math.max(0, p.selfFreeze - dt);
      if (p.selfStun > 0) p.selfStun = Math.max(0, p.selfStun - dt);
      if (p.selfSlow > 0) p.selfSlow = Math.max(0, p.selfSlow - dt);

      if (p.selfBurn > 0) {
        p.selfBurn = Math.max(0, p.selfBurn - dt);
        p.hp = Math.max(0, p.hp - 8 * dt);
        if (Math.random() < 0.35) this._spawnBurst(p.x, p.y, '#ff5722', 1, 70);
      }
      if (p.selfPoison > 0) {
        p.selfPoison = Math.max(0, p.selfPoison - dt);
        p.hp = Math.max(0, p.hp - 6 * dt);
        if (Math.random() < 0.35) this._spawnBurst(p.x, p.y, '#4ade80', 1, 60);
      }
      if (p.hp <= 0) {
        this._checkPlayerDeath(p);
        return;
      }

      if (Math.abs(p.knockVx) > 1 || Math.abs(p.knockVy) > 1) {
        p.x = this._clampX(p.x + p.knockVx * dt);
        p.y = this._clampY(p.y + p.knockVy * dt);
        const decay = Math.pow(0.04, dt);
        p.knockVx *= decay;
        p.knockVy *= decay;
      }

      p.mana = Math.min(p.maxMana, p.mana + p.manaRegen * dt);
      const ptr = (this.mp.active && p.pointer) ? p.pointer : this.pointer;
      const mKeys = (this.mp.active && p.moveKeys) ? p.moveKeys : this.moveKeys;
      const mVec = (this.mp.active && p.moveVec) ? p.moveVec : this.moveVec;
      p.aimAngle = Math.atan2(ptr.y - p.y, ptr.x - p.x);

      if (p.selfFreeze > 0 || p.selfStun > 0) {
        p.hasMoveTarget = false;
        return;
      }

      const moveSpeed = (p.selfSlow > 0 ? p.speed * 0.45 : p.speed) * (p.hasteTimer > 0 ? 1.42 : 1.0);
      let mx = (mKeys.right ? 1 : 0) - (mKeys.left ? 1 : 0);
      let my = (mKeys.down ? 1 : 0) - (mKeys.up ? 1 : 0);
      let mvLen = Math.hypot(mx, my);
      if (mvLen === 0 && mVec) {
        const vx = mVec.x || 0;
        const vy = mVec.y || 0;
        const vLen = Math.hypot(vx, vy);
        if (vLen > 0.05) {
          mx = vx;
          my = vy;
          mvLen = Math.max(1, vLen);
        }
      }
      if (mvLen > 0) {
        p.x = this._clampX(p.x + (mx / mvLen) * moveSpeed * dt);
        p.y = this._clampY(p.y + (my / mvLen) * moveSpeed * dt);
        p.hasMoveTarget = false;
      } else {
        if (ptr.rmbDown) {
          p.targetX = this._clampX(ptr.x);
          p.targetY = this._clampY(ptr.y);
          p.hasMoveTarget = true;
        }
        if (p.hasMoveTarget) {
          const dx = p.targetX - p.x;
          const dy = p.targetY - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 6) {
            p.hasMoveTarget = false;
          } else {
            const step = Math.min(dist, moveSpeed * dt);
            p.x = this._clampX(p.x + (dx / dist) * step);
            p.y = this._clampY(p.y + (dy / dist) * step);
          }
        }
      }
    }

    _updatePendingEffects(dt) {
      for (let i = this.pendingEchoes.length - 1; i >= 0; i--) {
        const pe = this.pendingEchoes[i];
        pe.delay -= dt;
        if (pe.delay <= 0) {
          this.pendingEchoes.splice(i, 1);
          const caster = pe.casterId ? this._getPlayerById(pe.casterId) : this.player;
          this._withCaster(caster, () => {
            const ox = caster && pe.playSound ? caster.x : pe.ox;
            const oy = caster && pe.playSound ? caster.y : pe.oy;
            if (pe.playSound) Runecaster.Audio.playCast(pe.spell);
            this._executeStep(pe.spell, ox, oy, pe.tx, pe.ty, pe.mult, Boolean(pe.isEcho || !pe.playSound), pe.hookDepth || 0);
          });
        }
      }

      for (let i = this.pendingMeteors.length - 1; i >= 0; i--) {
        const m = this.pendingMeteors[i];
        m.delay -= dt;
        if (m.delay <= 0) {
          this.pendingMeteors.splice(i, 1);
          if (m.spell && m.ownerId) m.spell._ownerId = m.ownerId;
          this.addShake(9, 0.22);
          this.hitstop = 0.03;
          if (this.craters.length >= 18) this.craters.shift();
          this.craters.push({ x: m.x, y: m.y, radius: m.radius * 0.75, life: 7.0, maxLife: 7.0 });
          this.waves.push({ x: m.x, y: m.y, radius: 14, maxRadius: m.radius, color: m.color, life: 0.36, maxLife: 0.36 });
          this._spawnBurst(m.x, m.y, m.color, 26, 250);
          this._areaSpellHit(m.x, m.y, m.radius, m.damage, m.spell);
          this._fireEntityHooks(m, 'hit', m.x, m.y, m.x, m.y);
          this._fireEntityHooks(m, 'expire', m.x, m.y, m.x, m.y);
          if (m.spell.modifiers.split) {
            this._emitShards(m.x, m.y, 5, Math.round(m.damage * 0.4), m.spell, null, m.ownerId);
          }
          if (m.spell.modifiers.leaveZone) {
            const z = Runecaster.Entities.createZone({
              x: m.x, y: m.y, radius: Math.round(m.radius * 0.85), damage: Math.max(12, Math.round(m.damage * 0.28)),
              element: m.spell.primaryElement, elementsPresent: m.spell.elements, color: m.color,
              duration: 3.2, tickRate: 0.36, pullStrength: m.spell.modifiers.pull ? 180 : 0, spellRef: m.spell,
            });
            z.ownerId = m.ownerId || 'p1';
            this.zones.push(z);
          }
          if (m.spell.modifiers.chain && this.enemies.length > 0) {
            let nearest = null;
            let bestD = m.radius + 80;
            for (let k = 0; k < this.enemies.length; k++) {
              const en = this.enemies[k];
              if (this._shouldIgnoreTarget(en, m.ownerId)) continue;
              const d = Math.hypot(en.x - m.x, en.y - m.y);
              if (d < bestD) { bestD = d; nearest = en; }
            }
            if (nearest) this._chainFromEnemy(nearest, 3, Math.round(m.damage * 0.55), m.spell, m.color);
          }
          Runecaster.Audio.playReaction('overload');
        }
      }
    }

    _updateZones(dt) {
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i];
        const zOwner = z.ownerId || (z.spellRef && z.spellRef._ownerId) || null;
        if (z.spellRef && zOwner) z.spellRef._ownerId = zOwner;
        z.life -= dt;
        z.phase += dt * 3.0;
        z.tickTimer -= dt;
        if (z.followPlayer) {
          const fp = zOwner ? this._getPlayerById(zOwner) : this.player;
          if (fp) { z.x = fp.x; z.y = fp.y; }
        }

        if (z.pullStrength > 0) {
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (en.isDummy || this._shouldIgnoreTarget(en, zOwner)) continue;
            const dx = z.x - en.x;
            const dy = z.y - en.y;
            const d = Math.hypot(dx, dy);
            if (d > 6 && (z.isGlobal || d <= z.radius * 1.18)) {
              const pull = z.pullStrength * (en.isBoss ? 0.35 : 1) * dt;
              if (en.isPlayerProxy) {
                const tp = this._getPlayerById(en.playerId);
                if (tp) { tp.x = this._clampX(tp.x + (dx / d) * pull); tp.y = this._clampY(tp.y + (dy / d) * pull); }
              } else {
                en.x += (dx / d) * pull;
                en.y += (dy / d) * pull;
              }
            }
          }
        }
        if (z.pushStrength > 0) {
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (en.isDummy || this._shouldIgnoreTarget(en, zOwner)) continue;
            const dx = en.x - z.x;
            const dy = en.y - z.y;
            const d = Math.hypot(dx, dy) || 1;
            if (z.isGlobal || d <= z.radius * 1.18) {
              const push = z.pushStrength * (en.isBoss ? 0.35 : 1) * dt;
              if (en.isPlayerProxy) {
                const tp = this._getPlayerById(en.playerId);
                if (tp) { tp.x = this._clampX(tp.x + (dx / d) * push); tp.y = this._clampY(tp.y + (dy / d) * push); }
              } else {
                en.x = this._clampX(en.x + (dx / d) * push);
                en.y = this._clampY(en.y + (dy / d) * push);
              }
            }
          }
        }

        if (z.tickTimer <= 0) {
          z.tickTimer = z.tickRate;
          z._tickCount = (z._tickCount || 0) + 1;
          const hitInTick = [];
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (this._shouldIgnoreTarget(en, zOwner)) continue;
            if (z.isGlobal || Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius * 0.5) {
              hitInTick.push(en);
              this._applySpellHit(en, z.damage, z.spellRef, z.x, z.y);
            }
          }
          const zMods = z.spellRef && z.spellRef.modifiers;
          if (zMods) {
            if (zMods.chain && hitInTick.length > 0) {
              this._chainFromEnemy(hitInTick[0], 3, Math.round(z.damage * 0.8), z.spellRef, z.color);
            }
            if (zMods.split && z._tickCount % 2 === 1) {
              const centerIds = hitInTick.filter((e) => Math.hypot(e.x - z.x, e.y - z.y) <= e.radius + 14).map((e) => e.id);
              this._emitShards(z.x, z.y, 4, Math.round(z.damage * 0.75), z.spellRef, centerIds, zOwner);
            }
          }
        }

        this._tickEntityHooks(z, dt, z.x, z.y);
        if (z.life <= 0) {
          if (z.spellRef && z.spellRef.modifiers && z.spellRef.modifiers.explosive) {
            this.waves.push({ x: z.x, y: z.y, radius: 12, maxRadius: z.radius * 1.1, color: z.color, life: 0.34, maxLife: 0.34 });
            this._spawnBurst(z.x, z.y, z.color, 20, 210);
            this._areaSpellHit(z.x, z.y, z.radius * 1.1, Math.round(z.damage * 1.6), z.spellRef);
          }
          this._fireEntityHooks(z, 'expire', z.x, z.y, z.x, z.y);
          this.zones.splice(i, 1);
        }
      }
    }

    _updateWallsAndMines(dt) {
      for (let i = this.walls.length - 1; i >= 0; i--) {
        const w = this.walls[i];
        const wOwner = w.ownerId || (w.spellRef && w.spellRef._ownerId) || null;
        if (w.spellRef && wOwner) w.spellRef._ownerId = wOwner;
        w.life -= dt;
        w.tickTimer -= dt;
        const dx = w.x2 - w.x1;
        const dy = w.y2 - w.y1;
        const lenSq = dx * dx + dy * dy || 1;

        this.projectiles = this.projectiles.filter((pr) => {
          if (!pr.fromEnemy && !(wOwner && pr.ownerId && pr.ownerId !== wOwner)) return true;
          const t = Math.max(0, Math.min(1, ((pr.x - w.x1) * dx + (pr.y - w.y1) * dy) / lenSq));
          const px = w.x1 + t * dx;
          const py = w.y1 + t * dy;
          return Math.hypot(pr.x - px, pr.y - py) > w.thickness + pr.radius;
        });

        for (let j = 0; j < this.enemies.length; j++) {
          const en = this.enemies[j];
          if (en.isDummy || this._shouldIgnoreTarget(en, wOwner)) continue;
          const t = Math.max(0, Math.min(1, ((en.x - w.x1) * dx + (en.y - w.y1) * dy) / lenSq));
          const px = w.x1 + t * dx;
          const py = w.y1 + t * dy;
          const dist = Math.hypot(en.x - px, en.y - py);
          if (dist < w.thickness + en.radius) {
            const nx = dist > 0.1 ? (en.x - px) / dist : 0;
            const ny = dist > 0.1 ? (en.y - py) / dist : 1;
            if (en.isPlayerProxy) {
              const tp = this._getPlayerById(en.playerId);
              if (tp) {
                tp.x = this._clampX(tp.x + nx * (w.thickness + en.radius - dist));
                tp.y = this._clampY(tp.y + ny * (w.thickness + en.radius - dist));
              }
            } else {
              en.x += nx * (w.thickness + en.radius - dist);
              en.y += ny * (w.thickness + en.radius - dist);
            }
            if (w.tickTimer <= 0) {
              this._applySpellHit(en, w.damage, w.spellRef, px, py);
            }
          }
        }
        if (w.tickTimer <= 0) w.tickTimer = 0.35;
        if (w.life <= 0) this.walls.splice(i, 1);
      }

      for (let i = this.mines.length - 1; i >= 0; i--) {
        const m = this.mines[i];
        const mOwner = m.ownerId || (m.spellRef && m.spellRef._ownerId) || null;
        if (m.spellRef && mOwner) m.spellRef._ownerId = mOwner;
        m.life -= dt;
        if (m.armTimer > 0) {
          m.armTimer -= dt;
          continue;
        }
        let triggered = m.life <= 0;
        let triggerEnemyId = null;
        if (!triggered) {
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (this._shouldIgnoreTarget(en, mOwner)) continue;
            if (Math.hypot(en.x - m.x, en.y - m.y) <= m.triggerRadius + en.radius) {
              triggered = true;
              triggerEnemyId = en.id;
              break;
            }
          }
        }
        if (triggered) {
          this.mines.splice(i, 1);
          if (this.craters.length >= 18) this.craters.shift();
          this.craters.push({ x: m.x, y: m.y, radius: m.blastRadius * 0.65, life: 6.0, maxLife: 6.0 });
          this.waves.push({ x: m.x, y: m.y, radius: 10, maxRadius: m.blastRadius, color: m.color, life: 0.32, maxLife: 0.32 });
          this._spawnBurst(m.x, m.y, m.color, 20, 210);
          this._areaSpellHit(m.x, m.y, m.blastRadius, m.damage, m.spellRef);
          if (m.spellRef && m.spellRef.modifiers && m.spellRef.modifiers.split) {
            this._emitShards(m.x, m.y, 5, Math.round(m.damage * 0.4), m.spellRef, triggerEnemyId, mOwner);
          }
          if (m.spellRef && m.spellRef.modifiers && m.spellRef.modifiers.chain && this.enemies.length > 0) {
            let nearest = null;
            let bestD = m.blastRadius + 60;
            for (let k = 0; k < this.enemies.length; k++) {
              const en = this.enemies[k];
              if (this._shouldIgnoreTarget(en, mOwner)) continue;
              const d = Math.hypot(en.x - m.x, en.y - m.y);
              if (d < bestD) { bestD = d; nearest = en; }
            }
            if (nearest) this._chainFromEnemy(nearest, 3, Math.round(m.damage * 0.55), m.spellRef, m.color);
          }
          this._fireEntityHooks(m, 'hit', m.x, m.y, m.x, m.y);
          this._fireEntityHooks(m, 'expire', m.x, m.y, m.x, m.y);
          Runecaster.Audio.playReaction('overload');
        } else {
          this._tickEntityHooks(m, dt, m.x, m.y);
        }
      }
    }

    _updateTurretsAndMinions(dt) {
      for (let i = this.turrets.length - 1; i >= 0; i--) {
        const t = this.turrets[i];
        const tOwner = t.ownerId || (t.spellRef && t.spellRef._ownerId) || null;
        if (t.spellRef && tOwner) t.spellRef._ownerId = tOwner;
        t.life -= dt;
        t.fireTimer -= dt;
        if (t.fireTimer <= 0) {
          const isGlobalTurret = Boolean(t.modifiers && t.modifiers.global);
          const validTargets = this.enemies.filter((en) => en.hp > 0 && !this._shouldIgnoreTarget(en, tOwner));
          let target = null;
          if (isGlobalTurret && validTargets.length > 0) {
            const slot = t.slotIndex || 0;
            const shot = t._shotIdx || 0;
            target = validTargets[(shot * 6 + slot) % validTargets.length];
            t._shotIdx = shot + 1;
          } else {
            let bestD = 480;
            for (let j = 0; j < validTargets.length; j++) {
              const en = validTargets[j];
              const d = Math.hypot(en.x - t.x, en.y - t.y);
              if (d < bestD) { bestD = d; target = en; }
            }
          }
          if (target) {
            t.fireTimer = t.fireCd;
            const a = Math.atan2(target.y - t.y, target.x - t.x);
            t.angle = a;
            const tp = Runecaster.Entities.createProjectile({
              x: t.x + Math.cos(a) * 14,
              y: t.y + Math.sin(a) * 14,
              vx: Math.cos(a) * 580,
              vy: Math.sin(a) * 580,
              radius: (t.modifiers.giant || t.modifiers.colossal) ? 10 : 7,
              damage: t.damage,
              element: t.element,
              elementsPresent: t.elementsPresent,
              color: t.color,
              homing: Boolean(t.modifiers.homing || isGlobalTurret),
              globalHoming: isGlobalTurret,
              targetId: isGlobalTurret ? target.id : null,
              explosive: Boolean(t.modifiers.explosive),
              splashRadius: t.modifiers.explosive ? 75 : 0,
              split: Boolean(t.modifiers.split),
              chainJumps: t.modifiers.chain ? 3 : 0,
              pierce: t.modifiers.pierce ? 2 : 0,
              ricochet: t.modifiers.ricochet ? 2 : 0,
              spellRef: t.spellRef,
              life: isGlobalTurret ? 2.6 : 1.4,
            });
            tp.ownerId = tOwner || 'p1';
            this.projectiles.push(tp);
          } else {
            t.fireTimer = 0.15;
          }
        }
        this._tickEntityHooks(t, dt, t.x, t.y);
        if (t.life <= 0) {
          this._fireEntityHooks(t, 'expire', t.x, t.y, t.x, t.y);
          this.turrets.splice(i, 1);
        }
      }

      for (let i = this.minions.length - 1; i >= 0; i--) {
        const m = this.minions[i];
        const mOwner = m.ownerId || (m.spellRef && m.spellRef._ownerId) || null;
        if (m.spellRef && mOwner) m.spellRef._ownerId = mOwner;
        m.life -= dt;
        m.attackTimer -= dt;
        if (m.frozenTimer > 0) m.frozenTimer = Math.max(0, m.frozenTimer - dt);

        if (m.frozenTimer <= 0) {
          let target = null;
          let bestD = (m.spellRef && m.spellRef.modifiers && m.spellRef.modifiers.global) ? Infinity : 620;
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (en.hp <= 0 || this._shouldIgnoreTarget(en, mOwner)) continue;
            const d = Math.hypot(en.x - m.x, en.y - m.y);
            if (d < bestD) { bestD = d; target = en; }
          }
          if (target) {
            const dx = target.x - m.x;
            const dy = target.y - m.y;
            const dist = Math.hypot(dx, dy) || 1;
            if (dist > m.radius + target.radius + 4) {
              m.x += (dx / dist) * m.speed * dt;
              m.y += (dy / dist) * m.speed * dt;
            }
            if (dist <= m.radius + target.radius + 14 && m.attackTimer <= 0) {
              m.attackTimer = m.attackCd;
              this._applySpellHit(target, m.damage, m.spellRef, m.x, m.y);
              if (m.spellRef && m.spellRef.modifiers) {
                if (m.spellRef.modifiers.explosive) {
                  this._triggerSplash(m.x, m.y, 75, Math.round(m.damage * 0.65), m.spellRef, target.id);
                }
                if (m.spellRef.modifiers.chain) {
                  this._chainFromEnemy(target, 3, Math.round(m.damage * 0.6), m.spellRef, m.color);
                }
              }
              this._fireEntityHooks(m, 'hit', m.x, m.y, target.x, target.y);
            }
          }
        }
        this._tickEntityHooks(m, dt, m.x, m.y);
        if (m.life <= 0) {
          this._fireEntityHooks(m, 'expire', m.x, m.y, m.x, m.y);
          this._spawnBurst(m.x, m.y, m.color, 10, 110);
          this.minions.splice(i, 1);
        }
      }
    }

    _updateProjectiles(dt) {
      const p = this.player;
      const maxY = this.height - this.playBottomMargin;

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        const pOwner = pr.ownerId || (pr.spellRef && pr.spellRef._ownerId) || null;
        const ownerP = (pOwner ? this._getPlayerById(pOwner) : p) || p;

        if (!pr.fromEnemy && pr.frozenTimer > 0) {
          pr.frozenTimer = Math.max(0, pr.frozenTimer - dt);
          pr.life -= dt;
          this._tickEntityHooks(pr, dt, pr.x, pr.y);
          if (pr.life <= 0) {
            this._fireEntityHooks(pr, 'expire', pr.x, pr.y, pr.x, pr.y);
            this.projectiles.splice(i, 1);
          }
          continue;
        }

        if (pr.orbit && !pr.fromEnemy) {
          if (pr._orbitHitTimers && pr._orbitHitTimers.size > 0) {
            for (const [eid, rem] of pr._orbitHitTimers) {
              if (rem <= dt) {
                pr._orbitHitTimers.delete(eid);
                pr.hitIds.delete(eid);
              } else {
                pr._orbitHitTimers.set(eid, rem - dt);
              }
            }
          }
          pr.orbitAngle += pr.orbitSpeed * dt;
          pr.trail.push({ x: pr.x, y: pr.y });
          if (pr.trail.length > 6) pr.trail.shift();
          pr.x = ownerP.x + Math.cos(pr.orbitAngle) * pr.orbitRadius;
          pr.y = ownerP.y + Math.sin(pr.orbitAngle) * pr.orbitRadius;
          pr.life -= dt;
          this._tickEntityHooks(pr, dt, pr.x, pr.y);
          if (pr.life <= 0) {
            this._fireEntityHooks(pr, 'expire', pr.x, pr.y, pr.x, pr.y);
            this.projectiles.splice(i, 1);
            continue;
          }
        } else {
          if (pr.boomerang && !pr.fromEnemy && !pr.boomerangReturning && pr.life < pr.maxLife * 0.55) {
            pr.boomerangReturning = true;
            pr.hitIds.clear();
          }
          if (pr.boomerangReturning && !pr.fromEnemy) {
            const spd = Math.hypot(pr.vx, pr.vy) || 550;
            const a = Math.atan2(ownerP.y - pr.y, ownerP.x - pr.x);
            pr.vx = Math.cos(a) * spd;
            pr.vy = Math.sin(a) * spd;
            if (Math.hypot(ownerP.x - pr.x, ownerP.y - pr.y) < ownerP.radius + pr.radius + 6) {
              this.projectiles.splice(i, 1);
              continue;
            }
          } else if ((pr.homing || pr.globalHoming) && !pr.fromEnemy && this.enemies.length > 0) {
            let nearest = null;
            if (pr.targetId) {
              for (let j = 0; j < this.enemies.length; j++) {
                const en = this.enemies[j];
                if (en.id === pr.targetId && en.hp > 0 && !pr.hitIds.has(en.id) && !this._shouldIgnoreTarget(en, pOwner)) {
                  nearest = en;
                  break;
                }
              }
              if (!nearest) pr.targetId = null;
            }
            if (!nearest) {
              let bestD = pr.globalHoming ? 2500 : 360;
              for (let j = 0; j < this.enemies.length; j++) {
                const en = this.enemies[j];
                if (en.hp <= 0 || pr.hitIds.has(en.id) || this._shouldIgnoreTarget(en, pOwner)) continue;
                const d = Math.hypot(en.x - pr.x, en.y - pr.y);
                if (d < bestD) { bestD = d; nearest = en; }
              }
            }
            if (nearest) {
              const spd = Math.hypot(pr.vx, pr.vy) || 500;
              const targetA = Math.atan2(nearest.y - pr.y, nearest.x - pr.x);
              const curA = Math.atan2(pr.vy, pr.vx);
              let diff = targetA - curA;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              const turnRate = pr.globalHoming ? 11.5 * dt : 6.5 * dt;
              const newA = curA + Math.max(-turnRate, Math.min(turnRate, diff));
              pr.vx = Math.cos(newA) * spd;
              pr.vy = Math.sin(newA) * spd;
            }
          }

          pr.trail.push({ x: pr.x, y: pr.y });
          if (pr.trail.length > 6) pr.trail.shift();

          pr.x += pr.vx * dt;
          pr.y += pr.vy * dt;
          pr.life -= dt;

          if (!pr.fromEnemy && !pr.isShard && pr.spellRef && pr.spellRef.modifiers && pr.spellRef.modifiers.pull) {
            for (let j = 0; j < this.enemies.length; j++) {
              const en = this.enemies[j];
              if (en.isDummy || this._shouldIgnoreTarget(en, pr.ownerId)) continue;
              const dx = pr.x - en.x;
              const dy = pr.y - en.y;
              const d = Math.hypot(dx, dy);
              if (d > 6 && d <= 155) {
                if (en.isPlayerProxy) {
                  const tp = this._getPlayerById(en.playerId);
                  if (tp) { tp.x = this._clampX(tp.x + (dx / d) * 170 * dt); tp.y = this._clampY(tp.y + (dy / d) * 170 * dt); }
                } else {
                  en.x += (dx / d) * 170 * dt;
                  en.y += (dy / d) * 170 * dt;
                }
              }
            }
          }

          if (!pr.fromEnemy && pr.ricochet > 0) {
            let bounced = false;
            if (pr.x < 20) { pr.x = 20; pr.vx = Math.abs(pr.vx); bounced = true; }
            else if (pr.x > this.width - 20) { pr.x = this.width - 20; pr.vx = -Math.abs(pr.vx); bounced = true; }
            if (pr.y < 60) { pr.y = 60; pr.vy = Math.abs(pr.vy); bounced = true; }
            else if (pr.y > maxY) { pr.y = maxY; pr.vy = -Math.abs(pr.vy); bounced = true; }
            if (bounced) { pr.ricochet--; pr.hitIds.clear(); }
          }

          if (pr.life <= 0 || pr.x < -50 || pr.x > this.width + 50 || pr.y < -50 || pr.y > this.height + 50) {
            if (!pr.fromEnemy) this._fireEntityHooks(pr, 'expire', pr.x, pr.y, pr.x, pr.y);
            this.projectiles.splice(i, 1);
            continue;
          }
          if (!pr.fromEnemy) this._tickEntityHooks(pr, dt, pr.x, pr.y);
        }

        if (pr.fromEnemy) {
          const hitTargets = (this.mp.active && this.players.length > 0) ? this.players : (p ? [p] : []);
          for (let h = 0; h < hitTargets.length; h++) {
            const tp = hitTargets[h];
            if (!tp || tp.downed || tp.hp <= 0) continue;
            const hdx = pr.x - tp.x;
            const hdy = pr.y - tp.y;
            const hRad = pr.radius + tp.radius;
            if (hdx * hdx + hdy * hdy <= hRad * hRad) {
              if (tp.shieldTimer > 0 && tp.shieldCharges > 0 && tp.shieldReflect) {
                pr.fromEnemy = false;
                pr.ownerId = tp.id || 'p1';
                pr.reflected = true;
                pr.vx = -pr.vx * 2.0;
                pr.vy = -pr.vy * 2.0;
                pr.damage *= 2.5;
                pr.color = '#67e8f9';
                pr.life = 1.6;
                tp.shieldCharges--;
                if (tp.shieldCharges <= 0) tp.shieldTimer = 0;
                this._addFloatingText(tp.x, tp.y - 30, 'ОТРАЖЕНО!', '#67e8f9', 0.95);
                Runecaster.Audio.playBrewReady();
              } else {
                this._damagePlayer(pr.damage, {}, tp);
                this.projectiles.splice(i, 1);
              }
              break;
            }
          }
        } else {
          let consumed = false;
          if (pr.spellRef && pOwner) pr.spellRef._ownerId = pOwner;
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (pr.hitIds.has(en.id) || en.hp <= 0 || this._shouldIgnoreTarget(en, pOwner)) continue;
            if (pr.targetId && en.id !== pr.targetId) continue;
            const edx = pr.x - en.x;
            const edy = pr.y - en.y;
            const eRad = pr.radius + en.radius;
            if (edx * edx + edy * edy <= eRad * eRad) {
              if (en.isPlayerProxy) {
                const targetP = this._getPlayerById(en.playerId);
                if (targetP && targetP.hp > 0 && targetP.invulnTimer <= 0 && targetP.shieldTimer > 0 && targetP.shieldCharges > 0 && targetP.shieldReflect) {
                  targetP.shieldCharges--;
                  targetP.invulnTimer = 0.25;
                  if (targetP.shieldCharges <= 0) targetP.shieldTimer = 0;
                  pr.ownerId = targetP.id;
                  if (pr.spellRef) pr.spellRef = { ...pr.spellRef, _ownerId: targetP.id };
                  pr.hitIds.clear();
                  pr.targetId = null;
                  pr.reflected = true;
                  pr.vx = -pr.vx * 1.5;
                  pr.vy = -pr.vy * 1.5;
                  pr.damage = Math.round(pr.damage * 1.5);
                  pr.color = '#67e8f9';
                  pr.life = Math.max(pr.life || 0, 1.8);
                  this._addFloatingText(targetP.x, targetP.y - 32, 'ОТРАЖЕНО!', '#67e8f9', 0.95);
                  this._spawnBurst(targetP.x, targetP.y, '#67e8f9', 12, 140);
                  Runecaster.Audio.playBrewReady();
                  break;
                }
              }
              if (pr.targetId === en.id) pr.targetId = null;
              pr.hitIds.add(en.id);
              this._applySpellHit(en, pr.damage, pr.spellRef, pr.x, pr.y);
              this._fireEntityHooks(pr, 'hit', pr.x, pr.y, en.x, en.y);

              if (pr.explosive && pr.splashRadius > 0) {
                const srSq = pr.splashRadius * pr.splashRadius;
                this.waves.push({ x: pr.x, y: pr.y, radius: 8, maxRadius: pr.splashRadius, color: pr.color, life: 0.24, maxLife: 0.24 });
                for (let k = 0; k < this.enemies.length; k++) {
                  const other = this.enemies[k];
                  if (other.id === en.id || this._shouldIgnoreTarget(other, pOwner)) continue;
                  const sdx = other.x - pr.x;
                  const sdy = other.y - pr.y;
                  if (sdx * sdx + sdy * sdy <= srSq) {
                    this._applySpellHit(other, Math.round(pr.damage * 0.65), pr.spellRef, pr.x, pr.y);
                  }
                }
              }

              if (pr.chainJumps > 0) {
                this._chainFromEnemy(en, pr.chainJumps, Math.round(pr.damage * 0.7), pr.spellRef, pr.color);
              }

              if (pr.split && !pr.isShard) {
                for (let s = 0; s < 3; s++) {
                  const a = Math.atan2(pr.vy, pr.vx) + (s - 1) * 0.55;
                  const sh = Runecaster.Entities.createProjectile({
                    x: en.x, y: en.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
                    radius: 5, damage: Math.round(pr.damage * 0.45), element: pr.element,
                    elementsPresent: pr.elementsPresent, color: pr.color, life: 0.65,
                    isShard: true, spellRef: pr.spellRef, hitIds: new Set([en.id]),
                  });
                  sh.ownerId = pOwner || 'p1';
                  this.projectiles.push(sh);
                }
              }

              if (!pr.isShard && pr.spellRef && pr.spellRef.modifiers && pr.spellRef.modifiers.leaveZone && !pr._leftZone) {
                pr._leftZone = true;
                const lz = Runecaster.Entities.createZone({
                  x: en.x, y: en.y, radius: 95,
                  damage: Math.max(12, Math.round(pr.damage * 0.35)),
                  element: pr.element, elementsPresent: pr.elementsPresent, color: pr.color,
                  duration: 2.8, tickRate: 0.36, pullStrength: pr.spellRef.modifiers.pull ? 180 : 0, spellRef: pr.spellRef,
                });
                lz.ownerId = pOwner || 'p1';
                this.zones.push(lz);
              }

              if (pr.orbit) {
                if (!pr._orbitHitTimers) pr._orbitHitTimers = new Map();
                pr._orbitHitTimers.set(en.id, 0.32);
              } else if (pr.pierce > 0) {
                pr.pierce--;
              } else if (pr.ricochet > 0) {
                pr.ricochet--;
                let alt = null;
                let bestD = 320;
                for (let k = 0; k < this.enemies.length; k++) {
                  const cand = this.enemies[k];
                  if (cand.id === en.id || this._shouldIgnoreTarget(cand, pOwner)) continue;
                  const d = Math.hypot(cand.x - pr.x, cand.y - pr.y);
                  if (d < bestD) { bestD = d; alt = cand; }
                }
                const spd = Math.hypot(pr.vx, pr.vy) || 550;
                if (alt) {
                  const a = Math.atan2(alt.y - pr.y, alt.x - pr.x);
                  pr.vx = Math.cos(a) * spd;
                  pr.vy = Math.sin(a) * spd;
                } else {
                  pr.vx = -pr.vx;
                  pr.vy = -pr.vy;
                }
              } else {
                this.projectiles.splice(i, 1);
                consumed = true;
                break;
              }
            }
          }
          if (consumed) continue;
        }
      }
    }

    _chainFromEnemy(startEnemy, jumps, dmg, spellRef, color) {
      const ownerId = (spellRef && spellRef._ownerId) || this._activeCasterId || null;
      const visited = new Set([startEnemy.id]);
      const points = [{ x: startEnemy.x, y: startEnemy.y }];
      let cur = startEnemy;
      for (let j = 0; j < jumps; j++) {
        let next = null;
        let bestD = (spellRef && spellRef.modifiers && spellRef.modifiers.global) ? 2500 : 250;
        for (let k = 0; k < this.enemies.length; k++) {
          const cand = this.enemies[k];
          if (visited.has(cand.id) || cand.hp <= 0 || this._shouldIgnoreTarget(cand, ownerId)) continue;
          const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
          if (d < bestD) { bestD = d; next = cand; }
        }
        if (!next) break;
        visited.add(next.id);
        points.push({ x: next.x, y: next.y });
        this._applySpellHit(next, dmg, spellRef, cur.x, cur.y);
        cur = next;
      }
      if (points.length > 1) {
        this.lightnings.push({ points, color: color || '#facc15', life: 0.25, maxLife: 0.25 });
      }
    }

    _updateEnemies(dt) {
      const velDecay = Math.pow(0.05, dt);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const en = this.enemies[i];
        if (en.isPlayerProxy) {
          if (en._fusionCd > 0) en._fusionCd = Math.max(0, en._fusionCd - dt);
          for (const k in en.statuses) {
            if (en.statuses[k] > 0) en.statuses[k] = Math.max(0, en.statuses[k] - dt);
          }
          const tp = this._getPlayerById(en.playerId);
          if (tp) {
            en.x = tp.x;
            en.y = tp.y;
            en.hp = tp.hp;
            en.maxHp = tp.maxHp;
          }
          continue;
        }
        if (en.hp <= 0) { this._handleEnemyDeath(en, i); continue; }

        if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
        if (en._fusionCd > 0) en._fusionCd = Math.max(0, en._fusionCd - dt);

        if (en.statuses.burn > 0) { en.statuses.burn -= dt; en.hp -= en.statuses.burnDmg * dt; }
        if (en.statuses.poison > 0) { en.statuses.poison -= dt; en.hp -= en.statuses.poisonDmg * dt; }

        const s = en.statuses;
        if (s.chill > 0) s.chill = Math.max(0, s.chill - dt);
        if (s.freeze > 0) s.freeze = Math.max(0, s.freeze - dt);
        if (s.shock > 0) s.shock = Math.max(0, s.shock - dt);
        if (s.voidMark > 0) s.voidMark = Math.max(0, s.voidMark - dt);
        if (s.wet > 0) s.wet = Math.max(0, s.wet - dt);
        if (s.wind > 0) s.wind = Math.max(0, s.wind - dt);
        if (s.earth > 0) s.earth = Math.max(0, s.earth - dt);
        if (s.stun > 0) s.stun = Math.max(0, s.stun - dt);
        if (s.root > 0) s.root = Math.max(0, s.root - dt);
        if (s.fear > 0) s.fear = Math.max(0, s.fear - dt);
        if (s.curse > 0) s.curse = Math.max(0, s.curse - dt);

        if (en.hp <= 0) { this._handleEnemyDeath(en, i); continue; }
        if (en.isDummy) continue;

        const targetP = this._getNearestAlivePlayer(en.x, en.y);
        if (!targetP) continue;

        const immobilized = en.statuses.freeze > 0 || en.statuses.stun > 0 || en.statuses.root > 0;
        const speedMod = immobilized ? 0 : en.statuses.chill > 0 ? 0.55 : 1.0;

        en.vx *= velDecay;
        en.vy *= velDecay;

        const dx = targetP.x - en.x;
        const dy = targetP.y - en.y;
        const dist = Math.hypot(dx, dy) || 1;
        const dirSign = en.statuses.fear > 0 ? -1 : 1;
        const nx = (dx / dist) * dirSign;
        const ny = (dy / dist) * dirSign;

        if (!immobilized) {
          if (en.statuses.fear > 0) {
            en.x += nx * en.speed * 1.15 * dt;
            en.y += ny * en.speed * 1.15 * dt;
          } else if (en.isBoss) {
            this._updateBoss(en, dt, nx, ny, dist, speedMod, targetP);
          } else if (en.type === 'archer') {
            if (dist > en.range) {
              en.x += nx * en.speed * speedMod * dt;
              en.y += ny * en.speed * speedMod * dt;
            } else if (dist < en.range * 0.55) {
              en.x -= nx * en.speed * 0.6 * speedMod * dt;
              en.y -= ny * en.speed * 0.6 * speedMod * dt;
            }
            en.shootTimer -= dt * speedMod;
            if (en.shootTimer <= 0) {
              en.shootTimer = en.shootCd;
              this.projectiles.push(
                Runecaster.Entities.createProjectile({
                  fromEnemy: true, x: en.x, y: en.y, vx: nx * 265, vy: ny * 265,
                  radius: 6, damage: en.damage, color: '#f43f5e', life: 2.8,
                })
              );
            }
          } else if (en.type === 'charger') {
            if (en.chargeState === 'approach') {
              en.x += nx * en.speed * speedMod * dt;
              en.y += ny * en.speed * speedMod * dt;
              en.chargeTimer -= dt * speedMod;
              if (en.chargeTimer <= 0 && dist < 320) {
                en.chargeState = 'windup';
                en.chargeTimer = 0.55;
                en.chargeVx = nx * 460;
                en.chargeVy = ny * 460;
              }
            } else if (en.chargeState === 'windup') {
              en.chargeTimer -= dt;
              if (en.chargeTimer <= 0) { en.chargeState = 'dash'; en.chargeTimer = 0.42; }
            } else {
              en.x += en.chargeVx * speedMod * dt;
              en.y += en.chargeVy * speedMod * dt;
              en.chargeTimer -= dt;
              if (en.chargeTimer <= 0) { en.chargeState = 'approach'; en.chargeTimer = 2.2; }
            }
          } else {
            en.x += nx * en.speed * speedMod * dt;
            en.y += ny * en.speed * speedMod * dt;
          }
        }

        en.x = this._clampX(en.x + en.vx * dt);
        en.y = this._clampY(en.y + en.vy * dt);

        const alivePlayers = (this.mp.active && this.players.length > 0) ? this.players : [this.player];
        for (let k = 0; k < alivePlayers.length; k++) {
          const pl = alivePlayers[k];
          if (!pl || pl.downed || pl.hp <= 0) continue;
          if (Math.hypot(pl.x - en.x, pl.y - en.y) <= pl.radius + en.radius) {
            this._damagePlayer(en.damage, {}, pl);
            const pdx = pl.x - en.x;
            const pdy = pl.y - en.y;
            const pd = Math.hypot(pdx, pdy) || 1;
            en.vx -= (pdx / pd) * 160;
            en.vy -= (pdy / pd) * 160;
          }
        }
      }
    }

    _updateBoss(boss, dt, nx, ny, dist, speedMod, targetP) {
      const p = targetP || this.player;
      if (dist > 165) {
        boss.x += nx * boss.speed * speedMod * dt;
        boss.y += ny * boss.speed * speedMod * dt;
      }

      boss.attackTimer -= dt * speedMod;
      if (boss.attackTimer <= 0) {
        boss.attackTimer = 2.1;
        const baseAng = Math.atan2(p.y - boss.y, p.x - boss.x);
        for (let k = -1; k <= 1; k++) {
          const a = baseAng + k * 0.25;
          this.projectiles.push(
            Runecaster.Entities.createProjectile({
              fromEnemy: true, x: boss.x, y: boss.y, vx: Math.cos(a) * 270, vy: Math.sin(a) * 270,
              radius: 7, damage: boss.damage, color: boss.color, life: 2.8,
            })
          );
        }
      }

      boss.novaCooldown -= dt * speedMod;
      if (boss.novaCooldown <= 0) {
        boss.novaCooldown = 8.0;
        const count = 12;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2;
          this.projectiles.push(
            Runecaster.Entities.createProjectile({
              fromEnemy: true, x: boss.x, y: boss.y, vx: Math.cos(ang) * 255, vy: Math.sin(ang) * 255,
              radius: 7, damage: Math.round(boss.damage * 0.8), color: boss.color, life: 3.0,
            })
          );
        }
        this.waves.push({ x: boss.x, y: boss.y, radius: 18, maxRadius: 220, color: boss.color, life: 0.4, maxLife: 0.4 });
      }
    }

    _handleEnemyDeath(en, idx) {
      if (en.isPlayerProxy) return;
      this.enemies.splice(idx, 1);
      this._spawnBurst(en.x, en.y, en.color, en.isBoss ? 36 : 14, en.isBoss ? 260 : 140);
      this.manaOrbs.push(Runecaster.Entities.createManaOrb(en.x, en.y, en.isBoss ? 35 : 9));

      if (en.type === 'splitter' && !en.splitChild && en.statuses.freeze <= 0) {
        for (let c = 0; c < 2; c++) {
          const offset = c === 0 ? -24 : 24;
          this.enemies.push(
            Runecaster.Entities.createEnemy('swarmer', this._clampX(en.x + offset), this._clampY(en.y + 10), this.wave, {
              hpMult: 0.75, radius: 13, splitChild: true,
            })
          );
        }
      }

      if (this.mode === 'sandbox' && !en.isBoss && this.enemies.length === 0) {
        this.spawnSandboxSetup();
      }
    }

    _checkPlayerDeath(targetPlayer) {
      const p = targetPlayer || this.player;
      if (!p || p.hp > 0) return;
      if (this.mode === 'sandbox') {
        p.hp = p.maxHp;
        this._addFloatingText(p.x, p.y - 46, 'БЕССМЕРТИЕ ПОЛИГОНА', '#4ade80', 1.1);
        return;
      }
      if (this.mp.active && this.mp.subMode === 'pvp') {
        this._checkPvpRoundEnd();
        return;
      }
      if (this.mp.active && this.mp.subMode === 'coop') {
        if (!p.downed) {
          p.downed = true;
          this._addFloatingText(p.x, p.y - 44, `${p.name} ПАЛ!`, '#f43f5e', 1.2);
        }
        const allDown = this.players.length > 0 && this.players.every((pl) => pl.downed || pl.hp <= 0);
        if (!allDown) return;
      }
      this.setTyping(false);
      if (this.onRequestBlurInput) this.onRequestBlurInput();
      this.state = 'gameover';
      if (this.onStateChange) this.onStateChange(this.state);
    }

    _damagePlayer(amount, opts = {}, targetPlayer = null) {
      const p = targetPlayer || this.player;
      if (!p) return;

      if (opts.isFriendlyFire) {
        p.hp = Math.max(0, p.hp - amount);
        p.hurtFlash = 0.28;
        this.addShake(10, 0.25);
        this._addFloatingText(p.x, p.y - 34, `${opts.label || 'ФРЕНДЛИ ФАЕР!'} -${amount}`, '#f43f5e', 1.15);
        this._spawnBurst(p.x, p.y, '#f43f5e', 16, 180);
        Runecaster.Audio.playHurt();
        this._checkPlayerDeath(p);
        return;
      }

      if (p.invulnTimer > 0) return;

      if (p.shieldTimer > 0 && p.shieldCharges > 0) {
        p.shieldCharges--;
        p.invulnTimer = 0.45;
        if (p.shieldCharges <= 0) p.shieldTimer = 0;
        this._addFloatingText(p.x, p.y - 32, 'БЛОК ЩИТОМ', p.shieldColor, 0.95);
        this._spawnBurst(p.x, p.y, p.shieldColor, 12, 140);
        Runecaster.Audio.playShieldBreak();
        return;
      }

      p.hp = Math.max(0, p.hp - amount);
      p.invulnTimer = 0.65;
      p.hurtFlash = 0.2;
      this.addShake(8, 0.2);
      this._addFloatingText(p.x, p.y - 34, `-${amount}`, '#f43f5e', 1.15);
      Runecaster.Audio.playHurt();
      this._checkPlayerDeath(p);
    }

    _applyPlayerSelfDebuffs(spell, isMajorBackfire) {
      const p = this.player;
      if (!p || !spell) return;
      const mods = spell.modifiers || {};
      const els = spell.elements || [];

      if (mods.burn || els.includes('fire')) {
        p.selfBurn = Math.max(p.selfBurn, 3.0);
        this._addFloatingText(p.x, p.y - 52, 'ГОРИШЬ!', '#ff5722', 0.95, -40);
      }
      if (mods.freeze || els.includes('ice')) {
        p.selfFreeze = Math.max(p.selfFreeze, 1.5);
        this._addFloatingText(p.x, p.y - 52, 'ЗАМОРОЖЕН!', '#38bdf8', 0.95, -40);
      }
      if (mods.poison_mod || els.includes('poison')) {
        p.selfPoison = Math.max(p.selfPoison, 3.5);
        this._addFloatingText(p.x, p.y - 52, 'ОТРАВЛЕН!', '#4ade80', 0.95, -40);
      }
      if (mods.stun || els.includes('lightning') || els.includes('earth') || els.includes('sound')) {
        p.selfStun = Math.max(p.selfStun, 0.95);
        this._addFloatingText(p.x, p.y - 52, 'ОГЛУШЁН!', '#facc15', 0.95, -40);
      }
      if (mods.slow || els.includes('time') || els.includes('nature') || isMajorBackfire) {
        p.selfSlow = Math.max(p.selfSlow, 1.6);
      }
      if (mods.push || mods.banish || mods.explosive || els.includes('wind')) {
        p.knockVx -= Math.cos(p.aimAngle) * 420;
        p.knockVy -= Math.sin(p.aimAngle) * 420;
      }
    }

    _triggerFriendlyFire(spell, reason, severity) {
      const p = this.player;
      if (!p) return;

      if (severity === 'gibberish') {
        if (this.mode !== 'sandbox') p.mana = Math.max(0, p.mana - 12);
        p.selfSlow = Math.max(p.selfSlow, 1.2);
        this.waves.push({ x: p.x, y: p.y, radius: 10, maxRadius: 150, color: '#f43f5e', life: 0.35, maxLife: 0.35 });
        Runecaster.Audio.playReaction('overload');
        this._damagePlayer(18, { isFriendlyFire: true, label: 'СРЫВ ЗАКЛИНАНИЯ!' });
        if (reason) this._addFloatingText(p.x, p.y - 58, reason, '#fda4af', 0.92, -36);
      } else if (severity === 'major') {
        const col = (spell && spell.color) || '#f43f5e';
        const dmg = Math.min(34, Math.max(16, Math.round(((spell && spell.damage) || 36) * 0.42)));
        this.waves.push({ x: p.x, y: p.y, radius: 12, maxRadius: 175, color: col, life: 0.38, maxLife: 0.38 });
        this.waves.push({ x: p.x, y: p.y, radius: 8, maxRadius: 110, color: '#f43f5e', life: 0.28, maxLife: 0.28 });
        Runecaster.Audio.playReaction('overload');
        this._damagePlayer(dmg, { isFriendlyFire: true, label: 'ФРЕНДЛИ ФАЕР!' });
        this._applyPlayerSelfDebuffs(spell, true);
        if (reason) this._addFloatingText(p.x, p.y - 58, reason, '#fda4af', 0.92, -36);
      } else if (severity === 'minor') {
        this.waves.push({ x: p.x, y: p.y, radius: 8, maxRadius: 72, color: '#fbbf24', life: 0.24, maxLife: 0.24 });
        this._damagePlayer(8, { isFriendlyFire: true, label: 'ОПЕЧАТКА!' });
        if (reason) this._addFloatingText(p.x, p.y - 58, reason, '#fde047', 0.88, -36);
      }
    }

    _executeSelfHarmSpell(spell, mult) {
      const p = this.player;
      if (!p) return;
      const col = spell.color || '#f43f5e';
      const els = spell.elements || [];

      if (spell.form === 'meteor') {
        if (this.craters.length >= 18) this.craters.shift();
        this.craters.push({ x: p.x, y: p.y, radius: 95, life: 5.5, maxLife: 5.5 });
      }
      if (els.includes('lightning') || spell.form === 'chain_cast') {
        this.lightnings.push({ points: [{ x: p.x, y: Math.max(40, p.y - 260) }, { x: p.x, y: p.y }], color: col, life: 0.3, maxLife: 0.3 });
      }
      if (spell.form === 'slash') {
        this.slashes.push({ x: p.x, y: p.y, angle: p.aimAngle, arcHalf: 1.5, radius: 95, color: col, life: 0.26, maxLife: 0.26 });
      }

      this.waves.push({ x: p.x, y: p.y, radius: 12, maxRadius: 150, color: col, life: 0.34, maxLife: 0.34 });
      this._spawnBurst(p.x, p.y, col, 22, 210);

      const dmg = spell.modifiers && spell.modifiers.execute
        ? 55
        : Math.min(45, Math.max(16, Math.round(spell.damage * 0.5 * (mult || 1))));
      this._damagePlayer(dmg, {
        isFriendlyFire: true,
        label: spell.modifiers && spell.modifiers.execute ? 'КАЗНЬ СЕБЯ!' : 'ПО СЕБЕ!',
      });
      this._applyPlayerSelfDebuffs(spell, false);
      Runecaster.Audio.playReaction('overload');
    }

    _swapRemove(arr, idx) {
      const last = arr.length - 1;
      if (idx !== last) arr[idx] = arr[last];
      arr.pop();
    }

    _updateManaOrbs(dt) {
      const orbDecay = Math.pow(0.08, dt);
      for (let i = this.manaOrbs.length - 1; i >= 0; i--) {
        const orb = this.manaOrbs[i];
        orb.life -= dt;
        orb.vx *= orbDecay;
        orb.vy *= orbDecay;

        const p = this._getNearestAlivePlayer(orb.x, orb.y);
        if (!p) {
          orb.x += orb.vx * dt;
          orb.y += orb.vy * dt;
          if (orb.life <= 0) this._swapRemove(this.manaOrbs, i);
          continue;
        }
        const dx = p.x - orb.x;
        const dy = p.y - orb.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 200) {
          const pull = (260 + (200 - d) * 2.2) * dt;
          orb.x += (dx / d) * pull;
          orb.y += (dy / d) * pull;
        } else {
          orb.x += orb.vx * dt;
          orb.y += orb.vy * dt;
        }

        if (d <= p.radius + orb.radius + 6) {
          p.mana = Math.min(p.maxMana, p.mana + orb.amount);
          p.hp = Math.min(p.maxHp, p.hp + 1.5);
          this._swapRemove(this.manaOrbs, i);
          Runecaster.Audio.playPickup();
        } else if (orb.life <= 0) {
          this._swapRemove(this.manaOrbs, i);
        }
      }
    }

    _updateVisualEffects(dt) {
      for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i];
        w.life -= dt;
        const progress = 1 - Math.max(0, w.life / w.maxLife);
        w.radius = w.maxRadius * progress;
        if (w.life <= 0) this._swapRemove(this.waves, i);
      }
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this._swapRemove(this.slashes, i);
      }
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this._swapRemove(this.beams, i);
      }
      for (let i = this.lightnings.length - 1; i >= 0; i--) {
        this.lightnings[i].life -= dt;
        if (this.lightnings[i].life <= 0) this._swapRemove(this.lightnings, i);
      }
      for (let i = this.craters.length - 1; i >= 0; i--) {
        this.craters[i].life -= dt;
        if (this.craters[i].life <= 0) this.craters.splice(i, 1);
      }
      const ptDecay = Math.pow(0.2, dt);
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= ptDecay;
        pt.vy *= ptDecay;
        if (pt.life <= 0) this._swapRemove(this.particles, i);
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y += ft.vy * dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    _updateWaveDirector(dt) {
      if (this.waveDirector.waveBannerTimer > 0) {
        this.waveDirector.waveBannerTimer = Math.max(0, this.waveDirector.waveBannerTimer - dt);
      }

      if (this.waveDirector.toSpawn.length > 0) {
        this.waveDirector.spawnTimer -= dt;
        if (this.waveDirector.spawnTimer <= 0) {
          const nextType = this.waveDirector.toSpawn.shift();
          this._spawnFromEdge(nextType);
          this.waveDirector.spawnTimer = Math.max(0.35, 1.15 - this.wave * 0.06);
        }
      } else if (this.enemies.length === 0) {
        const list = (this.mp.active && this.players.length > 0) ? this.players : [this.player];
        for (let i = 0; i < list.length; i++) {
          const pl = list[i];
          if (!pl) continue;
          pl.hp = Math.min(pl.maxHp, pl.hp + 25);
          pl.mana = pl.maxMana;
        }
        this._startWave(this.wave + 1);
      }
    }

    addShake(mag, duration) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, duration);
      if (this.mp && this.mp.active && this.mp.role === 'host' && this.mp.pendingEvents.length < 60) {
        this.mp.pendingEvents.push({ k: 'sh', mag, dur: duration });
      }
    }

    _spawnBurst(x, y, color, count, speed) {
      if (this.mp && this.mp.active && this.mp.role === 'host' && this.mp.pendingEvents.length < 60) {
        this.mp.pendingEvents.push({ k: 'b', x: Math.round(x), y: Math.round(y), color, count: Math.min(14, count), speed: Math.round(speed) });
      }
      const isMobile = typeof document !== 'undefined' && document.body && document.body.classList.contains('touch-mode');
      const maxParticles = isMobile ? 120 : 220;
      const actualCount = isMobile ? Math.max(3, Math.ceil(count * 0.65)) : count;
      for (let i = 0; i < actualCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.75);
        const pt = Runecaster.Entities.createParticle(
          x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, color,
          2 + Math.random() * 3, 0.28 + Math.random() * 0.3
        );
        if (this.particles.length < maxParticles) {
          this.particles.push(pt);
        } else {
          this.particles[this._particleCursor % maxParticles] = pt;
          this._particleCursor = (this._particleCursor + 1) % maxParticles;
        }
      }
    }

    _addFloatingText(x, y, text, color, scale = 1, vy = -48) {
      if (this.mp && this.mp.active && this.mp.role === 'host' && this.mp.pendingEvents.length < 60) {
        this.mp.pendingEvents.push({ k: 'ft', x: Math.round(x), y: Math.round(y), text, color, scale, vy });
      }
      const isMobile = typeof document !== 'undefined' && document.body && document.body.classList.contains('touch-mode');
      const maxTexts = isMobile ? 20 : 36;
      if (this.floatingTexts.length >= maxTexts) this.floatingTexts.shift();
      this.floatingTexts.push(Runecaster.Entities.createFloatingText(x, y, text, color, scale, vy));
    }

    handleNetMessage(msg) {
      if (!msg || !this.mp.active) return;
      if (this.mp.role === 'host') {
        const p2 = this._getPlayerById('p2');
        if (!p2) return;
        if (msg.type === 'input') {
          if (msg.moveKeys) {
            p2.moveKeys = {
              up: Boolean(msg.moveKeys.up),
              down: Boolean(msg.moveKeys.down),
              left: Boolean(msg.moveKeys.left),
              right: Boolean(msg.moveKeys.right),
            };
          }
          if (msg.moveVec) {
            const vx = Number(msg.moveVec.x) || 0;
            const vy = Number(msg.moveVec.y) || 0;
            p2.moveVec = {
              x: Math.max(-1, Math.min(1, vx)),
              y: Math.max(-1, Math.min(1, vy)),
            };
          } else {
            p2.moveVec = { x: 0, y: 0 };
          }
          if (msg.pointer) {
            p2.pointer = {
              x: Number(msg.pointer.x) || p2.x,
              y: Number(msg.pointer.y) || p2.y,
              rmbDown: Boolean(msg.pointer.rmbDown),
            };
          }
          p2.isTyping = Boolean(msg.isTyping);
          if (typeof msg.activeSlot === 'number' && msg.activeSlot >= 0 && msg.activeSlot < 4) {
            p2.activeSlot = msg.activeSlot;
          }
        } else if (msg.type === 'submit_spell') {
          if (msg.userFunctions && typeof msg.userFunctions === 'object') {
            if (!p2.userFunctions) p2.userFunctions = {};
            for (const [fnK, fnV] of Object.entries(msg.userFunctions)) {
              const cleanK = String(fnK || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
              const cleanV = typeof fnV === 'string' ? fnV.trim() : '';
              if (cleanK && cleanV) p2.userFunctions[cleanK] = cleanV;
            }
          }
          this._withCaster(p2, () => this.submitSpellDescription(msg.text, msg.slotIdx));
          this.mp.syncAccum = 0.04;
        } else if (msg.type === 'cast_slot') {
          if (msg.pointer && p2.pointer) {
            p2.pointer.x = Number(msg.pointer.x) || p2.pointer.x;
            p2.pointer.y = Number(msg.pointer.y) || p2.pointer.y;
          }
          this._withCaster(p2, () => this.castSlot(msg.slotIdx));
        } else if (msg.type === 'request_restart') {
          this.restartMultiplayerMatch();
        }
      } else if (this.mp.role === 'guest') {
        if (msg.type === 'welcome') {
          if (this.mp.subMode !== msg.subMode) {
            this.startMultiplayer('guest', msg.subMode, this.mp.roomCode);
          }
        } else if (msg.type === 'state') {
          this._applyNetSnapshot(msg);
        } else if (msg.type === 'restart') {
          this.startMultiplayer('guest', msg.subMode || this.mp.subMode, this.mp.roomCode);
        }
      }
    }

    _serializePlayer(pl) {
      if (!pl) return null;
      return {
        id: pl.id,
        name: pl.name,
        accentColor: pl.accentColor,
        x: Math.round(pl.x),
        y: Math.round(pl.y),
        aimAngle: +pl.aimAngle.toFixed(3),
        hp: Math.round(pl.hp),
        maxHp: pl.maxHp,
        mana: Math.round(pl.mana),
        maxMana: pl.maxMana,
        downed: Boolean(pl.downed),
        invulnTimer: +(pl.invulnTimer || 0).toFixed(2),
        shieldTimer: +(pl.shieldTimer || 0).toFixed(2),
        shieldCharges: pl.shieldCharges || 0,
        shieldColor: pl.shieldColor || '#67e8f9',
        selfBurn: +(pl.selfBurn || 0).toFixed(2),
        selfPoison: +(pl.selfPoison || 0).toFixed(2),
        selfFreeze: +(pl.selfFreeze || 0).toFixed(2),
        selfSlow: +(pl.selfSlow || 0).toFixed(2),
        selfStun: +(pl.selfStun || 0).toFixed(2),
        hasteTimer: +(pl.hasteTimer || 0).toFixed(2),
        hurtFlash: +(pl.hurtFlash || 0).toFixed(2),
        activeSlot: pl.activeSlot || 0,
        userFunctions: { ...(pl.userFunctions || {}) },
        slots: pl.slots.map((s) => ({
          index: s.index,
          status: s.status,
          brewProgress: +(s.brewProgress || 0).toFixed(2),
          brewTime: +(s.brewTime || 1).toFixed(2),
          charges: s.charges || 0,
          maxCharges: s.maxCharges || 0,
          cooldown: +(s.cooldown || 0).toFixed(2),
          displayName: s.spell ? s.spell.displayName : '',
          color: s.spell ? s.spell.color : '#64748b',
          manaCost: s.spell ? s.spell.manaCost : 0,
          selfHarm: s.spell ? Boolean(s.spell.selfHarm) : false,
          isMajor: s.spell ? Boolean(s.spell.backfire && s.spell.backfire.severity === 'major') : false,
        })),
      };
    }

    serializeState() {
      const r = (v) => Math.round(v);
      const f2 = (v) => +((v || 0).toFixed(2));
      const events = this.mp.pendingEvents.splice(0, 60);
      return {
        type: 'state',
        t: f2(this.time),
        wave: this.wave,
        bannerTimer: f2(this.waveDirector.waveBannerTimer),
        state: this.state,
        subMode: this.mp.subMode,
        scores: { ...this.mp.scores },
        roundBanner: this.mp.roundBanner || '',
        scrollsCrafted: this.scrollsCrafted,
        spellsCast: this.spellsCast,
        p1: this._serializePlayer(this._getPlayerById('p1')),
        p2: this._serializePlayer(this._getPlayerById('p2')),
        enemies: this.enemies.filter((e) => !e.isPlayerProxy).map((e) => {
          const st = {};
          for (const k in e.statuses) {
            if (e.statuses[k] > 0) st[k] = f2(e.statuses[k]);
          }
          return {
            id: e.id, type: e.type, name: e.name, isBoss: e.isBoss, isDummy: e.isDummy,
            bossVariantIdx: e.bossVariantIdx || 0,
            x: r(e.x), y: r(e.y), radius: e.radius, hp: r(e.hp), maxHp: e.maxHp,
            color: e.color, hitFlash: f2(e.hitFlash),
            shieldHp: r(e.shieldHp || 0), shieldElement: e.shieldElement || null,
            statuses: st,
          };
        }),
        projectiles: this.projectiles.map((pr) => ({
          id: pr.id, x: r(pr.x), y: r(pr.y), vx: r(pr.vx), vy: r(pr.vy),
          radius: pr.radius, color: pr.color, element: pr.element || 'arcane', fromEnemy: pr.fromEnemy,
          tag: pr.tag, frozenTimer: f2(pr.frozenTimer), hooks: pr.hooks && pr.hooks.length ? [1] : [],
        })),
        zones: this.zones.map((z) => ({
          id: z.id, x: r(z.x), y: r(z.y), radius: r(z.radius), color: z.color,
          life: f2(z.life), maxLife: f2(z.maxLife), phase: f2(z.phase),
          tag: z.tag, frozenTimer: f2(z.frozenTimer), hooks: z.hooks && z.hooks.length ? [1] : [],
        })),
        turrets: this.turrets.map((t) => ({
          id: t.id, x: r(t.x), y: r(t.y), angle: f2(t.angle), color: t.color,
          life: f2(t.life), maxLife: f2(t.maxLife), tag: t.tag, hooks: t.hooks && t.hooks.length ? [1] : [],
        })),
        walls: this.walls.map((w) => ({
          id: w.id, x1: r(w.x1), y1: r(w.y1), x2: r(w.x2), y2: r(w.y2),
          thickness: w.thickness, color: w.color, life: f2(w.life), maxLife: f2(w.maxLife),
          tag: w.tag, hooks: w.hooks && w.hooks.length ? [1] : [],
        })),
        mines: this.mines.map((m) => ({
          id: m.id, x: r(m.x), y: r(m.y), blastRadius: r(m.blastRadius), color: m.color,
          life: f2(m.life), armTimer: f2(m.armTimer), tag: m.tag, hooks: m.hooks && m.hooks.length ? [1] : [],
        })),
        minions: this.minions.map((m) => ({
          id: m.id, x: r(m.x), y: r(m.y), radius: m.radius, color: m.color,
          life: f2(m.life), maxLife: f2(m.maxLife), tag: m.tag, frozenTimer: f2(m.frozenTimer),
          hooks: m.hooks && m.hooks.length ? [1] : [],
        })),
        slashes: this.slashes.map((s) => ({
          x: r(s.x), y: r(s.y), angle: f2(s.angle), arcHalf: f2(s.arcHalf), radius: r(s.radius),
          color: s.color, life: f2(s.life), maxLife: f2(s.maxLife),
        })),
        waves: this.waves.map((w) => ({
          x: r(w.x), y: r(w.y), radius: r(w.radius), maxRadius: r(w.maxRadius),
          color: w.color, life: f2(w.life), maxLife: f2(w.maxLife),
        })),
        beams: this.beams.map((b) => ({
          x1: r(b.x1), y1: r(b.y1), x2: r(b.x2), y2: r(b.y2), width: b.width,
          color: b.color, life: f2(b.life), maxLife: f2(b.maxLife),
        })),
        lightnings: this.lightnings.map((l) => ({
          points: l.points.map((pt) => ({ x: r(pt.x), y: r(pt.y) })),
          color: l.color, life: f2(l.life), maxLife: f2(l.maxLife),
        })),
        manaOrbs: this.manaOrbs.map((o) => ({ x: r(o.x), y: r(o.y), radius: o.radius })),
        craters: this.craters.map((c) => ({ x: r(c.x), y: r(c.y), radius: r(c.radius), life: f2(c.life), maxLife: f2(c.maxLife) })),
        pendingMeteors: this.pendingMeteors.map((m) => ({
          x: r(m.x), y: r(m.y), radius: r(m.radius), delay: f2(m.delay), maxDelay: f2(m.maxDelay), color: m.color,
        })),
        events,
      };
    }

    _applyNetPlayer(target, src, isLocal) {
      if (!target || !src) return;
      target.netTargetX = src.x;
      target.netTargetY = src.y;
      const distSq = (src.x - target.x) * (src.x - target.x) + (src.y - target.y) * (src.y - target.y);
      if (distSq > (isLocal ? 12100 : 14400)) {
        target.x = src.x;
        target.y = src.y;
      }
      if (!isLocal) target.aimAngle = src.aimAngle;
      target.hp = src.hp;
      target.maxHp = src.maxHp;
      target.mana = src.mana;
      target.maxMana = src.maxMana;
      target.downed = src.downed;
      target.invulnTimer = src.invulnTimer;
      target.shieldTimer = src.shieldTimer;
      target.shieldCharges = src.shieldCharges;
      target.shieldColor = src.shieldColor;
      target.selfBurn = src.selfBurn;
      target.selfPoison = src.selfPoison;
      target.selfFreeze = src.selfFreeze;
      target.selfSlow = src.selfSlow || 0;
      target.selfStun = src.selfStun;
      target.hasteTimer = src.hasteTimer || 0;
      target.hurtFlash = src.hurtFlash;
      target.activeSlot = src.activeSlot;
      const merged = src.userFunctions ? { ...src.userFunctions } : {};
      if (isLocal && this._pendingFnSync) {
        const now = Date.now();
        for (const [k, entry] of Object.entries(this._pendingFnSync)) {
          if (!entry || merged[k] === entry.body || now > entry.expiresAt) {
            delete this._pendingFnSync[k];
          } else {
            merged[k] = entry.body;
          }
        }
      }
      target.userFunctions = merged;
      if (isLocal && Runecaster.Spells && Runecaster.Spells.setUserFunctions) {
        Runecaster.Spells.setUserFunctions(merged);
      }
      if (Array.isArray(src.slots)) {
        target.slots = src.slots.map((s) => ({
          index: s.index,
          status: s.status,
          brewProgress: s.brewProgress,
          brewTime: s.brewTime,
          charges: s.charges,
          maxCharges: s.maxCharges,
          cooldown: s.cooldown,
          spell: s.displayName ? {
            displayName: s.displayName,
            color: s.color,
            manaCost: s.manaCost,
            selfHarm: s.selfHarm,
            backfire: s.isMajor ? { severity: 'major', reasons: [] } : { severity: 'none', reasons: [] },
          } : null,
        }));
      }
    }

    _applyNetSnapshot(snap) {
      if (!snap) return;
      this.wave = snap.wave || 1;
      this.waveDirector.waveBannerTimer = snap.bannerTimer || 0;
      this.mp.scores = snap.scores || this.mp.scores;
      this.mp.roundBanner = snap.roundBanner || '';
      this.scrollsCrafted = snap.scrollsCrafted || 0;
      this.spellsCast = snap.spellsCast || 0;

      const p1 = this._getPlayerById('p1');
      const p2 = this._getPlayerById('p2');
      this._applyNetPlayer(p1, snap.p1, false);
      this._applyNetPlayer(p2, snap.p2, true);

      this.enemies = snap.enemies || [];
      for (let i = 0; i < this.enemies.length; i++) {
        if (!this.enemies[i].statuses) this.enemies[i].statuses = {};
      }
      const nextProjs = snap.projectiles || [];
      const liveProjIds = new Set();
      for (let i = 0; i < nextProjs.length; i++) {
        const pr = nextProjs[i];
        liveProjIds.add(pr.id);
        let tr = this._guestTrails.get(pr.id);
        if (!tr) {
          tr = [{ x: pr.x, y: pr.y }];
          this._guestTrails.set(pr.id, tr);
        } else {
          tr.push({ x: pr.x, y: pr.y });
          if (tr.length > 4) tr.shift();
        }
        pr.trail = tr;
      }
      for (const id of this._guestTrails.keys()) {
        if (!liveProjIds.has(id)) this._guestTrails.delete(id);
      }
      this.projectiles = nextProjs;
      this.zones = snap.zones || [];
      this.turrets = snap.turrets || [];
      this.walls = snap.walls || [];
      this.mines = snap.mines || [];
      this.minions = snap.minions || [];
      this.slashes = snap.slashes || [];
      this.waves = snap.waves || [];
      this.beams = snap.beams || [];
      this.lightnings = snap.lightnings || [];
      this.manaOrbs = snap.manaOrbs || [];
      this.craters = snap.craters || [];
      this.pendingMeteors = snap.pendingMeteors || [];

      if (Array.isArray(snap.events)) {
        for (let i = 0; i < snap.events.length; i++) {
          const ev = snap.events[i];
          if (ev.k === 'ft') {
            if (this.floatingTexts.length >= 60) this.floatingTexts.shift();
            this.floatingTexts.push(Runecaster.Entities.createFloatingText(ev.x, ev.y, ev.text, ev.color, ev.scale, ev.vy));
          } else if (ev.k === 'b') {
            this._spawnBurst(ev.x, ev.y, ev.color, ev.count, ev.speed);
          } else if (ev.k === 'sh') {
            this.addShake(ev.mag, ev.dur);
          }
        }
      }

      if (snap.state === 'gameover' && this.state !== 'gameover') {
        this.state = 'gameover';
        if (this.onStateChange) this.onStateChange(this.state);
      } else if (snap.state === 'playing' && this.state === 'gameover') {
        this.state = 'playing';
        if (this.onStateChange) this.onStateChange(this.state);
      }
      if (this.onMpUpdate) this.onMpUpdate();
    }
  }

  Runecaster.Engine = new GameEngine();
})(window);
