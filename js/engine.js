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

      this.waveDirector = {
        toSpawn: [],
        spawnTimer: 0,
        waveBannerTimer: 0,
      };

      this.onStateChange = null;
      this.onRequestFocusInput = null;
      this.onRequestBlurInput = null;
      this.onSlotFlash = null;
    }

    resize(width, height) {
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

    startGame(mode = 'arena') {
      this.mode = mode;
      this.state = 'playing';
      this.time = 0;
      this.hitstop = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.isTyping = false;

      const cx = this.width / 2;
      const cy = (this.height - this.playBottomMargin) / 2 + 20;

      this.player = {
        x: cx,
        y: cy,
        targetX: cx,
        targetY: cy,
        hasMoveTarget: false,
        radius: 17,
        aimAngle: 0,
        hp: 120,
        maxHp: 120,
        mana: 100,
        maxMana: 100,
        manaRegen: 14,
        speed: 235,
        slots: [
          this._createEmptySlot(0),
          this._createEmptySlot(1),
          this._createEmptySlot(2),
          this._createEmptySlot(3),
        ],
        activeSlot: 0,
        invulnTimer: 0,
        shieldTimer: 0,
        shieldCharges: 0,
        shieldReflect: false,
        shieldColor: '#67e8f9',
        typingSlowScale: 0.2,
        selfBurn: 0,
        selfPoison: 0,
        selfFreeze: 0,
        selfSlow: 0,
        selfStun: 0,
        knockVx: 0,
        knockVy: 0,
        hurtFlash: 0,
      };

      const starter = Runecaster.Spells.compileSpell('sike seli');
      starter.charges = 3;
      starter.maxCharges = 3;
      this.player.slots[0] = {
        index: 0,
        status: 'ready',
        spell: starter,
        brewProgress: starter.brewTime,
        brewTime: starter.brewTime,
        charges: 3,
        maxCharges: 3,
        cooldown: 0,
      };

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
      }
    }

    submitSpellDescription(rawText, preferredSlot = null) {
      const p = this.player;
      if (!p || this.state !== 'playing') return null;

      const text = String(rawText || '').trim();
      if (!text) {
        this.setTyping(false);
        if (this.onRequestBlurInput) this.onRequestBlurInput();
        return null;
      }

      const spell = Runecaster.Spells.compileSpell(text);
      if (!spell.valid) {
        const reason = (spell.backfire && spell.backfire.reasons[0]) || 'Неизвестные слова';
        this._triggerFriendlyFire(null, reason, 'gibberish');
        this.setTyping(false);
        if (this.onRequestBlurInput) this.onRequestBlurInput();
        return null;
      }

      if (spell.isDefineOnly && (!spell.backfire || spell.backfire.severity !== 'major')) {
        Runecaster.Spells.defineFunction(spell.fnName, spell.fnBody);
        Runecaster.Audio.playBrewReady();
        this._addFloatingText(p.x, p.y - 42, `ФУНКЦИЯ «${spell.fnName}» СОХРАНЕНА!`, '#a78bfa', 1.05);
        this.setTyping(false);
        if (this.onRequestBlurInput) this.onRequestBlurInput();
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
      const slot = p.slots[slotIdx];
      slot.spell = spell;
      slot.brewTime = instant ? 0.05 : spell.brewTime;
      slot.brewProgress = instant ? slot.brewTime : 0;
      slot.charges = spell.charges;
      slot.maxCharges = spell.charges;
      slot.cooldown = 0;
      slot.status = instant ? 'ready' : 'brewing';
      p.activeSlot = slotIdx;

      this.scrollsCrafted++;

      if (instant) {
        Runecaster.Audio.playBrewReady();
        this._addFloatingText(p.x, p.y - 38, `ГОТОВО [${slotIdx + 1}]: ${spell.displayName}`, spell.color, 1.0);
      } else {
        Runecaster.Audio.playBrewStart();
        this._addFloatingText(p.x, p.y - 38, `ЗАГОТОВКА [${slotIdx + 1}]…`, spell.color, 0.95);
      }

      this.setTyping(false);
      if (this.onRequestBlurInput) this.onRequestBlurInput();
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
      if (!p || this.state !== 'playing') return;
      const slot = p.slots[slotIdx];
      if (!slot) return;

      p.activeSlot = slotIdx;

      if (slot.status === 'empty') {
        Runecaster.Audio.playCooldownFail();
        this._addFloatingText(p.x, p.y - 34, `Слот ${slotIdx + 1} пуст — нажми [Enter]`, '#94a3b8', 0.9, -28);
        return;
      }

      if (slot.status === 'brewing') {
        Runecaster.Audio.playCooldownFail();
        const left = Math.max(0.1, slot.brewTime - slot.brewProgress).toFixed(1);
        this._addFloatingText(p.x, p.y - 34, `Заготовка (${left}с)…`, slot.spell.color, 0.9, -28);
        return;
      }

      if (slot.cooldown > 0) {
        Runecaster.Audio.playCooldownFail();
        return;
      }

      const spell = slot.spell;
      const freeMana = this.mode === 'sandbox';
      if (!freeMana && p.mana < spell.manaCost) {
        Runecaster.Audio.playCooldownFail();
        this._addFloatingText(p.x, p.y - 34, 'Мало маны!', '#38bdf8', 0.95, -28);
        return;
      }

      if (!freeMana) p.mana -= spell.manaCost;
      slot.cooldown = spell.cooldown;
      slot.charges--;

      this.spellsCast++;
      if (this.onSlotFlash) this.onSlotFlash(slotIdx);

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
      if (step.kind === 'define_fn') {
        Runecaster.Spells.defineFunction(step.fnName, step.fnBody);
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
            });
          }
        }
        return;
      }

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
          ent.hookDepth = hookDepth;
          if (!ent.hooks) ent.hooks = [];
        }
        this.lastCreated = created;
      }
    }

    _collectPlayerEntities() {
      const items = [];
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        if (!pr.fromEnemy) items.push({ type: 'projectile', obj: pr, x: pr.x, y: pr.y });
      }
      for (let i = 0; i < this.zones.length; i++) items.push({ type: 'zone', obj: this.zones[i], x: this.zones[i].x, y: this.zones[i].y });
      for (let i = 0; i < this.turrets.length; i++) items.push({ type: 'turret', obj: this.turrets[i], x: this.turrets[i].x, y: this.turrets[i].y });
      for (let i = 0; i < this.walls.length; i++) {
        const w = this.walls[i];
        items.push({ type: 'wall', obj: w, x: (w.x1 + w.x2) * 0.5, y: (w.y1 + w.y2) * 0.5 });
      }
      for (let i = 0; i < this.mines.length; i++) items.push({ type: 'mine', obj: this.mines[i], x: this.mines[i].x, y: this.mines[i].y });
      for (let i = 0; i < this.minions.length; i++) items.push({ type: 'minion', obj: this.minions[i], x: this.minions[i].x, y: this.minions[i].y });
      for (let i = 0; i < this.pendingMeteors.length; i++) items.push({ type: 'meteor', obj: this.pendingMeteors[i], x: this.pendingMeteors[i].x, y: this.pendingMeteors[i].y });
      return items;
    }

    _selectObjects(selector, cx, cy) {
      if (!selector) return [];
      const all = this._collectPlayerEntities();
      if (selector.mode === 'last') {
        const lastSet = new Set(this.lastCreated || []);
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
      const cx = this._clampX(tx);
      const cy = this._clampY(ty);
      const matched = this._selectObjects(step.selector, cx, cy);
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
          if (this.craters.length >= 18) this.craters.shift();
          this.craters.push({ x: item.x, y: item.y, radius: blastRad * 0.6, life: 5.5, maxLife: 5.5 });
          this.waves.push({ x: item.x, y: item.y, radius: 10, maxRadius: blastRad, color: col, life: 0.34, maxLife: 0.34 });
          this._spawnBurst(item.x, item.y, col, 20, 220);
          this._areaSpellHit(item.x, item.y, blastRad, blastDmg, obj.spellRef || null);
          this._fireEntityHooks(obj, 'expire', item.x, item.y, item.x, item.y);
          Runecaster.Audio.playReaction('overload');
          continue;
        }

        if (ops.includes('transmute') && step.transmuteForm) {
          const oldTag = obj.tag;
          const oldDepth = obj.hookDepth || 0;
          const prevLast = this.lastCreated;
          this._removeEntity(item);
          const fakeStep = Runecaster.Spells.compileSpell(
            `${step.transmuteWord || 'sike'} ${step.elements && step.elements.length ? step.elements[0] : ''}`.trim()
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
        this.lastCreated = replacedLast;
      } else if (newClones.length > 0) {
        this.lastCreated = matched.map((m) => m.obj).concat(newClones);
      }
      Runecaster.Audio.playBrewReady();
    }

    _evaluateCondition(cond) {
      if (!cond) return false;
      const p = this.player;
      let res = false;
      if (cond.type === 'low_hp') res = p ? (p.hp / p.maxHp) < 0.55 : false;
      else if (cond.type === 'low_mana') res = p ? (p.mana / p.maxMana) < 0.35 : false;
      else if (cond.type === 'many_enemies') res = this.enemies.length >= 5;
      else if (cond.type === 'has_boss') res = this.enemies.some((e) => e.isBoss);
      else if (cond.type === 'enemy_near') res = p ? this.enemies.some((e) => Math.hypot(e.x - p.x, e.y - p.y) < 190) : false;
      else if (cond.type === 'obj_exists') res = this._selectObjects(cond.selector, this.pointer.x, this.pointer.y).length > 0;
      return cond.negated ? !res : res;
    }

    _executeHookStep(step) {
      const matched = this._selectObjects(step.selector, this.pointer.x, this.pointer.y);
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
      for (let i = 0; i < entity.hooks.length; i++) {
        const h = entity.hooks[i];
        if (h.event !== eventName) continue;
        const acts = h.actionSteps || [];
        for (let a = 0; a < acts.length; a++) {
          this._executeStep(acts[a], x, y, tx !== undefined ? tx : x, ty !== undefined ? ty : y, 0.85, false, (entity.hookDepth || 0) + 1);
        }
      }
    }

    _tickEntityHooks(entity, dt, x, y) {
      if (!entity || !entity.hooks || entity.hooks.length === 0) return;
      if (entity.hooks.some((h) => h.event === 'tick')) {
        entity.tickHookTimer = (entity.tickHookTimer !== undefined ? entity.tickHookTimer : 0.85) - dt;
        if (entity.tickHookTimer <= 0) {
          entity.tickHookTimer = 0.85;
          let targetX = this.pointer.x;
          let targetY = this.pointer.y;
          if (this.enemies.length > 0) {
            let best = this.enemies[0];
            let bestD = Infinity;
            for (let i = 0; i < this.enemies.length; i++) {
              const d = Math.hypot(this.enemies[i].x - x, this.enemies[i].y - y);
              if (d < bestD) { bestD = d; best = this.enemies[i]; }
            }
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
      const angle = Math.atan2(ty - oy, tx - ox);
      const cx = this._clampX(tx);
      const cy = this._clampY(ty);
      const mods = spell.modifiers;
      const elList = spell.elements.length ? spell.elements : ['arcane'];
      const durMult = mods.long ? 1.7 : 1.0;
      const arenaDiag = Math.hypot(this.width, this.height);
      const liveEnemies = this.enemies.filter((e) => e.hp > 0);
      const hitDmg = Math.round(spell.damage * mult);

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
            this.projectiles = this.projectiles.filter((pr) => !pr.fromEnemy);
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
            if (!pr.fromEnemy) return true;
            const d = Math.hypot(pr.x - ox, pr.y - oy);
            if (d > rad) return true;
            const pa = Math.atan2(pr.y - oy, pr.x - ox);
            const diff = Math.abs(Math.atan2(Math.sin(pa - angle), Math.cos(pa - angle)));
            return diff > arcHalf;
          });
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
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
              const t = Math.max(0, Math.min(1, ((en.x - ox) * dx + (en.y - oy) * dy) / lenSq));
              const px = ox + t * dx;
              const py = oy + t * dy;
              if (Math.hypot(en.x - px, en.y - py) <= en.radius + width * 0.65) {
                this._applySpellHit(en, hitDmg, spell, ox, oy);
                if (mods.explosive) this._triggerSplash(en.x, en.y, 85, Math.round(hitDmg * 0.55), spell, en.id);
                if (mods.chain) this._chainFromEnemy(en, Math.max(3, spell.chainJumps), Math.round(hitDmg * 0.65), spell, spell.color);
                if (mods.split) this._emitShards(en.x, en.y, 3, Math.round(hitDmg * 0.4), spell, en.id);
              }
            }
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
          if (mods.global) {
            const rad = Math.max(spell.radius, arenaDiag);
            this.waves.push({ x: ox, y: oy, radius: 14, maxRadius: rad, color: spell.color, life: 0.55, maxLife: 0.55 });
            this.waves.push({ x: ox, y: oy, radius: 10, maxRadius: rad * 0.65, color: spell.color, life: 0.38, maxLife: 0.38 });
            if (mods.ricochet || spell.primaryElement === 'void') {
              this.projectiles = this.projectiles.filter((pr) => !pr.fromEnemy);
            }
            for (let i = 0; i < liveEnemies.length; i++) {
              this._applySpellHit(liveEnemies[i], hitDmg, spell, ox, oy);
            }
            this._spawnBurst(ox, oy, spell.color, 30, 260);
            this.addShake(7, 0.2);
            break;
          }
          const rad = spell.radius;
          this.waves.push({ x: ox, y: oy, radius: 14, maxRadius: rad, color: spell.color, life: 0.36, maxLife: 0.36 });
          if (mods.ricochet || spell.primaryElement === 'void') {
            this.projectiles = this.projectiles.filter((pr) => !pr.fromEnemy || Math.hypot(pr.x - ox, pr.y - oy) > rad);
          }
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
            if (Math.hypot(en.x - ox, en.y - oy) <= rad + en.radius) {
              this._applySpellHit(en, hitDmg, spell, ox, oy);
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
          if (mods.global) {
            this.waves.push({ x: ox, y: oy, radius: 14, maxRadius: arenaDiag * 0.85, color: spell.color, life: 0.45, maxLife: 0.45 });
            this._spawnBurst(ox, oy, spell.color, 20, 220);
            for (let i = 0; i < liveEnemies.length; i++) {
              const en = liveEnemies[i];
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
              if (Math.hypot(en.x - cx, en.y - cy) <= rad + en.radius) {
                this._applySpellHit(en, hitDmg, spell, ox, oy);
              }
            }
            this.addShake(4, 0.12);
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
          if (mods.global) {
            p.shieldTimer = 8.0 * durMult;
            p.shieldCharges = 4 + (mods.power ? 1 : 0) + (mods.giant ? 1 : 0);
            p.shieldReflect = true;
            p.shieldColor = spell.color;
            const healAmt = (mods.vampiric || spell.primaryElement === 'light') ? 35 : 15;
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            this._addFloatingText(p.x, p.y - 36, `+${healAmt} HP`, '#4ade80', 1.05);
            for (let i = 0; i < this.projectiles.length; i++) {
              const pr = this.projectiles[i];
              if (pr.fromEnemy) {
                pr.fromEnemy = false;
                pr.reflected = true;
                pr.vx = -pr.vx * 2.0;
                pr.vy = -pr.vy * 2.0;
                pr.damage *= 2.5;
                pr.color = '#67e8f9';
                pr.life = 1.6;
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
            p.hp = Math.min(p.maxHp, p.hp + 20);
            this._addFloatingText(p.x, p.y - 36, '+20 HP', '#4ade80', 1.0);
          }
          this.waves.push({ x: ox, y: oy, radius: 12, maxRadius: spell.radius, color: spell.color, life: 0.34, maxLife: 0.34 });
          for (let i = 0; i < this.enemies.length; i++) {
            const en = this.enemies[i];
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

            this._areaSpellHit(destX, destY, spell.radius, hitDmg, spell);
            this.waves.push({ x: destX, y: destY, radius: 10, maxRadius: spell.radius, color: spell.color, life: 0.34, maxLife: 0.34 });
            this.lightnings.push({ points: [{ x: startX, y: startY }, { x: destX, y: destY }], color: spell.color, life: 0.28, maxLife: 0.28 });
            if (mods.leaveZone) {
              this.zones.push(
                Runecaster.Entities.createZone({
                  x: destX, y: destY, radius: Math.round(spell.radius * 0.85), damage: Math.max(12, Math.round(hitDmg * 0.35)),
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
      this.waves.push({ x, y, radius: 8, maxRadius: radius, color: col, life: 0.24, maxLife: 0.24 });
      for (let i = 0; i < this.enemies.length; i++) {
        const other = this.enemies[i];
        if (other.id !== excludeId && Math.hypot(other.x - x, other.y - y) <= radius) {
          this._applySpellHit(other, damage, spell, x, y);
        }
      }
    }

    _emitShards(x, y, count, damage, spell, excludeId) {
      const col = (spell && spell.color) || '#93c5fd';
      const el = (spell && spell.primaryElement) || 'arcane';
      const els = (spell && spell.elements) || [];
      const hitIds = excludeId ? new Set([excludeId]) : new Set();
      for (let s = 0; s < count; s++) {
        const a = (s / count) * Math.PI * 2 + 0.2;
        this.projectiles.push(
          Runecaster.Entities.createProjectile({
            x, y, vx: Math.cos(a) * 500, vy: Math.sin(a) * 500,
            radius: 5, damage, element: el, elementsPresent: els, color: col,
            life: 0.7, isShard: true, spellRef: spell, hitIds: new Set(hitIds),
          })
        );
      }
    }

    _areaSpellHit(x, y, radius, damage, spell) {
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (Math.hypot(en.x - x, en.y - y) <= radius + en.radius) {
          this._applySpellHit(en, damage, spell, x, y);
        }
      }
    }

    _applySpellHit(enemy, baseDamage, spell, srcX, srcY) {
      if (!enemy || enemy.hp <= 0) return;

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
          this._triggerReaction(res.reaction, enemy, dmg);
          dmg = Math.round(dmg * (res.reaction.id === 'superconduct' ? 2.2 : res.reaction.id === 'void_detonation' ? 1.4 : 1.25));
          reacted = true;
          break;
        }
      }
      if (!reacted && spell && spell.fusionReaction && (!enemy._fusionCd || enemy._fusionCd <= 0)) {
        enemy._fusionCd = 0.85;
        this._triggerReaction(spell.fusionReaction, enemy, dmg);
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

      if (mods.banish && !enemy.isBoss && !enemy.isDummy && this.player) {
        const dx = enemy.x - this.player.x;
        const dy = enemy.y - this.player.y;
        const d = Math.hypot(dx, dy) || 1;
        enemy.x = this._clampX(enemy.x + (dx / d) * 180);
        enemy.y = this._clampY(enemy.y + (dy / d) * 180);
      }

      if (mods.pullToPlayer && this.player && !enemy.isDummy) {
        const dx = this.player.x - enemy.x;
        const dy = this.player.y - enemy.y;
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
          if (other.id === enemy.id || other.isDummy) continue;
          const dx = enemy.x - other.x;
          const dy = enemy.y - other.y;
          const d = Math.hypot(dx, dy);
          if (d > 6 && d < 175) {
            other.vx += (dx / d) * 260;
            other.vy += (dy / d) * 260;
          }
        }
      }
      if ((mods.vampiric || elList.includes('light')) && this.player) {
        const heal = mods.vampiric ? Math.max(2, Math.round(dmg * 0.08)) : 1;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      }
      if (mods.mana_drain && this.player) {
        this.player.mana = Math.min(this.player.maxMana, this.player.mana + 5);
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

    _triggerReaction(reaction, enemy, baseDmg) {
      Runecaster.Audio.playReaction(reaction.id);

      const rDmg = Math.round(Math.max(28, baseDmg * 0.8));
      const rRad = 125;

      this._addFloatingText(enemy.x, enemy.y - enemy.radius - 26, reaction.name, reaction.accent, 1.2, -52);
      this.waves.push({ x: enemy.x, y: enemy.y, radius: 10, maxRadius: rRad, color: reaction.accent, life: 0.3, maxLife: 0.3 });
      this._spawnBurst(enemy.x, enemy.y, reaction.accent, 18, 210);

      if (reaction.id === 'thermo' || reaction.id === 'acid_blast' || reaction.id === 'magma_quake') {
        if (reaction.id === 'magma_quake') enemy.statuses.stun = Math.max(enemy.statuses.stun, 1.5);
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= rRad) {
            other.hp -= rDmg;
            other.hitFlash = 0.1;
            if (reaction.id === 'acid_blast') other.armored = false;
            if (reaction.id === 'magma_quake') other.statuses.stun = Math.max(other.statuses.stun, 1.0);
          }
        }
      } else if (reaction.id === 'deep_freeze') {
        enemy.statuses.freeze = Math.max(enemy.statuses.freeze, 3.0);
        enemy.hp -= Math.round(rDmg * 0.6);
      } else if (reaction.id === 'electroshock') {
        const wetFoes = this.enemies.filter((e) => e.id === enemy.id || e.statuses.wet > 0 || Math.hypot(e.x - enemy.x, e.y - enemy.y) < rRad);
        const pts = [];
        for (let i = 0; i < wetFoes.length; i++) {
          const target = wetFoes[i];
          pts.push({ x: target.x, y: target.y });
          target.hp -= rDmg;
          target.hitFlash = 0.1;
        }
        if (pts.length > 1) this.lightnings.push({ points: pts, color: '#38bdf8', life: 0.3, maxLife: 0.3 });
      } else if (reaction.id === 'fire_tornado') {
        this.zones.push(
          Runecaster.Entities.createZone({
            x: enemy.x, y: enemy.y, radius: 130, damage: Math.round(rDmg * 0.4), element: 'fire', elementsPresent: ['fire', 'wind'],
            color: '#fb7185', duration: 2.6, tickRate: 0.35, pullStrength: 160,
          })
        );
      } else if (reaction.id === 'superconduct') {
        for (let s = 0; s < 4; s++) {
          const ang = (s / 4) * Math.PI * 2 + Math.random() * 0.5;
          this.projectiles.push(
            Runecaster.Entities.createProjectile({
              x: enemy.x, y: enemy.y, vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520,
              radius: 6, damage: Math.round(rDmg * 0.55), element: 'ice', color: '#bae6fd', life: 0.65, isShard: true,
            })
          );
        }
      } else if (reaction.id === 'overload') {
        this.addShake(5, 0.14);
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          const dx = other.x - enemy.x;
          const dy = other.y - enemy.y;
          const d = Math.hypot(dx, dy);
          if (d <= rRad) {
            if (other.id !== enemy.id) other.hp -= rDmg;
            const nx = d > 1 ? dx / d : 1;
            const ny = d > 1 ? dy / d : 0;
            other.vx += nx * 320;
            other.vy += ny * 320;
          }
        }
      } else if (reaction.id === 'void_detonation') {
        for (let i = 0; i < this.enemies.length; i++) {
          const other = this.enemies[i];
          if (other.isDummy) continue;
          const dx = enemy.x - other.x;
          const dy = enemy.y - other.y;
          const d = Math.hypot(dx, dy);
          if (d > 5 && d <= rRad * 1.35) {
            other.vx += (dx / d) * 290;
            other.vy += (dy / d) * 290;
            if (other.id !== enemy.id) other.hp -= Math.round(rDmg * 0.65);
          }
        }
      }
    }

    update(rawDt) {
      const dt = Math.min(rawDt, 0.05);
      this.time += dt;

      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.state !== 'playing' || !this.player) return;
      if (this.hitstop > 0) { this.hitstop -= dt; return; }

      const simDt = this.isTyping ? dt * this.player.typingSlowScale : dt;

      this._updatePlayerAndSlots(dt, simDt);
      this._updatePendingEffects(simDt);
      this._updateZones(simDt);
      this._updateWallsAndMines(simDt);
      this._updateTurretsAndMinions(simDt);
      this._updateProjectiles(simDt);
      this._updateEnemies(simDt);
      this._updateManaOrbs(simDt);
      this._updateVisualEffects(dt);

      if (this.mode === 'arena') {
        this._updateWaveDirector(simDt);
      }
    }

    _updatePlayerAndSlots(dt, simDt) {
      const p = this.player;

      for (let i = 0; i < p.slots.length; i++) {
        const s = p.slots[i];
        if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
        if (s.status === 'brewing') {
          s.brewProgress += dt;
          if (s.brewProgress >= s.brewTime) {
            s.brewProgress = s.brewTime;
            s.status = 'ready';
            Runecaster.Audio.playBrewReady();
            this._addFloatingText(p.x, p.y - 36, `ГОТОВО [${i + 1}]: ${s.spell.displayName}`, s.spell.color, 1.0);
          }
        }
      }

      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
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
        this._checkPlayerDeath();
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
      p.aimAngle = Math.atan2(this.pointer.y - p.y, this.pointer.x - p.x);

      if (p.selfFreeze > 0 || p.selfStun > 0) {
        p.hasMoveTarget = false;
        return;
      }

      const moveSpeed = p.selfSlow > 0 ? p.speed * 0.45 : p.speed;
      const mx = (this.moveKeys.right ? 1 : 0) - (this.moveKeys.left ? 1 : 0);
      const my = (this.moveKeys.down ? 1 : 0) - (this.moveKeys.up ? 1 : 0);
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        p.x = this._clampX(p.x + (mx / len) * moveSpeed * dt);
        p.y = this._clampY(p.y + (my / len) * moveSpeed * dt);
        p.hasMoveTarget = false;
      } else {
        if (this.pointer.rmbDown) {
          p.targetX = this._clampX(this.pointer.x);
          p.targetY = this._clampY(this.pointer.y);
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
      const p = this.player;
      for (let i = this.pendingEchoes.length - 1; i >= 0; i--) {
        const pe = this.pendingEchoes[i];
        pe.delay -= dt;
        if (pe.delay <= 0) {
          this.pendingEchoes.splice(i, 1);
          const ox = p && pe.playSound ? p.x : pe.ox;
          const oy = p && pe.playSound ? p.y : pe.oy;
          if (pe.playSound) Runecaster.Audio.playCast(pe.spell);
          this._executeStep(pe.spell, ox, oy, pe.tx, pe.ty, pe.mult, Boolean(pe.isEcho || !pe.playSound), pe.hookDepth || 0);
        }
      }

      for (let i = this.pendingMeteors.length - 1; i >= 0; i--) {
        const m = this.pendingMeteors[i];
        m.delay -= dt;
        if (m.delay <= 0) {
          this.pendingMeteors.splice(i, 1);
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
            this._emitShards(m.x, m.y, 5, Math.round(m.damage * 0.4), m.spell, null);
          }
          if (m.spell.modifiers.leaveZone) {
            this.zones.push(
              Runecaster.Entities.createZone({
                x: m.x, y: m.y, radius: Math.round(m.radius * 0.85), damage: Math.max(12, Math.round(m.damage * 0.28)),
                element: m.spell.primaryElement, elementsPresent: m.spell.elements, color: m.color,
                duration: 3.2, tickRate: 0.36, pullStrength: m.spell.modifiers.pull ? 180 : 0, spellRef: m.spell,
              })
            );
          }
          if (m.spell.modifiers.chain && this.enemies.length > 0) {
            let nearest = null;
            let bestD = m.radius + 80;
            for (let k = 0; k < this.enemies.length; k++) {
              const d = Math.hypot(this.enemies[k].x - m.x, this.enemies[k].y - m.y);
              if (d < bestD) { bestD = d; nearest = this.enemies[k]; }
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
        z.life -= dt;
        z.phase += dt * 3.0;
        z.tickTimer -= dt;
        if (z.followPlayer && this.player) {
          z.x = this.player.x;
          z.y = this.player.y;
        }

        if (z.pullStrength > 0) {
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (en.isDummy) continue;
            const dx = z.x - en.x;
            const dy = z.y - en.y;
            const d = Math.hypot(dx, dy);
            if (d > 6 && (z.isGlobal || d <= z.radius * 1.18)) {
              const pull = z.pullStrength * (en.isBoss ? 0.35 : 1) * dt;
              en.x += (dx / d) * pull;
              en.y += (dy / d) * pull;
            }
          }
        }
        if (z.pushStrength > 0) {
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (en.isDummy) continue;
            const dx = en.x - z.x;
            const dy = en.y - z.y;
            const d = Math.hypot(dx, dy) || 1;
            if (z.isGlobal || d <= z.radius * 1.18) {
              const push = z.pushStrength * (en.isBoss ? 0.35 : 1) * dt;
              en.x = this._clampX(en.x + (dx / d) * push);
              en.y = this._clampY(en.y + (dy / d) * push);
            }
          }
        }

        if (z.tickTimer <= 0) {
          z.tickTimer = z.tickRate;
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (z.isGlobal || Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius * 0.5) {
              this._applySpellHit(en, z.damage, z.spellRef, z.x, z.y);
            }
          }
        }

        this._tickEntityHooks(z, dt, z.x, z.y);
        if (z.life <= 0) {
          this._fireEntityHooks(z, 'expire', z.x, z.y, z.x, z.y);
          this.zones.splice(i, 1);
        }
      }
    }

    _updateWallsAndMines(dt) {
      for (let i = this.walls.length - 1; i >= 0; i--) {
        const w = this.walls[i];
        w.life -= dt;
        w.tickTimer -= dt;
        const dx = w.x2 - w.x1;
        const dy = w.y2 - w.y1;
        const lenSq = dx * dx + dy * dy || 1;

        // Block enemy projectiles
        this.projectiles = this.projectiles.filter((pr) => {
          if (!pr.fromEnemy) return true;
          const t = Math.max(0, Math.min(1, ((pr.x - w.x1) * dx + (pr.y - w.y1) * dy) / lenSq));
          const px = w.x1 + t * dx;
          const py = w.y1 + t * dy;
          return Math.hypot(pr.x - px, pr.y - py) > w.thickness + pr.radius;
        });

        for (let j = 0; j < this.enemies.length; j++) {
          const en = this.enemies[j];
          if (en.isDummy) continue;
          const t = Math.max(0, Math.min(1, ((en.x - w.x1) * dx + (en.y - w.y1) * dy) / lenSq));
          const px = w.x1 + t * dx;
          const py = w.y1 + t * dy;
          const dist = Math.hypot(en.x - px, en.y - py);
          if (dist < w.thickness + en.radius) {
            const nx = dist > 0.1 ? (en.x - px) / dist : 0;
            const ny = dist > 0.1 ? (en.y - py) / dist : 1;
            en.x += nx * (w.thickness + en.radius - dist);
            en.y += ny * (w.thickness + en.radius - dist);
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
            this._emitShards(m.x, m.y, 5, Math.round(m.damage * 0.4), m.spellRef, triggerEnemyId);
          }
          if (m.spellRef && m.spellRef.modifiers && m.spellRef.modifiers.chain && this.enemies.length > 0) {
            let nearest = null;
            let bestD = m.blastRadius + 60;
            for (let k = 0; k < this.enemies.length; k++) {
              const d = Math.hypot(this.enemies[k].x - m.x, this.enemies[k].y - m.y);
              if (d < bestD) { bestD = d; nearest = this.enemies[k]; }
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
        t.life -= dt;
        t.fireTimer -= dt;
        if (t.fireTimer <= 0) {
          const isGlobalTurret = Boolean(t.modifiers && t.modifiers.global);
          let target = null;
          if (isGlobalTurret && this.enemies.length > 0) {
            const slot = t.slotIndex || 0;
            const shot = t._shotIdx || 0;
            target = this.enemies[(shot * 6 + slot) % this.enemies.length];
            t._shotIdx = shot + 1;
          } else {
            let bestD = 480;
            for (let j = 0; j < this.enemies.length; j++) {
              const en = this.enemies[j];
              const d = Math.hypot(en.x - t.x, en.y - t.y);
              if (d < bestD) { bestD = d; target = en; }
            }
          }
          if (target) {
            t.fireTimer = t.fireCd;
            const a = Math.atan2(target.y - t.y, target.x - t.x);
            t.angle = a;
            this.projectiles.push(
              Runecaster.Entities.createProjectile({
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
              })
            );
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
        m.life -= dt;
        m.attackTimer -= dt;
        if (m.frozenTimer > 0) m.frozenTimer = Math.max(0, m.frozenTimer - dt);

        if (m.frozenTimer <= 0) {
          let target = null;
          let bestD = (m.spellRef && m.spellRef.modifiers && m.spellRef.modifiers.global) ? Infinity : 620;
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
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
          pr.orbitAngle += pr.orbitSpeed * dt;
          pr.trail.push({ x: pr.x, y: pr.y });
          if (pr.trail.length > 6) pr.trail.shift();
          pr.x = p.x + Math.cos(pr.orbitAngle) * pr.orbitRadius;
          pr.y = p.y + Math.sin(pr.orbitAngle) * pr.orbitRadius;
          pr.life -= dt;
          if (pr.life <= 0) { this.projectiles.splice(i, 1); continue; }
        } else {
          if (pr.boomerang && !pr.fromEnemy && !pr.boomerangReturning && pr.life < pr.maxLife * 0.55) {
            pr.boomerangReturning = true;
            pr.hitIds.clear();
          }
          if (pr.boomerangReturning && !pr.fromEnemy) {
            const spd = Math.hypot(pr.vx, pr.vy) || 550;
            const a = Math.atan2(p.y - pr.y, p.x - pr.x);
            pr.vx = Math.cos(a) * spd;
            pr.vy = Math.sin(a) * spd;
            if (Math.hypot(p.x - pr.x, p.y - pr.y) < p.radius + pr.radius + 6) {
              this.projectiles.splice(i, 1);
              continue;
            }
          } else if ((pr.homing || pr.globalHoming) && !pr.fromEnemy && this.enemies.length > 0) {
            let nearest = null;
            if (pr.targetId) {
              for (let j = 0; j < this.enemies.length; j++) {
                const en = this.enemies[j];
                if (en.id === pr.targetId && en.hp > 0 && !pr.hitIds.has(en.id)) {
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
                if (pr.hitIds.has(en.id)) continue;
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
          if (Math.hypot(pr.x - p.x, pr.y - p.y) <= pr.radius + p.radius) {
            if (p.shieldTimer > 0 && p.shieldCharges > 0 && p.shieldReflect) {
              pr.fromEnemy = false;
              pr.reflected = true;
              pr.vx = -pr.vx * 2.0;
              pr.vy = -pr.vy * 2.0;
              pr.damage *= 2.5;
              pr.color = '#67e8f9';
              pr.life = 1.6;
              p.shieldCharges--;
              if (p.shieldCharges <= 0) p.shieldTimer = 0;
              this._addFloatingText(p.x, p.y - 30, 'ОТРАЖЕНО!', '#67e8f9', 0.95);
              Runecaster.Audio.playBrewReady();
              continue;
            }
            this._damagePlayer(pr.damage);
            this.projectiles.splice(i, 1);
          }
        } else {
          let consumed = false;
          for (let j = 0; j < this.enemies.length; j++) {
            const en = this.enemies[j];
            if (pr.hitIds.has(en.id) || en.hp <= 0) continue;
            if (pr.targetId && en.id !== pr.targetId) continue;
            if (Math.hypot(pr.x - en.x, pr.y - en.y) <= pr.radius + en.radius) {
              if (pr.targetId === en.id) pr.targetId = null;
              pr.hitIds.add(en.id);
              this._applySpellHit(en, pr.damage, pr.spellRef, pr.x, pr.y);
              this._fireEntityHooks(pr, 'hit', pr.x, pr.y, en.x, en.y);

              if (pr.explosive && pr.splashRadius > 0) {
                this.waves.push({ x: pr.x, y: pr.y, radius: 8, maxRadius: pr.splashRadius, color: pr.color, life: 0.24, maxLife: 0.24 });
                for (let k = 0; k < this.enemies.length; k++) {
                  const other = this.enemies[k];
                  if (other.id !== en.id && Math.hypot(other.x - pr.x, other.y - pr.y) <= pr.splashRadius) {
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
                  this.projectiles.push(
                    Runecaster.Entities.createProjectile({
                      x: en.x, y: en.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
                      radius: 5, damage: Math.round(pr.damage * 0.45), element: pr.element,
                      elementsPresent: pr.elementsPresent, color: pr.color, life: 0.65,
                      isShard: true, spellRef: pr.spellRef, hitIds: new Set([en.id]),
                    })
                  );
                }
              }

              if (pr.orbit) {
                // Orbiting blades reset hitIds periodically via natural loop; skip consuming
                setTimeout(() => pr.hitIds.delete(en.id), 320);
              } else if (pr.pierce > 0) {
                pr.pierce--;
              } else if (pr.ricochet > 0) {
                pr.ricochet--;
                let alt = null;
                let bestD = 320;
                for (let k = 0; k < this.enemies.length; k++) {
                  const cand = this.enemies[k];
                  if (cand.id === en.id) continue;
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
      const visited = new Set([startEnemy.id]);
      const points = [{ x: startEnemy.x, y: startEnemy.y }];
      let cur = startEnemy;
      for (let j = 0; j < jumps; j++) {
        let next = null;
        let bestD = (spellRef && spellRef.modifiers && spellRef.modifiers.global) ? 2500 : 250;
        for (let k = 0; k < this.enemies.length; k++) {
          const cand = this.enemies[k];
          if (visited.has(cand.id) || cand.hp <= 0) continue;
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
      const p = this.player;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const en = this.enemies[i];
        if (en.hp <= 0) { this._handleEnemyDeath(en, i); continue; }

        if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
        if (en._fusionCd > 0) en._fusionCd = Math.max(0, en._fusionCd - dt);

        if (en.statuses.burn > 0) { en.statuses.burn -= dt; en.hp -= en.statuses.burnDmg * dt; }
        if (en.statuses.poison > 0) { en.statuses.poison -= dt; en.hp -= en.statuses.poisonDmg * dt; }

        ['chill', 'freeze', 'shock', 'voidMark', 'wet', 'wind', 'earth', 'stun', 'root', 'fear', 'curse'].forEach((k) => {
          if (en.statuses[k] > 0) en.statuses[k] = Math.max(0, en.statuses[k] - dt);
        });

        if (en.hp <= 0) { this._handleEnemyDeath(en, i); continue; }
        if (en.isDummy) continue;

        const immobilized = en.statuses.freeze > 0 || en.statuses.stun > 0 || en.statuses.root > 0;
        const speedMod = immobilized ? 0 : en.statuses.chill > 0 ? 0.55 : 1.0;

        en.vx *= Math.pow(0.05, dt);
        en.vy *= Math.pow(0.05, dt);

        const dx = p.x - en.x;
        const dy = p.y - en.y;
        const dist = Math.hypot(dx, dy) || 1;
        const dirSign = en.statuses.fear > 0 ? -1 : 1;
        const nx = (dx / dist) * dirSign;
        const ny = (dy / dist) * dirSign;

        if (!immobilized) {
          if (en.statuses.fear > 0) {
            en.x += nx * en.speed * 1.15 * dt;
            en.y += ny * en.speed * 1.15 * dt;
          } else if (en.isBoss) {
            this._updateBoss(en, dt, nx, ny, dist, speedMod);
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

        if (Math.hypot(p.x - en.x, p.y - en.y) <= p.radius + en.radius) {
          this._damagePlayer(en.damage);
          en.vx -= (dx / dist) * 160;
          en.vy -= (dy / dist) * 160;
        }
      }
    }

    _updateBoss(boss, dt, nx, ny, dist, speedMod) {
      const p = this.player;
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

    _checkPlayerDeath() {
      const p = this.player;
      if (!p || p.hp > 0) return;
      if (this.mode === 'sandbox') {
        p.hp = p.maxHp;
        this._addFloatingText(p.x, p.y - 46, 'БЕССМЕРТИЕ ПОЛИГОНА', '#4ade80', 1.1);
      } else {
        this.setTyping(false);
        if (this.onRequestBlurInput) this.onRequestBlurInput();
        this.state = 'gameover';
        if (this.onStateChange) this.onStateChange(this.state);
      }
    }

    _damagePlayer(amount, opts = {}) {
      const p = this.player;
      if (!p) return;

      if (opts.isFriendlyFire) {
        p.hp = Math.max(0, p.hp - amount);
        p.hurtFlash = 0.28;
        this.addShake(10, 0.25);
        this._addFloatingText(p.x, p.y - 34, `${opts.label || 'ФРЕНДЛИ ФАЕР!'} -${amount}`, '#f43f5e', 1.15);
        this._spawnBurst(p.x, p.y, '#f43f5e', 16, 180);
        Runecaster.Audio.playHurt();
        this._checkPlayerDeath();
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
      this._checkPlayerDeath();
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

    _updateManaOrbs(dt) {
      const p = this.player;
      for (let i = this.manaOrbs.length - 1; i >= 0; i--) {
        const orb = this.manaOrbs[i];
        orb.life -= dt;
        orb.vx *= Math.pow(0.08, dt);
        orb.vy *= Math.pow(0.08, dt);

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
          this.manaOrbs.splice(i, 1);
          Runecaster.Audio.playPickup();
        } else if (orb.life <= 0) {
          this.manaOrbs.splice(i, 1);
        }
      }
    }

    _updateVisualEffects(dt) {
      for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i];
        w.life -= dt;
        const progress = 1 - Math.max(0, w.life / w.maxLife);
        w.radius = w.maxRadius * progress;
        if (w.life <= 0) this.waves.splice(i, 1);
      }
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        this.slashes[i].life -= dt;
        if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
      }
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }
      for (let i = this.lightnings.length - 1; i >= 0; i--) {
        this.lightnings[i].life -= dt;
        if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
      }
      for (let i = this.craters.length - 1; i >= 0; i--) {
        this.craters[i].life -= dt;
        if (this.craters[i].life <= 0) this.craters.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.2, dt);
        pt.vy *= Math.pow(0.2, dt);
        if (pt.life <= 0) this.particles.splice(i, 1);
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
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
        this.player.mana = this.player.maxMana;
        this._startWave(this.wave + 1);
      }
    }

    addShake(mag, duration) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    _spawnBurst(x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= 450) this.particles.shift();
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.75);
        this.particles.push(
          Runecaster.Entities.createParticle(
            x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, color,
            2 + Math.random() * 3, 0.28 + Math.random() * 0.3
          )
        );
      }
    }

    _addFloatingText(x, y, text, color, scale = 1, vy = -48) {
      if (this.floatingTexts.length >= 60) this.floatingTexts.shift();
      this.floatingTexts.push(Runecaster.Entities.createFloatingText(x, y, text, color, scale, vy));
    }
  }

  Runecaster.Engine = new GameEngine();
})(window);
