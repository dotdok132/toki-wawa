(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  function bootstrap() {
    const canvas = document.getElementById('game-canvas');
    const engine = Runecaster.Engine;
    const renderer = new Runecaster.Renderer(canvas);
    const ui = new Runecaster.UI(engine);
    const touchControls = Runecaster.TouchControls
      ? new Runecaster.TouchControls(engine, renderer, ui, canvas)
      : null;

    ui.init();
    if (touchControls) {
      touchControls.init();
      ui.onStateSynced = () => {
        touchControls.syncVisibility();
        touchControls.updateLayoutMetrics();
      };
      engine.onTypingChange = () => {
        touchControls.syncVisibility();
      };
    }

    engine.onStateChange = (state) => ui.syncState(state);
    engine.onRequestFocusInput = () => ui.focusInput();
    engine.onRequestBlurInput = () => ui.blurInput();
    engine.onSlotFlash = (idx) => ui.flashSlot(idx);

    if (Runecaster.Net) {
      Runecaster.Net.onStatusChange = (status, msg) => ui.updateMpStatus(status, msg);
      Runecaster.Net.onMessage = (msg) => engine.handleNetMessage(msg);
      Runecaster.Net.onConnected = (role, subMode, code) => ui.onMpConnected(role, subMode, code);
      Runecaster.Net.onDisconnected = () => ui.onMpDisconnected();
      Runecaster.Net.onRoomsChange = (rooms) => ui.renderMpRooms(rooms);
      Runecaster.Net.onServerInfo = (info) => ui.renderMpServerInfo(info);
    }

    const updatePointerFromEvent = (e) => {
      const rect = canvas.getBoundingClientRect();
      const rawX = e.clientX - rect.left;
      const rawY = e.clientY - rect.top;
      const tf = renderer.getViewportTransform ? renderer.getViewportTransform(engine) : { scale: 1, offX: 0, offY: 0 };
      engine.pointer.x = (rawX - tf.offX) / (tf.scale || 1);
      engine.pointer.y = (rawY - tf.offY) / (tf.scale || 1);
    };

    function handleResize() {
      const w = global.innerWidth;
      const h = global.innerHeight;
      if (touchControls) touchControls.updateLayoutMetrics();
      engine.resize(w, h);
      renderer.resize(w, h);
    }

    handleResize();
    global.addEventListener('resize', handleResize);

    if (global.location && global.location.search) {
      const params = new URLSearchParams(global.location.search);
      const roomParam = params.get('room');
      if (roomParam) {
        setTimeout(() => ui.openMpModal(roomParam, true), 60);
      }
    }

    global.addEventListener('keydown', (e) => {
      if (e.repeat) {
        if (e.code === 'Tab') e.preventDefault();
        return;
      }
      if (document.activeElement && (document.activeElement.id === 'lex-search' || document.activeElement.id === 'mp-join-input')) {
        if (e.code === 'Tab' || e.code === 'Escape') {
          document.activeElement.blur();
          engine.handleKeyDown(e);
        }
        return;
      }
      engine.handleKeyDown(e);
    });

    global.addEventListener('keyup', (e) => {
      engine.handleKeyUp(e);
    });

    canvas.addEventListener('mousemove', (e) => {
      if (touchControls && touchControls.shouldIgnoreMouseEvent()) return;
      updatePointerFromEvent(e);
    });

    canvas.addEventListener('mousedown', (e) => {
      if (touchControls && touchControls.shouldIgnoreMouseEvent()) return;
      Runecaster.Audio.init();
      updatePointerFromEvent(e);

      if (engine.state !== 'playing') return;

      if (e.button === 2) {
        engine.pointer.rmbDown = true;
        if (engine.player && !(engine.mp && engine.mp.active && engine.mp.role === 'guest')) {
          engine.player.targetX = engine.pointer.x;
          engine.player.targetY = engine.pointer.y;
          engine.player.hasMoveTarget = true;
        }
      } else if (e.button === 0) {
        if (engine.isTyping) {
          ui.blurInput();
          engine.setTyping(false);
        }
        engine.pointer.lmbDown = true;
        engine.castActiveSlot();
      }
    });

    global.addEventListener('mouseup', (e) => {
      if (e.button === 2) engine.pointer.rmbDown = false;
      if (e.button === 0) engine.pointer.lmbDown = false;
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    global.addEventListener('blur', () => {
      engine.pointer.rmbDown = false;
      engine.pointer.lmbDown = false;
      engine.moveKeys = { up: false, down: false, left: false, right: false };
      if (engine.moveVec) {
        engine.moveVec.x = 0;
        engine.moveVec.y = 0;
      }
      if (touchControls) touchControls.reset();
      engine.setTyping(false);
      ui.blurInput();
      if (engine.state === 'playing' && !(engine.mp && engine.mp.active)) {
        engine.state = 'paused';
        ui.syncState('paused');
      }
    });

    let lastTime = performance.now();
    function loop(now) {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      if (touchControls) touchControls.syncContinuousAim();
      engine.update(rawDt);
      renderer.render(engine);
      if (engine.state === 'playing') {
        ui.updateHUD();
      }

      global.requestAnimationFrame(loop);
    }

    global.requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
