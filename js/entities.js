(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  let nextId = 1;

  const ENEMY_TYPES = {
    swarmer: { type: 'swarmer', name: 'Бес', hp: 36, speed: 126, radius: 14, damage: 10, color: '#ef4444' },
    warden:  { type: 'warden',  name: 'Хранитель Щита', hp: 80, speed: 78, radius: 21, damage: 16, color: '#f59e0b', hasShield: true },
    archer:  { type: 'archer',  name: 'Стрелок Бездны', hp: 52, speed: 84, radius: 16, damage: 12, color: '#ec4899', range: 310, shootCd: 2.3 },
    splitter:{ type: 'splitter',name: 'Делитель', hp: 76, speed: 90, radius: 22, damage: 14, color: '#22c55e' },
    charger: { type: 'charger', name: 'Таран', hp: 94, speed: 86, radius: 20, damage: 20, color: '#f97316' },
    golem:   { type: 'golem',   name: 'Рунный Голем', hp: 155, speed: 62, radius: 25, damage: 22, color: '#64748b', armored: true },
    dummy:   { type: 'dummy',   name: 'Манекен', hp: 1500, speed: 0, radius: 24, damage: 0, color: '#94a3b8' },
  };

  const BOSS_VARIANTS = [
    { name: 'Архилич Мерзлоты', color: '#38bdf8', hp: 780, speed: 72, radius: 36, damage: 24 },
    { name: 'Титан Плазмы', color: '#facc15', hp: 960, speed: 82, radius: 38, damage: 28 },
    { name: 'Пожиратель Пустоты', color: '#a855f7', hp: 1180, speed: 78, radius: 40, damage: 32 },
  ];

  function createStatuses() {
    return {
      burn: 0, burnDmg: 0,
      poison: 0, poisonDmg: 0,
      chill: 0, freeze: 0,
      shock: 0, voidMark: 0,
      wet: 0, wind: 0, earth: 0,
      stun: 0, root: 0, fear: 0, curse: 0,
    };
  }

  function createEnemy(type, x, y, wave, options = {}) {
    const scale = 1 + Math.max(0, wave - 1) * 0.14;
    if (type === 'boss') {
      const idx = Math.floor(Math.max(0, wave / 3 - 1)) % BOSS_VARIANTS.length;
      const tmpl = BOSS_VARIANTS[idx];
      const maxHp = Math.round(tmpl.hp * (1 + Math.max(0, wave - 3) * 0.16));
      return {
        id: nextId++,
        type: 'boss',
        isBoss: true,
        bossVariantIdx: idx,
        name: tmpl.name,
        x, y, vx: 0, vy: 0,
        radius: tmpl.radius,
        hp: maxHp, maxHp,
        speed: tmpl.speed,
        damage: tmpl.damage,
        color: tmpl.color,
        shieldElement: null, shieldHp: 0, maxShieldHp: 0,
        statuses: createStatuses(),
        hitFlash: 0,
        _fusionCd: 0,
        attackTimer: 2.0,
        novaCooldown: 7.5,
      };
    }

    const base = ENEMY_TYPES[type] || ENEMY_TYPES.swarmer;
    const isDummy = type === 'dummy';
    const maxHp = isDummy ? base.hp : Math.round(base.hp * scale * (options.hpMult || 1));
    const elPool = ['fire', 'ice', 'lightning', 'void', 'poison'];
    const shieldEl =
      options.shieldElement ||
      (base.hasShield ? elPool[Math.floor(Math.random() * elPool.length)] : null);
    const shieldHp = shieldEl ? Math.round(maxHp * 0.85) : 0;

    return {
      id: nextId++,
      type: base.type,
      isBoss: false,
      isDummy,
      armored: Boolean(base.armored),
      name: base.name,
      x, y, vx: 0, vy: 0,
      radius: options.radius || base.radius,
      hp: maxHp, maxHp,
      speed: base.speed * (1 + Math.min(0.35, Math.max(0, wave - 1) * 0.025)),
      damage: base.damage,
      color: base.color,
      shieldElement: shieldEl,
      shieldHp, maxShieldHp: shieldHp,
      range: base.range || 0,
      shootTimer: base.shootCd ? 0.8 + Math.random() * base.shootCd : 0,
      shootCd: base.shootCd || 0,
      chargeTimer: type === 'charger' ? 1.8 + Math.random() * 1.4 : 0,
      chargeState: 'approach',
      chargeVx: 0, chargeVy: 0,
      statuses: createStatuses(),
      hitFlash: 0,
      _fusionCd: 0,
      splitChild: Boolean(options.splitChild),
    };
  }

  function createProjectile(opts) {
    return {
      id: nextId++,
      fromEnemy: Boolean(opts.fromEnemy),
      x: opts.x,
      y: opts.y,
      startX: opts.x,
      startY: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      radius: opts.radius || 8,
      damage: opts.damage || 24,
      element: opts.element || 'arcane',
      elementsPresent: opts.elementsPresent || (opts.element && opts.element !== 'arcane' ? [opts.element] : []),
      color: opts.color || '#38bdf8',
      life: opts.life || 1.9,
      maxLife: opts.life || 1.9,
      pierce: opts.pierce || 0,
      ricochet: opts.ricochet || 0,
      homing: Boolean(opts.homing),
      globalHoming: Boolean(opts.globalHoming),
      targetId: opts.targetId || null,
      boomerang: Boolean(opts.boomerang),
      boomerangReturning: false,
      orbit: Boolean(opts.orbit),
      orbitAngle: opts.orbitAngle || 0,
      orbitRadius: opts.orbitRadius || 68,
      orbitSpeed: opts.orbitSpeed || 4.2,
      explosive: Boolean(opts.explosive),
      splashRadius: opts.splashRadius || 0,
      split: Boolean(opts.split),
      chainJumps: opts.chainJumps || 0,
      spellRef: opts.spellRef || null,
      hitIds: opts.hitIds ? new Set(opts.hitIds) : new Set(),
      trail: [],
      isShard: Boolean(opts.isShard),
      reflected: Boolean(opts.reflected),
      tag: opts.tag || null,
      tokiWord: opts.tokiWord || null,
      frozenTimer: 0,
      hooks: opts.hooks ? opts.hooks.slice() : [],
      hookDepth: opts.hookDepth || 0,
      tickHookTimer: 0.85,
      nearHookCd: 0,
    };
  }

  function createZone(opts) {
    return {
      id: nextId++,
      x: opts.x,
      y: opts.y,
      radius: opts.radius || 125,
      damage: opts.damage || 20,
      element: opts.element || 'fire',
      elementsPresent: opts.elementsPresent || [],
      color: opts.color || '#ff5722',
      life: opts.duration || 3.4,
      maxLife: opts.duration || 3.4,
      tickRate: opts.tickRate || 0.35,
      tickTimer: 0.05,
      pullStrength: opts.pullStrength || 0,
      pushStrength: opts.pushStrength || 0,
      isGlobal: Boolean(opts.isGlobal),
      followPlayer: Boolean(opts.followPlayer),
      spellRef: opts.spellRef || null,
      phase: 0,
      tag: opts.tag || null,
      tokiWord: opts.tokiWord || null,
      frozenTimer: 0,
      hooks: opts.hooks ? opts.hooks.slice() : [],
      hookDepth: opts.hookDepth || 0,
      tickHookTimer: 0.85,
      nearHookCd: 0,
    };
  }

  function createTurret(opts) {
    return {
      id: nextId++,
      x: opts.x,
      y: opts.y,
      radius: 16,
      damage: opts.damage || 22,
      element: opts.element || 'lightning',
      elementsPresent: opts.elementsPresent || [],
      color: opts.color || '#facc15',
      life: opts.duration || 8.0,
      maxLife: opts.duration || 8.0,
      fireCd: opts.fireCd || 0.52,
      fireTimer: 0.1,
      modifiers: opts.modifiers || {},
      spellRef: opts.spellRef || null,
      angle: 0,
      tag: opts.tag || null,
      tokiWord: opts.tokiWord || null,
      frozenTimer: 0,
      hooks: opts.hooks ? opts.hooks.slice() : [],
      hookDepth: opts.hookDepth || 0,
      tickHookTimer: 0.85,
      nearHookCd: 0,
    };
  }

  function createWall(opts) {
    return {
      id: nextId++,
      x1: opts.x1,
      y1: opts.y1,
      x2: opts.x2,
      y2: opts.y2,
      thickness: opts.thickness || 16,
      damage: opts.damage || 26,
      element: opts.element || 'earth',
      elementsPresent: opts.elementsPresent || [],
      color: opts.color || '#38bdf8',
      life: opts.duration || 5.0,
      maxLife: opts.duration || 5.0,
      tickTimer: 0.1,
      spellRef: opts.spellRef || null,
      tag: opts.tag || null,
      tokiWord: opts.tokiWord || null,
      frozenTimer: 0,
      hooks: opts.hooks ? opts.hooks.slice() : [],
      hookDepth: opts.hookDepth || 0,
      tickHookTimer: 0.85,
      nearHookCd: 0,
    };
  }

  function createMine(opts) {
    return {
      id: nextId++,
      x: opts.x,
      y: opts.y,
      triggerRadius: opts.triggerRadius || 42,
      blastRadius: opts.blastRadius || 120,
      damage: opts.damage || 84,
      element: opts.element || 'fire',
      elementsPresent: opts.elementsPresent || [],
      color: opts.color || '#f97316',
      armTimer: 0.25,
      life: opts.duration || 10.0,
      maxLife: opts.duration || 10.0,
      spellRef: opts.spellRef || null,
      tag: opts.tag || null,
      tokiWord: opts.tokiWord || null,
      frozenTimer: 0,
      hooks: opts.hooks ? opts.hooks.slice() : [],
      hookDepth: opts.hookDepth || 0,
      tickHookTimer: 0.85,
      nearHookCd: 0,
    };
  }

  function createMinion(opts) {
    return {
      id: nextId++,
      x: opts.x,
      y: opts.y,
      vx: 0,
      vy: 0,
      radius: opts.radius || 14,
      speed: opts.speed || 220,
      damage: opts.damage || 24,
      element: opts.element || 'nature',
      elementsPresent: opts.elementsPresent || [],
      color: opts.color || '#22c55e',
      life: opts.duration || 8.0,
      maxLife: opts.duration || 8.0,
      attackCd: opts.attackCd || 0.55,
      attackTimer: 0.1,
      spellRef: opts.spellRef || null,
      tag: opts.tag || null,
      tokiWord: opts.tokiWord || null,
      frozenTimer: 0,
      hooks: opts.hooks ? opts.hooks.slice() : [],
      hookDepth: opts.hookDepth || 0,
      tickHookTimer: 0.85,
      nearHookCd: 0,
    };
  }

  function createManaOrb(x, y, amount) {
    return {
      id: nextId++,
      x, y,
      vx: (Math.random() - 0.5) * 90,
      vy: (Math.random() - 0.5) * 90,
      amount: amount || 9,
      life: 10.0,
      radius: 6,
    };
  }

  function createParticle(x, y, vx, vy, color, size, life) {
    return { x, y, vx, vy, color, size: size || 3, life: life || 0.4, maxLife: life || 0.4 };
  }

  function createFloatingText(x, y, text, color, scale = 1, vy = -48) {
    return { x, y, text, color: color || '#ffffff', scale, vy, life: 0.95, maxLife: 0.95 };
  }

  Runecaster.Entities = {
    ENEMY_TYPES,
    BOSS_VARIANTS,
    createEnemy,
    createProjectile,
    createZone,
    createTurret,
    createWall,
    createMine,
    createMinion,
    createManaOrb,
    createParticle,
    createFloatingText,
  };
})(window);
