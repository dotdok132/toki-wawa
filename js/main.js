(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  function bootstrap() {
    const canvas = document.getElementById('game-canvas');
    const engine = Runecaster.Engine;
    const renderer = new Runecaster.Renderer(canvas);
    const ui = new Runecaster.UI(engine);

    ui.init();

    engine.onStateChange = (state) => ui.syncState(state);
    engine.onRequestFocusInput = () => ui.focusInput();
    engine.onRequestBlurInput = () => ui.blurInput();
    engine.onSlotFlash = (idx) => ui.flashSlot(idx);

    function handleResize() {
      const w = global.innerWidth;
      const h = global.innerHeight;
      engine.resize(w, h);
      renderer.resize(w, h);
    }

    handleResize();
    global.addEventListener('resize', handleResize);

    global.addEventListener('keydown', (e) => {
      if (e.repeat) {
        if (e.code === 'Tab') e.preventDefault();
        return;
      }
      if (document.activeElement && document.activeElement.id === 'lex-search') {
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
      const rect = canvas.getBoundingClientRect();
      engine.pointer.x = e.clientX - rect.left;
      engine.pointer.y = e.clientY - rect.top;
    });

    canvas.addEventListener('mousedown', (e) => {
      Runecaster.Audio.init();
      const rect = canvas.getBoundingClientRect();
      engine.pointer.x = e.clientX - rect.left;
      engine.pointer.y = e.clientY - rect.top;

      if (engine.state !== 'playing') return;

      if (e.button === 2) {
        engine.pointer.rmbDown = true;
        if (engine.player) {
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
      engine.setTyping(false);
      ui.blurInput();
      if (engine.state === 'playing') {
        engine.state = 'paused';
        ui.syncState('paused');
      }
    });

    let lastTime = performance.now();
    function loop(now) {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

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
