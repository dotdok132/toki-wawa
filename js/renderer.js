(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  class GameRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d');
      this.dpr = Math.min(1.5, global.devicePixelRatio || 1);
      this.viewW = 1280;
      this.viewH = 720;
      this.floorPattern = null;
      this._rgbaCache = new Map();
      this._arenaBgCanvas = null;
      this._arenaBgW = 0;
      this._arenaBgH = 0;
      this._arenaBgBottom = 0;
    }

    resize(width, height) {
      this.viewW = Math.max(320, width);
      this.viewH = Math.max(360, height);
      const rawDpr = global.devicePixelRatio || 1;
      const isTouch = document.body && document.body.classList.contains('touch-mode');
      if (isTouch) {
        this.dpr = (this.viewW * this.viewH > 1280 * 800) ? 1 : Math.min(1.25, rawDpr);
      } else {
        this.dpr = (this.viewW * this.viewH > 1920 * 1080) ? 1 : Math.min(1.5, rawDpr);
      }
      this.canvas.width = Math.floor(width * this.dpr);
      this.canvas.height = Math.floor(height * this.dpr);
      this.canvas.style.width = width + 'px';
      this.canvas.style.height = height + 'px';
    }

    getViewportTransform(engine) {
      if (!engine || !engine.mp || !engine.mp.active) {
        return { scale: 1, offX: 0, offY: 0 };
      }
      const scale = Math.min(this.viewW / engine.width, this.viewH / engine.height);
      const offX = (this.viewW - engine.width * scale) * 0.5;
      const offY = (this.viewH - engine.height * scale) * 0.5;
      return { scale, offX, offY };
    }

    _ensureTextures() {
      const tex = Runecaster.Textures;
      if (!tex) return null;
      if (!tex.initialized) tex.init();
      if (!this.floorPattern) {
        const tile = tex.get('floorTile');
        if (tile) this.floorPattern = this.ctx.createPattern(tile, 'repeat');
      }
      return tex;
    }

    render(engine) {
      const ctx = this.ctx;
      const w = engine.width;
      const h = engine.height;
      const tex = this._ensureTextures();
      const tf = this.getViewportTransform(engine);

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = '#060913';
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      ctx.translate(tf.offX, tf.offY);
      ctx.scale(tf.scale, tf.scale);

      if (engine.mp && engine.mp.active) {
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        ctx.clip();
      }

      if (engine.shakeTime > 0) {
        const sx = (Math.random() - 0.5) * engine.shakeMag * 2;
        const sy = (Math.random() - 0.5) * engine.shakeMag * 2;
        ctx.translate(sx, sy);
      }

      this._drawArena(ctx, engine, tex, w, h);

      if (engine.player) {
        this._drawCraters(ctx, engine, tex);
        this._drawZones(ctx, engine, tex);
        this._drawWalls(ctx, engine, tex);
        this._drawMines(ctx, engine, tex);
        this._drawTurrets(ctx, engine, tex);
        this._drawMinions(ctx, engine, tex);
        this._drawPendingMeteors(ctx, engine, tex);
        this._drawMoveMarker(ctx, engine);
        this._drawManaOrbs(ctx, engine, tex);
        this._drawEnemies(ctx, engine, tex);
        this._drawPlayer(ctx, engine, tex);
        this._drawSlashes(ctx, engine);
        this._drawWaves(ctx, engine);
        this._drawProjectiles(ctx, engine, tex);
        this._drawBeamsAndLightning(ctx, engine);
        this._drawParticles(ctx, engine);
        this._drawFloatingTexts(ctx, engine);
        this._drawReticle(ctx, engine);
      }

      if (engine.mp && engine.mp.active && engine.mp.roundBanner && engine.state === 'playing') {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
        ctx.fillRect(w * 0.5 - 220, 96, 440, 48);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.strokeRect(w * 0.5 - 220, 96, 440, 48);
        ctx.fillStyle = '#fde047';
        ctx.font = '900 22px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(engine.mp.roundBanner, w * 0.5, 120);
        ctx.restore();
      }

      if (engine.isTyping && engine.state === 'playing') {
        this._drawBulletTimeOverlay(ctx, engine, w, h);
      }

      ctx.restore();
    }

    _ensureArenaBg(w, h, bottomMargin) {
      if (
        this._arenaBgCanvas &&
        this._arenaBgW === w &&
        this._arenaBgH === h &&
        this._arenaBgBottom === bottomMargin
      ) {
        return this._arenaBgCanvas;
      }
      const bg = this._arenaBgCanvas || global.document.createElement('canvas');
      bg.width = w;
      bg.height = h;
      const bctx = bg.getContext('2d', { alpha: false }) || bg.getContext('2d');

      if (this.floorPattern) {
        bctx.fillStyle = this.floorPattern;
        bctx.fillRect(0, 0, w, h);
      } else {
        bctx.fillStyle = '#0c101b';
        bctx.fillRect(0, 0, w, h);
      }

      const cx = w * 0.5;
      const cy = (h - bottomMargin) * 0.5 + 10;
      const vig = bctx.createRadialGradient(cx, cy, 80, cx, cy, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(15, 23, 42, 0.05)');
      vig.addColorStop(1, 'rgba(3, 5, 11, 0.78)');
      bctx.fillStyle = vig;
      bctx.fillRect(0, 0, w, h);

      this._arenaBgCanvas = bg;
      this._arenaBgW = w;
      this._arenaBgH = h;
      this._arenaBgBottom = bottomMargin;
      return bg;
    }

    _drawArena(ctx, engine, tex, w, h) {
      const bg = this._ensureArenaBg(w, h, engine.playBottomMargin);
      ctx.drawImage(bg, 0, 0);

      if (engine.isTyping) {
        ctx.fillStyle = 'rgba(14, 116, 144, 0.08)';
        ctx.fillRect(0, 0, w, h);
      }

      const cx = w * 0.5;
      const cy = (h - engine.playBottomMargin) * 0.5 + 10;

      // Sanctum carved medallion decal
      const decal = tex && tex.get('sanctumDecal');
      if (decal) {
        const size = Math.min(w, h - engine.playBottomMargin) * 0.78;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(engine.time * (engine.isTyping ? 0.015 : 0.05));
        ctx.drawImage(decal, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }

    _drawCraters(ctx, engine, tex) {
      if (!engine.craters || engine.craters.length === 0) return;
      const craterImg = tex && tex.get('crater');
      if (!craterImg) return;
      for (let i = 0; i < engine.craters.length; i++) {
        const c = engine.craters[i];
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, c.life / 1.5);
        const s = c.radius * 2;
        ctx.drawImage(craterImg, c.x - s / 2, c.y - s / 2, s, s);
        ctx.restore();
      }
    }

    _drawShadow(ctx, x, y, r) {
      ctx.fillStyle = 'rgba(2, 4, 10, 0.52)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.72, r * 0.9, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawBulletTimeOverlay(ctx, engine, w, h) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 5;
      ctx.strokeRect(2.5, 2.5, w - 5, h - 5);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.font = '800 12px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = (engine.mp && engine.mp.active)
        ? 'ВВОД ЗАКЛИНАНИЯ (ОНЛАЙН)'
        : 'ВВОД ЗАКЛИНАНИЯ — ВРЕМЯ ЗАМЕДЛЕНО';
      ctx.fillText(label, w * 0.5, h - engine.playBottomMargin - 12);
      ctx.restore();
    }

    _drawMoveMarker(ctx, engine) {
      const p = engine.player;
      if (!p.hasMoveTarget) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1.5;
      const pulse = 7 + Math.sin(engine.time * 10) * 2.5;
      ctx.beginPath();
      ctx.arc(p.targetX, p.targetY, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawZones(ctx, engine, tex) {
      if (!engine.zones.length) return;
      for (let i = 0; i < engine.zones.length; i++) {
        const z = engine.zones[i];
        const alpha = Math.min(1, z.life / Math.min(0.6, z.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this._rgba(z.color, 0.16);
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();

        const decal = tex && tex.getTinted('zoneDecal', z.color);
        if (decal) {
          ctx.translate(z.x, z.y);
          ctx.rotate(z.phase * 0.35);
          const s = z.radius * 2;
          ctx.drawImage(decal, -s / 2, -s / 2, s, s);
        }
        ctx.restore();
        this._drawEntityOverlay(ctx, z.x, z.y, Math.min(36, z.radius * 0.35), z, engine.time);
      }
    }

    _drawEntityOverlay(ctx, x, y, r, entity, time) {
      if (!entity) return;
      const hasHooks = entity.hooks && entity.hooks.length > 0;
      const isFrozen = entity.frozenTimer > 0;
      const hasTag = Boolean(entity.tag);
      if (!hasHooks && !isFrozen && !hasTag) return;

      ctx.save();
      if (isFrozen) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (hasHooks) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(x, y, r + 9, time * 2, time * 2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (hasTag) {
        const label = `[${entity.tag}]`;
        ctx.font = '800 10px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(label).width + 8;
        const bx = x - tw / 2;
        const by = y - r - 20;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(bx, by, tw, 14);
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, tw, 14);
        ctx.fillStyle = '#67e8f9';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, by + 7);
      }
      ctx.restore();
    }

    _drawWalls(ctx, engine, tex) {
      if (!engine.walls.length) return;
      const pillar = tex && tex.get('wallPillar');
      for (let i = 0; i < engine.walls.length; i++) {
        const w = engine.walls[i];
        ctx.save();
        ctx.globalAlpha = Math.min(1, w.life / 0.6);
        ctx.lineCap = 'round';
        ctx.strokeStyle = this._rgba(w.color, 0.35);
        ctx.lineWidth = w.thickness * 2;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();

        ctx.strokeStyle = w.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        if (pillar) {
          ctx.drawImage(pillar, w.x1 - 16, w.y1 - 16, 32, 32);
          ctx.drawImage(pillar, w.x2 - 16, w.y2 - 16, 32, 32);
        }
        ctx.restore();
        this._drawEntityOverlay(ctx, (w.x1 + w.x2) * 0.5, (w.y1 + w.y2) * 0.5, 18, w, engine.time);
      }
    }

    _drawMines(ctx, engine, tex) {
      if (!engine.mines.length) return;
      for (let i = 0; i < engine.mines.length; i++) {
        const m = engine.mines[i];
        this._drawShadow(ctx, m.x, m.y, 14);
        ctx.save();
        ctx.strokeStyle = this._rgba(m.color, 0.4);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.triggerRadius, 0, Math.PI * 2);
        ctx.stroke();

        const img = tex && tex.getTinted('mine', m.armTimer > 0 ? '#64748b' : m.color);
        if (img) {
          const pulse = 36 + Math.sin(engine.time * 10) * 2;
          ctx.drawImage(img, m.x - pulse / 2, m.y - pulse / 2, pulse, pulse);
        }
        ctx.restore();
        this._drawEntityOverlay(ctx, m.x, m.y, 18, m, engine.time);
      }
    }

    _drawTurrets(ctx, engine, tex) {
      if (!engine.turrets.length) return;
      const baseImg = tex && tex.get('turretBase');
      const headImg = tex && tex.get('turretHead');
      for (let i = 0; i < engine.turrets.length; i++) {
        const t = engine.turrets[i];
        this._drawShadow(ctx, t.x, t.y, 18);
        ctx.save();
        if (baseImg) ctx.drawImage(baseImg, t.x - 24, t.y - 24, 48, 48);

        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.angle);
        if (headImg) ctx.drawImage(headImg, -20, -14, 48, 28);
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(20, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = t.color;
        ctx.fillRect(t.x - 14, t.y + t.radius + 6, 28 * Math.max(0, t.life / t.maxLife), 3);
        ctx.restore();
        this._drawEntityOverlay(ctx, t.x, t.y, t.radius + 4, t, engine.time);
      }
    }

    _drawMinions(ctx, engine, tex) {
      if (!engine.minions.length) return;
      for (let i = 0; i < engine.minions.length; i++) {
        const m = engine.minions[i];
        const bob = Math.sin(engine.time * 7 + m.id) * 3;
        const sz = Math.max(28, Math.round(m.radius * 2.5));
        this._drawShadow(ctx, m.x, m.y, Math.max(12, m.radius * 0.85));
        ctx.save();
        const img = tex && tex.getTinted('minion', m.color);
        if (img) {
          ctx.drawImage(img, m.x - sz / 2, m.y - sz / 2 + bob, sz, sz);
        }
        ctx.fillStyle = m.color;
        ctx.fillRect(m.x - 12, m.y + m.radius + 5, 24 * Math.max(0, m.life / m.maxLife), 3);
        ctx.restore();
        this._drawEntityOverlay(ctx, m.x, m.y + bob, m.radius + 4, m, engine.time);
      }
    }

    _drawSlashes(ctx, engine) {
      if (!engine.slashes.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < engine.slashes.length; i++) {
        const s = engine.slashes[i];
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * 0.72, s.angle - s.arcHalf, s.angle + s.arcHalf);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * 0.72, s.angle - s.arcHalf, s.angle + s.arcHalf);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPendingMeteors(ctx, engine, tex) {
      if (!engine.pendingMeteors.length) return;
      const meteorImg = tex && tex.get('meteor');
      for (let i = 0; i < engine.pendingMeteors.length; i++) {
        const m = engine.pendingMeteors[i];
        const progress = 1 - Math.max(0, m.delay / m.maxDelay);
        ctx.save();
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 2;
        ctx.fillStyle = this._rgba(m.color, 0.16);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius * progress, 0, Math.PI * 2);
        ctx.stroke();

        const fallY = m.y - (1 - progress) * 280;
        const fallX = m.x + (1 - progress) * 90;
        if (meteorImg) {
          ctx.translate(fallX, fallY);
          ctx.rotate(progress * 4);
          ctx.drawImage(meteorImg, -26, -26, 52, 52);
        }
        ctx.restore();
        this._drawEntityOverlay(ctx, m.x, m.y, 24, m, engine.time);
      }
    }

    _drawManaOrbs(ctx, engine, tex) {
      if (!engine.manaOrbs.length) return;
      const orbImg = tex && tex.get('manaOrb');
      for (let i = 0; i < engine.manaOrbs.length; i++) {
        const o = engine.manaOrbs[i];
        const bob = Math.sin(engine.time * 6 + o.id) * 2;
        if (orbImg) {
          ctx.drawImage(orbImg, o.x - 12, o.y - 12 + bob, 24, 24);
        }
      }
    }

    _drawPlayer(ctx, engine, tex) {
      if (engine.remotePlayer) {
        this._drawMage(ctx, engine, tex, engine.remotePlayer, false);
      }
      if (engine.player) {
        this._drawMage(ctx, engine, tex, engine.player, true);
      }
    }

    _drawMage(ctx, engine, tex, p, isLocal) {
      const bob = Math.sin(engine.time * 5 + (p.id === 'p2' ? 2 : 0)) * 1.5;
      this._drawShadow(ctx, p.x, p.y, p.radius);

      ctx.save();

      if (p.downed) {
        ctx.globalAlpha = 0.35;
      }

      if (engine.mp && engine.mp.active) {
        ctx.strokeStyle = p.accentColor || (isLocal ? '#38bdf8' : '#e879f9');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      const brewing = p.slots && p.slots.find((s) => s.status === 'brewing');
      if (brewing) {
        const ratio = Math.min(1, brewing.brewProgress / Math.max(0.05, brewing.brewTime));
        const bCol = (brewing.spell && brewing.spell.color) || '#38bdf8';
        ctx.strokeStyle = bCol;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
      }

      if (p.invulnTimer > 0 && Math.floor(engine.time * 22) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      // Mage sprite
      const bodyImg = tex && tex.get('mageBody');
      if (bodyImg) {
        ctx.drawImage(bodyImg, p.x - 24, p.y - 24 + bob, 48, 48);
      }

      // Directional staff sprite
      const activeSlot = p.slots && p.slots[p.activeSlot];
      const staffColor = activeSlot && activeSlot.spell ? activeSlot.spell.color : (p.accentColor || '#38bdf8');
      const staffImg = tex && tex.get('mageStaff');
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.rotate(p.aimAngle);
      if (staffImg) {
        ctx.drawImage(staffImg, 2, -9, 44, 16);
      }
      ctx.fillStyle = staffColor;
      ctx.beginPath();
      ctx.arc(38, -1, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Hex shield dome texture
      if (p.shieldTimer > 0 && p.shieldCharges > 0) {
        const shieldImg = tex && tex.getTinted('shieldHex', p.shieldColor);
        if (shieldImg) {
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.drawImage(shieldImg, p.x - 30, p.y - 30, 60, 60);
          ctx.restore();
        }
      }

      // Self-harm / friendly-fire debuff indicators
      if (p.selfFreeze > 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
        ctx.fill();
      }
      if (p.selfBurn > 0) {
        ctx.strokeStyle = 'rgba(255, 87, 34, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 11 + Math.sin(engine.time * 16) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (p.selfPoison > 0) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (p.selfStun > 0) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 13, engine.time * 6, engine.time * 6 + Math.PI);
        ctx.stroke();
      }
      if (p.hurtFlash > 0) {
        ctx.strokeStyle = `rgba(244, 63, 94, ${Math.min(1, p.hurtFlash * 3.2)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 15, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Orbiting ready-slot sparks
      const readySlots = (p.slots || []).filter((s) => s.status === 'ready');
      if (readySlots.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < readySlots.length; i++) {
          const s = readySlots[i];
          const a = engine.time * 2.2 + (i * Math.PI * 2) / readySlots.length;
          const ox = p.x + Math.cos(a) * 30;
          const oy = p.y + Math.sin(a) * 30;
          ctx.fillStyle = (s.spell && s.spell.color) || '#38bdf8';
          ctx.beginPath();
          ctx.arc(ox, oy, s.index === p.activeSlot ? 5.5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (engine.mp && engine.mp.active) {
        const tag = p.downed ? 'ПАЛ' : (isLocal ? 'ТЫ' : (engine.mp.subMode === 'pvp' ? 'СОПЕРНИК' : 'СОЮЗНИК'));
        ctx.font = '800 10px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.downed ? '#f43f5e' : (p.accentColor || '#e2e8f0');
        ctx.fillText(tag, p.x, p.y - p.radius - 18);

        if (!isLocal) {
          const bw = 42;
          const bx = p.x - bw / 2;
          const by = p.y - p.radius - 13;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          ctx.fillRect(bx, by, bw, 5);
          ctx.fillStyle = engine.mp.subMode === 'pvp' ? '#f43f5e' : '#4ade80';
          ctx.fillRect(bx, by, bw * Math.max(0, p.hp / Math.max(1, p.maxHp)), 5);
        }
      }

      ctx.restore();
    }

    _drawEnemies(ctx, engine, tex) {
      for (let i = 0; i < engine.enemies.length; i++) {
        const en = engine.enemies[i];
        if (en.isPlayerProxy) continue;
        const bob = en.isDummy ? 0 : Math.sin(engine.time * 6 + en.id) * 1.8;
        this._drawShadow(ctx, en.x, en.y, en.radius);

        ctx.save();

        if (en.statuses.freeze > 0) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.beginPath();
          ctx.arc(en.x, en.y, en.radius + 7, 0, Math.PI * 2);
          ctx.fill();
        }
        if (en.statuses.stun > 0 || en.statuses.fear > 0) {
          ctx.strokeStyle = en.statuses.fear > 0 ? '#c084fc' : '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(en.x, en.y, en.radius + 9, engine.time * 4, engine.time * 4 + Math.PI);
          ctx.stroke();
        }

        const spriteKey = en.isBoss ? `boss_${en.bossVariantIdx || 0}` : `enemy_${en.type}`;
        const sprite = tex && tex.get(spriteKey);
        const drawSize = en.radius * 2.65;

        if (sprite) {
          ctx.drawImage(sprite, en.x - drawSize / 2, en.y - drawSize / 2 + bob, drawSize, drawSize);
          if (en.hitFlash > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.7;
            ctx.drawImage(sprite, en.x - drawSize / 2, en.y - drawSize / 2 + bob, drawSize, drawSize);
            ctx.restore();
          }
        } else {
          ctx.fillStyle = en.hitFlash > 0 ? '#ffffff' : en.color;
          ctx.beginPath();
          ctx.arc(en.x, en.y, en.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        if (en.shieldHp > 0 && en.shieldElement) {
          const elDef = Runecaster.Spells.ELEMENTS[en.shieldElement];
          const shieldImg = tex && tex.getTinted('shieldHex', elDef.color);
          if (shieldImg) {
            const s = (en.radius + 8) * 2;
            ctx.save();
            ctx.globalAlpha = 0.72;
            ctx.drawImage(shieldImg, en.x - s / 2, en.y - s / 2, s, s);
            ctx.restore();
          }
          ctx.font = 'bold 11px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = elDef.color;
          ctx.fillText(`Щит: ${elDef.name}`, en.x, en.y - en.radius - 16);
        }

        const activeDots = [];
        if (en.statuses.burn > 0) activeDots.push('#ff5722');
        if (en.statuses.chill > 0 || en.statuses.freeze > 0) activeDots.push('#38bdf8');
        if (en.statuses.shock > 0) activeDots.push('#facc15');
        if (en.statuses.voidMark > 0) activeDots.push('#a855f7');
        if (en.statuses.poison > 0) activeDots.push('#4ade80');
        if (en.statuses.wet > 0) activeDots.push('#0ea5e9');
        if (en.statuses.curse > 0) activeDots.push('#e11d48');
        if (en.statuses.root > 0) activeDots.push('#22c55e');
        for (let d = 0; d < activeDots.length; d++) {
          ctx.fillStyle = activeDots[d];
          ctx.beginPath();
          ctx.arc(en.x - (activeDots.length - 1) * 5 + d * 10, en.y + en.radius + 10, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (en.hp < en.maxHp || en.isDummy) {
          const bw = en.isBoss ? 84 : 36;
          const bx = en.x - bw / 2;
          const by = en.y - en.radius - 12;
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fillRect(bx, by, bw, 5);
          ctx.fillStyle = en.isDummy ? '#94a3b8' : '#ef4444';
          ctx.fillRect(bx, by, bw * Math.max(0, en.hp / en.maxHp), 5);
        }

        ctx.restore();
      }
    }

    _drawWaves(ctx, engine) {
      if (!engine.waves.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < engine.waves.length; i++) {
        const w = engine.waves[i];
        ctx.globalAlpha = Math.max(0, w.life / w.maxLife);
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawProjectiles(ctx, engine, tex) {
      if (!engine.projectiles.length) return;
      const projs = engine.projectiles;

      // Pass 1: batched additive trails
      let trailsActive = false;
      for (let i = 0; i < projs.length; i++) {
        const pr = projs[i];
        if (!pr.trail || pr.trail.length < 2) continue;
        if (!trailsActive) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          trailsActive = true;
        }
        ctx.strokeStyle = this._rgba(pr.color, 0.42);
        ctx.lineWidth = pr.radius * 0.85;
        ctx.beginPath();
        ctx.moveTo(pr.trail[0].x, pr.trail[0].y);
        for (let t = 1; t < pr.trail.length; t++) {
          ctx.lineTo(pr.trail[t].x, pr.trail[t].y);
        }
        ctx.lineTo(pr.x, pr.y);
        ctx.stroke();
      }
      if (trailsActive) ctx.restore();

      // Pass 2: projectile sprites / cores & overlays
      for (let i = 0; i < projs.length; i++) {
        const pr = projs[i];
        const sprite = !pr.fromEnemy && tex ? tex.get(`proj_${pr.element || 'arcane'}`) : null;
        if (sprite) {
          const ang = pr.orbit ? engine.time * 8 : Math.atan2(pr.vy, pr.vx);
          const sz = Math.max(22, pr.radius * 3.1);
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.rotate(ang);
          ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = pr.color;
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.radius * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (!pr.fromEnemy) this._drawEntityOverlay(ctx, pr.x, pr.y, pr.radius + 2, pr, engine.time);
      }
    }

    _drawBeamsAndLightning(ctx, engine) {
      if (!engine.beams.length && !engine.lightnings.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = 0; i < engine.beams.length; i++) {
        const b = engine.beams[i];
        ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = b.width * 0.35;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }

      for (let i = 0; i < engine.lightnings.length; i++) {
        const l = engine.lightnings[i];
        ctx.globalAlpha = Math.max(0, l.life / l.maxLife);
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let j = 0; j < l.points.length - 1; j++) {
          const p1 = l.points[j];
          const p2 = l.points[j + 1];
          const mx = (p1.x + p2.x) * 0.5 + (Math.random() - 0.5) * 24;
          const my = (p1.y + p2.y) * 0.5 + (Math.random() - 0.5) * 24;
          if (j === 0) ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(mx, my);
          ctx.lineTo(p2.x, p2.y);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawParticles(ctx, engine) {
      if (!engine.particles.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < engine.particles.length; i++) {
        const pt = engine.particles[i];
        const s = pt.size;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - s, pt.y - s, s * 2, s * 2);
      }
      ctx.restore();
    }

    _drawFloatingTexts(ctx, engine) {
      if (!engine.floatingTexts.length) return;
      ctx.save();
      ctx.textAlign = 'center';
      let lastFont = '';
      for (let i = 0; i < engine.floatingTexts.length; i++) {
        const ft = engine.floatingTexts[i];
        ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
        const font = `800 ${Math.round(14 * ft.scale)}px Inter, system-ui, sans-serif`;
        if (font !== lastFont) {
          ctx.font = font;
          lastFont = font;
        }
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    _drawReticle(ctx, engine) {
      if (engine.state !== 'playing') return;
      const x = engine.pointer.x;
      const y = engine.pointer.y;
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 15, y);
      ctx.lineTo(x - 6, y);
      ctx.moveTo(x + 6, y);
      ctx.lineTo(x + 15, y);
      ctx.moveTo(x, y - 15);
      ctx.lineTo(x, y - 6);
      ctx.moveTo(x, y + 6);
      ctx.lineTo(x, y + 15);
      ctx.stroke();
      ctx.restore();
    }

    _rgba(hex, alpha) {
      const key = `${hex}|${alpha}`;
      const cached = this._rgbaCache.get(key);
      if (cached) return cached;
      let val;
      if (!hex || hex[0] !== '#' || hex.length !== 7) {
        val = `rgba(56, 189, 248, ${alpha})`;
      } else {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        val = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
      if (this._rgbaCache.size > 256) this._rgbaCache.clear();
      this._rgbaCache.set(key, val);
      return val;
    }
  }

  Runecaster.Renderer = GameRenderer;
})(window);
