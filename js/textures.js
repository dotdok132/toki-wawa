(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  function createOffscreen(w, h) {
    const c = global.document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function makeNoiseRand(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class TextureAtlas {
    constructor() {
      this.sprites = {};
      this.tintedCache = {};
      this.initialized = false;
    }

    init() {
      if (this.initialized) return;
      this.initialized = true;

      this.sprites.floorTile = this._buildFloorTile();
      this.sprites.sanctumDecal = this._buildSanctumDecal();
      this.sprites.crater = this._buildCrater();
      this.sprites.zoneDecal = this._buildZoneDecal();

      this.sprites.mageBody = this._buildMageBody();
      this.sprites.mageStaff = this._buildMageStaff();

      this.sprites.enemy_swarmer = this._buildSwarmer();
      this.sprites.enemy_archer = this._buildArcher();
      this.sprites.enemy_warden = this._buildWarden();
      this.sprites.enemy_splitter = this._buildSplitter();
      this.sprites.enemy_charger = this._buildCharger();
      this.sprites.enemy_golem = this._buildGolem();
      this.sprites.enemy_dummy = this._buildDummy();

      this.sprites.boss_0 = this._buildBossFrostLich();
      this.sprites.boss_1 = this._buildBossPlasmaTitan();
      this.sprites.boss_2 = this._buildBossVoidDevourer();

      this.sprites.meteor = this._buildMeteor();
      this.sprites.turretBase = this._buildTurretBase();
      this.sprites.turretHead = this._buildTurretHead();
      this.sprites.minion = this._buildMinion();
      this.sprites.mine = this._buildMine();
      this.sprites.wallPillar = this._buildWallPillar();
      this.sprites.manaOrb = this._buildManaOrb();
      this.sprites.shieldHex = this._buildShieldHex();

      const elements = [
        'fire', 'ice', 'lightning', 'void', 'poison',
        'light', 'water', 'earth', 'wind', 'blood',
        'nature', 'time', 'cosmic', 'sound', 'mind', 'arcane',
      ];
      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        this.sprites['proj_' + el] = this._buildProjectile(el);
      }
    }

    get(key) {
      if (!this.initialized) this.init();
      return this.sprites[key] || null;
    }

    getTinted(key, color) {
      if (!this.initialized) this.init();
      const base = this.sprites[key];
      if (!base) return null;
      const cacheKey = key + '|' + color;
      if (this.tintedCache[cacheKey]) return this.tintedCache[cacheKey];

      const c = createOffscreen(base.width, base.height);
      const ctx = c.getContext('2d');
      ctx.drawImage(base, 0, 0);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25;
      ctx.drawImage(base, 0, 0);

      this.tintedCache[cacheKey] = c;
      return c;
    }

    _buildFloorTile() {
      const size = 128;
      const c = createOffscreen(size, size);
      const ctx = c.getContext('2d');
      const rand = makeNoiseRand(4201);

      ctx.fillStyle = '#0c101b';
      ctx.fillRect(0, 0, size, size);

      const rows = 4;
      const cols = 2;
      const tileH = size / rows;
      const tileW = size / cols;

      for (let r = 0; r < rows; r++) {
        const offsetX = (r % 2) * (tileW * 0.5);
        for (let col = -1; col <= cols; col++) {
          const x = col * tileW + offsetX;
          const y = r * tileH;
          const shade = Math.floor(15 + rand() * 8);
          ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 16})`;
          ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);

          // Top-left bevel highlight
          ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.fillRect(x + 2, y + 2, tileW - 4, 2);
          ctx.fillRect(x + 2, y + 2, 2, tileH - 4);

          // Bottom-right shadow
          ctx.fillStyle = 'rgba(2, 4, 10, 0.55)';
          ctx.fillRect(x + 2, y + tileH - 4, tileW - 4, 2);
          ctx.fillRect(x + tileW - 4, y + 2, 2, tileH - 4);

          // Hairline stone crack on some slabs
          if (rand() < 0.45) {
            ctx.strokeStyle = 'rgba(4, 6, 14, 0.55)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            const sx = x + 10 + rand() * (tileW - 22);
            const sy = y + 6 + rand() * (tileH - 12);
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + (rand() - 0.5) * 14, sy + (rand() - 0.5) * 10);
            ctx.lineTo(sx + (rand() - 0.5) * 20, sy + (rand() - 0.5) * 14);
            ctx.stroke();
          }
        }
      }

      // Pixel-level stone grain noise
      if (ctx.getImageData && ctx.putImageData) {
        const img = ctx.getImageData(0, 0, size, size);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          const n = Math.floor((rand() - 0.5) * 12);
          d[i] = Math.max(0, Math.min(255, d[i] + n));
          d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
          d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
        }
        ctx.putImageData(img, 0, 0);
      }

      return c;
    }

    _buildSanctumDecal() {
      const size = 512;
      const c = createOffscreen(size, size);
      const ctx = c.getContext('2d');
      const cx = size / 2;
      const cy = size / 2;

      ctx.save();
      ctx.translate(cx, cy);

      const g = ctx.createRadialGradient(0, 0, 40, 0, 0, 240);
      g.addColorStop(0, 'rgba(30, 41, 59, 0.42)');
      g.addColorStop(0.75, 'rgba(15, 23, 42, 0.25)');
      g.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 240, 0, Math.PI * 2);
      ctx.fill();

      const rings = [232, 206, 152, 86];
      rings.forEach((r, idx) => {
        ctx.strokeStyle = idx % 2 === 0 ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = idx === 0 ? 3 : 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // 8-point star grooves & runic notches
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 86, Math.sin(a) * 86);
        ctx.lineTo(Math.cos(a) * 206, Math.sin(a) * 206);
        ctx.stroke();

        // Outer rune glyph ticks
        const ra = a + Math.PI / 8;
        ctx.save();
        ctx.rotate(ra);
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(214, -7);
        ctx.lineTo(226, 0);
        ctx.lineTo(214, 7);
        ctx.moveTo(220, -6);
        ctx.lineTo(220, 6);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      return c;
    }

    _buildCrater() {
      const size = 128;
      const c = createOffscreen(size, size);
      const ctx = c.getContext('2d');
      const cx = 64;
      const cy = 64;
      const rand = makeNoiseRand(919);

      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
      g.addColorStop(0, 'rgba(5, 5, 8, 0.85)');
      g.addColorStop(0.45, 'rgba(20, 14, 12, 0.6)');
      g.addColorStop(1, 'rgba(10, 10, 14, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(2, 4, 8, 0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + rand() * 0.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
        const mx = cx + Math.cos(a + 0.15) * 26;
        const my = cy + Math.sin(a + 0.15) * 26;
        ctx.lineTo(mx, my);
        ctx.lineTo(cx + Math.cos(a - 0.1) * (40 + rand() * 14), cy + Math.sin(a - 0.1) * (40 + rand() * 14));
        ctx.stroke();
      }

      for (let i = 0; i < 10; i++) {
        const a = rand() * Math.PI * 2;
        const d = rand() * 26;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.65)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      return c;
    }

    _buildZoneDecal() {
      const size = 192;
      const c = createOffscreen(size, size);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(96, 96);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 88, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();

      // Inner hexagram
      for (let t = 0; t < 2; t++) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + t * (Math.PI / 3);
          const x = Math.cos(a) * 72;
          const y = Math.sin(a) * 72;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 76, Math.sin(a) * 76);
        ctx.lineTo(Math.cos(a) * 86, Math.sin(a) * 86);
        ctx.stroke();
      }

      ctx.restore();
      return c;
    }

    _buildMageBody() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);

      // Shoulder mantle
      const mantleG = ctx.createRadialGradient(-4, -4, 4, 0, 0, 22);
      mantleG.addColorStop(0, '#3b82f6');
      mantleG.addColorStop(0.6, '#1e3a8a');
      mantleG.addColorStop(1, '#0f172a');
      ctx.fillStyle = mantleG;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 4, 19, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pointed hood
      const hoodG = ctx.createLinearGradient(-12, -16, 12, 12);
      hoodG.addColorStop(0, '#2563eb');
      hoodG.addColorStop(1, '#172554');
      ctx.fillStyle = hoodG;
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hood shadow opening
      ctx.fillStyle = '#030712';
      ctx.beginPath();
      ctx.ellipse(0, 1, 8, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing arcane eyes
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(-3.5, 1, 1.8, 0, Math.PI * 2);
      ctx.arc(3.5, 1, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return c;
    }

    _buildMageStaff() {
      const c = createOffscreen(56, 20);
      const ctx = c.getContext('2d');
      // Wood shaft
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.5;
      ctx.fillRect(4, 8, 36, 4);
      ctx.strokeRect(4, 8, 36, 4);

      // Brass rings
      ctx.fillStyle = '#facc15';
      ctx.fillRect(14, 7, 3, 6);
      ctx.fillRect(36, 6, 4, 8);

      // Crystal prongs
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(40, 7);
      ctx.lineTo(48, 4);
      ctx.moveTo(40, 13);
      ctx.lineTo(48, 16);
      ctx.stroke();
      return c;
    }

    _buildSwarmer() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);

      // Bat wings
      ctx.fillStyle = '#7f1d1d';
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1.5;
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(dir * 6, 0);
        ctx.lineTo(dir * 25, -10);
        ctx.lineTo(dir * 20, 4);
        ctx.lineTo(dir * 14, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Crimson body
      const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, 14);
      g.addColorStop(0, '#f87171');
      g.addColorStop(0.7, '#dc2626');
      g.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horns
      ctx.fillStyle = '#fef3c7';
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(dir * 6, -8);
        ctx.lineTo(dir * 13, -18);
        ctx.lineTo(dir * 10, -5);
        ctx.closePath();
        ctx.fill();
      });

      // Angry eyes
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-4.5, 1, 2.3, 0, Math.PI * 2);
      ctx.arc(4.5, 1, 2.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return c;
    }

    _buildArcher() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);

      // Cloak
      const g = ctx.createRadialGradient(-3, -3, 3, 0, 0, 18);
      g.addColorStop(0, '#f472b6');
      g.addColorStop(0.6, '#be185d');
      g.addColorStop(1, '#500724');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#f9a8d4';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 2, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hood face
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(-3, 0, 1.8, 0, Math.PI * 2);
      ctx.arc(3, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Arcane bow arc
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(8, 0, 15, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();

      ctx.restore();
      return c;
    }

    _buildWarden() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);

      // Armored pauldrons
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 20, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Helmet
      const hg = ctx.createRadialGradient(-3, -4, 2, 0, 0, 14);
      hg.addColorStop(0, '#fcd34d');
      hg.addColorStop(0.65, '#d97706');
      hg.addColorStop(1, '#78350f');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, -1, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Visor slit
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-7, -2, 14, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-4, -1, 3, 2);
      ctx.fillRect(1, -1, 3, 2);

      // Front kite shield
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 6);
      ctx.lineTo(10, 6);
      ctx.lineTo(8, 19);
      ctx.lineTo(0, 23);
      ctx.lineTo(-8, 19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
      return c;
    }

    _buildSplitter() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);

      // Glossy slime blob
      const g = ctx.createRadialGradient(-6, -6, 3, 0, 0, 22);
      g.addColorStop(0, '#86efac');
      g.addColorStop(0.6, '#22c55e');
      g.addColorStop(1, '#14532d');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.bezierCurveTo(18, -19, 22, -4, 19, 10);
      ctx.bezierCurveTo(16, 20, -16, 20, -19, 10);
      ctx.bezierCurveTo(-22, -4, -18, -19, 0, -19);
      ctx.fill();
      ctx.stroke();

      // Inner nucleus & bubbles
      ctx.fillStyle = 'rgba(20, 83, 45, 0.7)';
      ctx.beginPath();
      ctx.arc(0, 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(-7, -8, 3.5, 0, Math.PI * 2);
      ctx.arc(8, -4, 2, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#052e16';
      ctx.beginPath();
      ctx.arc(-6, 1, 2.5, 0, Math.PI * 2);
      ctx.arc(6, 1, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return c;
    }

    _buildCharger() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);

      // Armored bull shoulders
      ctx.fillStyle = '#9a3412';
      ctx.strokeStyle = '#fdba74';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-19, -16, 38, 34, 8) : ctx.rect(-19, -16, 38, 34);
      ctx.fill();
      ctx.stroke();

      // Huge curved horns
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.moveTo(dir * 12, -10);
        ctx.quadraticCurveTo(dir * 28, -18, dir * 22, -26);
        ctx.quadraticCurveTo(dir * 18, -14, dir * 8, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Burning eyes
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-6, -2, 2.6, 0, Math.PI * 2);
      ctx.arc(6, -2, 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return c;
    }

    _buildGolem() {
      const c = createOffscreen(80, 80);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(40, 40);

      // Stone fists
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-26, 6, 9, 0, Math.PI * 2);
      ctx.arc(26, 6, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hexagonal granite torso
      const g = ctx.createRadialGradient(-6, -6, 4, 0, 0, 28);
      g.addColorStop(0, '#94a3b8');
      g.addColorStop(0.65, '#475569');
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * 25;
        const py = Math.sin(a) * 25;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cracks & glowing chest rune
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, -10);
      ctx.lineTo(-6, -2);
      ctx.moveTo(14, 12);
      ctx.lineTo(5, 6);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
      return c;
    }

    _buildDummy() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);

      // Cross-post
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-20, -4, 40, 8);
      ctx.fillRect(-4, -18, 8, 40);

      // Burlap torso
      ctx.fillStyle = '#d6b37c';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bullseye target
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return c;
    }

    _buildBossFrostLich() {
      const c = createOffscreen(112, 112);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(56, 56);

      // Tattered frozen cloak
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 44);
      g.addColorStop(0, '#0284c7');
      g.addColorStop(0.7, '#0c4a6e');
      g.addColorStop(1, '#082f49');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r = i % 2 === 0 ? 42 : 33;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Skull + ice crown
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 2, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(k * 7 - 4, -14);
        ctx.lineTo(k * 9, -30 - (2 - Math.abs(k)) * 4);
        ctx.lineTo(k * 7 + 4, -14);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-6, 1, 4, 0, Math.PI * 2);
      ctx.arc(6, 1, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(-6, 1, 2, 0, Math.PI * 2);
      ctx.arc(6, 1, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      return c;
    }

    _buildBossPlasmaTitan() {
      const c = createOffscreen(112, 112);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(56, 56);

      // Storm steel armor
      const g = ctx.createRadialGradient(-8, -8, 8, 0, 0, 44);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.45, '#ca8a04');
      g.addColorStop(1, '#422006');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const r = 40;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing plasma core
      const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, 16);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.5, '#facc15');
      cg.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 4, 16, 0, Math.PI * 2);
      ctx.fill();

      // Visor
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-13, -12, 26, 7);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-9, -10, 18, 3);

      ctx.restore();
      return c;
    }

    _buildBossVoidDevourer() {
      const c = createOffscreen(112, 112);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(56, 56);

      // Eldritch tentacles
      ctx.strokeStyle = '#7e22ce';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.quadraticCurveTo(
          Math.cos(a + 0.4) * 34,
          Math.sin(a + 0.4) * 34,
          Math.cos(a - 0.2) * 48,
          Math.sin(a - 0.2) * 48
        );
        ctx.stroke();
      }

      // Singularity body
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
      g.addColorStop(0, '#05030a');
      g.addColorStop(0.6, '#581c87');
      g.addColorStop(1, '#c084fc');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      // Multiple glowing eyes
      const eyes = [[-10, -8], [10, -8], [0, -15], [-7, 6], [7, 6]];
      eyes.forEach(([ex, ey]) => {
        ctx.fillStyle = '#f0abfc';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
      return c;
    }

    _buildMeteor() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);

      const g = ctx.createRadialGradient(-4, -4, 4, 0, 0, 26);
      g.addColorStop(0, '#78350f');
      g.addColorStop(0.65, '#451a03');
      g.addColorStop(1, '#1c1917');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const pts = 9;
      for (let i = 0; i < pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const r = i % 2 === 0 ? 25 : 20;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Molten fissures
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-12, -8);
      ctx.lineTo(0, 2);
      ctx.lineTo(12, -6);
      ctx.moveTo(0, 2);
      ctx.lineTo(-4, 15);
      ctx.stroke();

      ctx.restore();
      return c;
    }

    _buildTurretBase() {
      const c = createOffscreen(64, 64);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(32, 32);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
        else ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return c;
    }

    _buildTurretHead() {
      const c = createOffscreen(56, 28);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.fillRect(10, 8, 30, 12);
      ctx.strokeRect(10, 8, 30, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(42, 14, 5, 0, Math.PI * 2);
      ctx.fill();
      return c;
    }

    _buildMinion() {
      const c = createOffscreen(48, 48);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(24, 24);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-4, -2, 2.2, 0, Math.PI * 2);
      ctx.arc(4, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return c;
    }

    _buildMine() {
      const c = createOffscreen(48, 48);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(24, 24);

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.stroke();
      }

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return c;
    }

    _buildWallPillar() {
      const c = createOffscreen(40, 40);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(20, 20);
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.fillRect(-11, -11, 22, 22);
      ctx.strokeRect(-11, -11, 22, 22);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return c;
    }

    _buildManaOrb() {
      const c = createOffscreen(32, 32);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(16, 16);
      const g = ctx.createLinearGradient(-6, -10, 6, 10);
      g.addColorStop(0, '#bae6fd');
      g.addColorStop(0.5, '#0284c7');
      g.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return c;
    }

    _buildShieldHex() {
      const size = 96;
      const c = createOffscreen(size, size);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(48, 48);
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 1.2;
      const r = 11;
      for (let y = -48; y <= 48; y += r * 1.5) {
        const odd = Math.round(y / (r * 1.5)) % 2 !== 0;
        for (let x = -48; x <= 48; x += r * 1.73) {
          const hx = x + (odd ? r * 0.86 : 0);
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
            const px = hx + Math.cos(a) * r;
            const py = y + Math.sin(a) * r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 43, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return c;
    }

    _buildProjectile(el) {
      const c = createOffscreen(48, 48);
      const ctx = c.getContext('2d');
      ctx.save();
      ctx.translate(24, 24);

      const colors = {
        fire: ['#fff7ed', '#fb923c', '#dc2626'],
        ice: ['#f0f9ff', '#7dd3fc', '#0284c7'],
        lightning: ['#fefce8', '#facc15', '#ca8a04'],
        void: ['#f5f3ff', '#c084fc', '#581c87'],
        poison: ['#f0fdf4', '#4ade80', '#15803d'],
        light: ['#ffffff', '#fef08a', '#eab308'],
        water: ['#f0f9ff', '#38bdf8', '#0369a1'],
        earth: ['#fef3c7', '#d97706', '#78350f'],
        wind: ['#f0fdfa', '#99f6e4', '#0f766e'],
        blood: ['#fff1f2', '#f43f5e', '#881337'],
        nature: ['#f0fdf4', '#22c55e', '#14532d'],
        time: ['#eef2ff', '#818cf8', '#312e81'],
        cosmic: ['#fdf2f8', '#ec4899', '#831843'],
        sound: ['#fdf2f8', '#f472b6', '#9d174d'],
        mind: ['#faf5ff', '#c084fc', '#6b21a8'],
        arcane: ['#eff6ff', '#93c5fd', '#1d4ed8'],
      }[el] || ['#eff6ff', '#93c5fd', '#1d4ed8'];

      if (el === 'ice' || el === 'earth' || el === 'nature') {
        // Faceted shard / boulder / briar pointing right (+X)
        const g = ctx.createLinearGradient(-16, 0, 18, 0);
        g.addColorStop(0, colors[2]);
        g.addColorStop(0.6, colors[1]);
        g.addColorStop(1, colors[0]);
        ctx.fillStyle = g;
        ctx.strokeStyle = colors[0];
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.lineTo(-4, -10);
        ctx.lineTo(-16, -4);
        ctx.lineTo(-16, 4);
        ctx.lineTo(-4, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (el === 'lightning' || el === 'sound') {
        ctx.strokeStyle = colors[1];
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-16, -6);
        ctx.lineTo(-3, 5);
        ctx.lineTo(4, -5);
        ctx.lineTo(18, 2);
        ctx.stroke();
        ctx.strokeStyle = colors[0];
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (el === 'time') {
        ctx.strokeStyle = colors[1];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          ctx.fillStyle = colors[0];
          ctx.fillRect(Math.cos(a) * 13 - 2, Math.sin(a) * 13 - 2, 4, 4);
        }
      } else if (el === 'cosmic') {
        const g = ctx.createRadialGradient(-3, -3, 2, 0, 0, 12);
        g.addColorStop(0, colors[0]);
        g.addColorStop(0.5, colors[1]);
        g.addColorStop(1, colors[2]);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = colors[0];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 19, 6, -0.45, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Textured glowing elemental sphere/comet
        const g = ctx.createRadialGradient(-3, -3, 2, 0, 0, 15);
        g.addColorStop(0, colors[0]);
        g.addColorStop(0.45, colors[1]);
        g.addColorStop(0.85, colors[2]);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();

        // Comet tail & swirl detail
        ctx.fillStyle = colors[1];
        ctx.beginPath();
        ctx.moveTo(-4, -9);
        ctx.lineTo(-19, 0);
        ctx.lineTo(-4, 9);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = colors[0];
        ctx.beginPath();
        ctx.arc(3, -2, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      return c;
    }
  }

  Runecaster.Textures = new TextureAtlas();
})(window);
