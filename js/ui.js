(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  class GameUI {
    constructor(engine) {
      this.engine = engine;
      this.els = {};
      this.lastTagCount = 0;
      this.slotFlashTimers = {};
    }

    init() {
      const $ = (id) => document.getElementById(id);
      this.els = {
        hpFill: $('hp-fill'),
        hpText: $('hp-text'),
        manaFill: $('mana-fill'),
        manaText: $('mana-text'),
        wave: $('hud-wave'),
        btnMute: $('btn-mute'),
        btnGrimoire: $('btn-grimoire'),
        btnPause: $('btn-pause'),
        bossBar: $('boss-bar'),
        bossName: $('boss-name'),
        bossHpFill: $('boss-hp-fill'),
        sandboxPanel: $('sandbox-panel'),
        sbInstantBtn: $('sb-instant'),
        waveBanner: $('wave-banner'),
        spellInput: $('spell-input'),
        btnCraft: $('btn-craft'),
        liveTags: $('live-tags'),
        liveSuggest: $('live-suggest'),
        liveStats: $('live-stats'),
        deck: $('crafting-deck'),
        modalMenu: $('modal-menu'),
        modalMp: $('modal-mp'),
        modalGrimoire: $('modal-grimoire'),
        modalPause: $('modal-pause'),
        modalGameover: $('modal-gameover'),
        hudMpPill: $('hud-mp-pill'),
        hudMpK: $('hud-mp-k'),
        hudMpV: $('hud-mp-v'),
        btnPauseLeaveMp: $('btn-pause-leave-mp'),
        mpModeCoop: $('mp-mode-coop'),
        mpModePvp: $('mp-mode-pvp'),
        mpRoomCode: $('mp-room-code'),
        btnMpCopy: $('btn-mp-copy'),
        btnMpTestTab: $('btn-mp-test-tab'),
        mpJoinInput: $('mp-join-input'),
        mpStatus: $('mp-status'),
        lexSearch: $('lex-search'),
        lexWords: $('lex-words'),
        lexReactions: $('lex-reactions'),
        lexCompounds: $('lex-compounds'),
        lexExamples: $('lex-examples'),
        goWave: $('go-wave'),
        goCrafted: $('go-crafted'),
        goCast: $('go-cast'),
      };

      this._populateLexicon('');
      this._bindEvents();
      this.syncState('menu');
    }

    _bindEvents() {
      const e = this.engine;
      const bindClick = (id, fn) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('click', (ev) => {
          ev.currentTarget.blur();
          Runecaster.Audio.init();
          fn(ev);
        });
      };

      bindClick('btn-start-arena', () => e.startGame('arena'));
      bindClick('btn-start-sandbox', () => e.startGame('sandbox'));
      bindClick('btn-open-mp', () => this.openMpModal(''));
      bindClick('btn-mp-back', () => {
        if (Runecaster.Net) Runecaster.Net.disconnect(true);
        e.state = 'menu';
        this.syncState('menu');
      });
      bindClick('mp-mode-coop', () => {
        this.mpSelectedMode = 'coop';
        if (this.els.mpModeCoop) this.els.mpModeCoop.classList.add('active');
        if (this.els.mpModePvp) this.els.mpModePvp.classList.remove('active');
      });
      bindClick('mp-mode-pvp', () => {
        this.mpSelectedMode = 'pvp';
        if (this.els.mpModePvp) this.els.mpModePvp.classList.add('active');
        if (this.els.mpModeCoop) this.els.mpModeCoop.classList.remove('active');
      });
      bindClick('btn-mp-host', () => {
        if (!Runecaster.Net) return;
        const code = Runecaster.Net.hostRoom(this.mpSelectedMode || 'coop');
        if (this.els.mpRoomCode) this.els.mpRoomCode.textContent = code;
        if (this.els.btnMpCopy) this.els.btnMpCopy.classList.remove('hidden');
        if (this.els.btnMpTestTab) this.els.btnMpTestTab.classList.remove('hidden');
      });
      bindClick('btn-mp-copy', () => {
        if (!Runecaster.Net) return;
        const url = Runecaster.Net.getInviteUrl() || Runecaster.Net.code;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).catch(() => {});
        }
        this.updateMpStatus('waiting', `Ссылка скопирована! Код комнаты: ${Runecaster.Net.code}`);
      });
      bindClick('btn-mp-test-tab', () => {
        if (!Runecaster.Net) return;
        const url = Runecaster.Net.getInviteUrl();
        if (url && typeof window.open === 'function') window.open(url, '_blank');
      });
      bindClick('btn-mp-join', () => {
        if (!Runecaster.Net) return;
        const code = this.els.mpJoinInput ? this.els.mpJoinInput.value : '';
        Runecaster.Net.joinRoom(code);
      });
      if (this.els.mpJoinInput) {
        this.els.mpJoinInput.addEventListener('keydown', (ev) => {
          if (ev.code === 'Enter' && Runecaster.Net) {
            ev.preventDefault();
            Runecaster.Net.joinRoom(this.els.mpJoinInput.value);
          }
        });
      }
      bindClick('btn-menu-grimoire', () => {
        e.prevStateBeforeGrimoire = 'menu';
        e.state = 'grimoire';
        this.syncState('grimoire');
      });
      bindClick('btn-close-grimoire', () => {
        e.state = e.prevStateBeforeGrimoire || 'playing';
        this.syncState(e.state);
      });
      bindClick('btn-resume', () => {
        e.state = 'playing';
        this.syncState('playing');
      });
      bindClick('btn-pause-grimoire', () => {
        e.prevStateBeforeGrimoire = 'paused';
        e.state = 'grimoire';
        this.syncState('grimoire');
      });
      bindClick('btn-pause-restart', () => {
        if (e.mp && e.mp.active) e.restartMultiplayerMatch();
        else e.startGame(e.mode);
      });
      bindClick('btn-pause-leave-mp', () => e.leaveMultiplayer());
      bindClick('btn-pause-menu', () => {
        if (e.mp && e.mp.active) e.leaveMultiplayer();
        else {
          e.state = 'menu';
          this.syncState('menu');
        }
      });
      bindClick('btn-go-retry', () => {
        if (e.mp && e.mp.active) e.restartMultiplayerMatch();
        else e.startGame(e.mode);
      });
      bindClick('btn-go-menu', () => {
        if (e.mp && e.mp.active) e.leaveMultiplayer();
        else {
          e.state = 'menu';
          this.syncState('menu');
        }
      });

      bindClick('btn-mute', () => {
        const muted = Runecaster.Audio.toggleMute();
        this.els.btnMute.textContent = muted ? '🔇 Звук [M]' : '🔊 Звук [M]';
      });
      bindClick('btn-grimoire', () => {
        if (e.state === 'playing' || e.state === 'paused') {
          e.prevStateBeforeGrimoire = e.state;
          e.state = 'grimoire';
          this.syncState('grimoire');
        }
      });
      bindClick('btn-pause', () => {
        if (e.state === 'playing') {
          e.state = 'paused';
          this.syncState('paused');
        } else if (e.state === 'paused') {
          e.state = 'playing';
          this.syncState('playing');
        }
      });

      bindClick('sb-pack', () => e.sandboxSpawnPack('pack'));
      bindClick('sb-wardens', () => e.sandboxSpawnPack('wardens'));
      bindClick('sb-golem', () => e.sandboxSpawnPack('golem'));
      bindClick('sb-boss', () => e.sandboxSpawnPack('boss'));
      bindClick('sb-clear', () => e.sandboxSpawnPack('clear'));
      bindClick('sb-instant', () => {
        e.sandboxInstantBrew = !e.sandboxInstantBrew;
        this.els.sbInstantBtn.textContent = e.sandboxInstantBrew ? '⚡ Заготовка: Мгновенно' : '⏳ Заготовка: Обычная';
      });

      for (let i = 0; i < 4; i++) {
        const card = document.getElementById(`slot-card-${i}`);
        if (card) {
          card.addEventListener('click', (ev) => {
            ev.currentTarget.blur();
            if (e.state !== 'playing') return;
            Runecaster.Audio.init();
            e.castSlot(i);
          });
        }
      }

      if (this.els.lexSearch) {
        this.els.lexSearch.addEventListener('input', () => {
          this._renderWordsGrid(this.els.lexSearch.value);
        });
      }

      const inp = this.els.spellInput;
      if (inp) {
        inp.addEventListener('focus', () => {
          if (e.state === 'playing') {
            Runecaster.Audio.init();
            e.setTyping(true);
            this.lastTagCount = 0;
            this.updateLivePreview();
          }
        });

        inp.addEventListener('blur', () => {
          setTimeout(() => {
            if (document.activeElement !== inp) {
              e.setTyping(false);
            }
          }, 80);
        });

        inp.addEventListener('input', () => {
          const parsed = Runecaster.Spells.parseTokiPona(inp.value);
          const gotNewTag = parsed.tags.length > this.lastTagCount;
          this.lastTagCount = parsed.tags.length;
          Runecaster.Audio.playTypeTick(gotNewTag);
          this.updateLivePreview();
        });

        inp.addEventListener('keydown', (ev) => {
          if (ev.code === 'Enter') {
            ev.preventDefault();
            ev.stopPropagation();
            this._submitInput();
          } else if (ev.code === 'Escape') {
            ev.preventDefault();
            ev.stopPropagation();
            e.setTyping(false);
            inp.blur();
          }
        });
      }

      if (this.els.btnCraft) {
        this.els.btnCraft.addEventListener('click', (ev) => {
          ev.currentTarget.blur();
          Runecaster.Audio.init();
          if (e.state === 'playing') {
            if (!inp.value.trim()) {
              inp.focus();
            } else {
              this._submitInput();
            }
          }
        });
      }
    }

    _submitInput() {
      const inp = this.els.spellInput;
      if (!inp) return;
      const val = inp.value;
      if (!val.trim()) {
        this.engine.setTyping(false);
        inp.blur();
        return;
      }
      const slot = this.engine.submitSpellDescription(val);
      if (slot) {
        inp.value = '';
        this.lastTagCount = 0;
        this.updateLivePreview();
      }
    }

    focusInput() {
      if (this.els.spellInput) this.els.spellInput.focus();
    }

    blurInput() {
      if (this.els.spellInput) this.els.spellInput.blur();
    }

    flashSlot(idx) {
      const el = document.getElementById(`slot-card-${idx}`);
      if (!el) return;
      el.classList.add('slot-flash');
      clearTimeout(this.slotFlashTimers[idx]);
      this.slotFlashTimers[idx] = setTimeout(() => {
        el.classList.remove('slot-flash');
      }, 150);
    }

    updateLivePreview() {
      const inp = this.els.spellInput;
      if (!inp || !this.els.liveTags || !this.els.liveStats) return;
      const raw = inp.value;
      const trimmed = raw.trim();

      // Autocomplete suggestions for current partial word + user-defined macros
      if (this.els.liveSuggest) {
        const trailingMatch = raw.match(/([a-zA-Z0-9_-]+)$/);
        const partial = trailingMatch ? trailingMatch[1].toLowerCase() : '';
        const fnMatches = partial.length >= 1
          ? Object.keys(Runecaster.Spells.USER_FUNCTIONS || {})
              .filter((fn) => fn.startsWith(partial))
              .map((fn) => ({ word: fn, ru: `функция: ${Runecaster.Spells.USER_FUNCTIONS[fn]}` }))
          : [];
        const wordSuggestions = partial.length >= 1 ? Runecaster.Spells.suggestWords(partial) : [];
        const suggestions = fnMatches.concat(wordSuggestions).slice(0, 6);
        const exactFn = Runecaster.Spells.USER_FUNCTIONS && Runecaster.Spells.USER_FUNCTIONS[partial];
        if (suggestions.length > 0 && !Runecaster.Spells.TOKI_LEXICON[partial] && !exactFn) {
          this.els.liveSuggest.innerHTML = suggestions
            .map(
              (s) => `<button type="button" class="suggest-chip" data-suggest="${s.word}"><strong>${s.word}</strong> <span>${s.ru}</span></button>`
            )
            .join('');
          this.els.liveSuggest.querySelectorAll('[data-suggest]').forEach((btn) => {
            btn.addEventListener('mousedown', (ev) => {
              ev.preventDefault();
              const chosen = btn.getAttribute('data-suggest');
              inp.value = raw.replace(/([a-zA-Z0-9_-]+)$/, chosen + ' ');
              inp.focus();
              this.updateLivePreview();
            });
          });
        } else {
          this.els.liveSuggest.innerHTML = '';
        }
      }

      if (!trimmed) {
        if (this.els.deck) this.els.deck.classList.remove('danger-preview');
        this.els.liveTags.innerHTML = '<span class="tag-hint">toki pona: 1-е слово = форма, дальше = свойства (sike seli suli · lupa pimeja · tawa ala)</span>';
        this.els.liveStats.textContent = '';
        return;
      }

      const preview = Runecaster.Spells.compileSpell(trimmed);
      const isMajorErr = preview.valid && preview.backfire && preview.backfire.severity === 'major';
      const isDanger = !preview.valid || preview.selfHarm || isMajorErr;
      if (this.els.deck) this.els.deck.classList.toggle('danger-preview', Boolean(isDanger));

      if (!preview.valid) {
        const badList = preview.unknownWords && preview.unknownWords.length ? preview.unknownWords.join(', ') : trimmed;
        this.els.liveTags.innerHTML = `<span class="tag-danger">☠ Неизвестно (${badList}) — Enter = ОТДАЧА ПО СЕБЕ!</span>`;
        this.els.liveStats.textContent = '☠ СРЫВ: -18 HP';
        return;
      }

      let chips = preview.tags
        .map((t) => {
          if (t.role === 'step') {
            return '<span class="step-sep">➜</span>';
          }
          const badge = t.role === 'head'
            ? '<em class="head-badge">ОСН</em>'
            : t.role === 'compound'
              ? '<em class="compound-badge">СОЧ</em>'
              : t.role === 'pi_group'
                ? '<em class="pi-badge">PI</em>'
                : '';
          return `<span class="tag-chip" style="border-color:${t.color};color:${t.color}">${t.svg}${badge}<strong>${t.word}</strong> <small>${t.ru}</small></span>`;
        })
        .join('');

      if (preview.fusionReaction) {
        chips += `<span class="tag-fusion" style="border-color:${preview.fusionReaction.accent};color:${preview.fusionReaction.accent}">✦ СЛИЯНИЕ: ${preview.fusionReaction.name}</span>`;
      }

      if (preview.selfHarm) {
        chips += `<span class="tag-danger">☠ ФРЕНДЛИ ФАЕР: ${preview.selfHarmReason}</span>`;
      }
      if (isMajorErr) {
        chips += `<span class="tag-danger">☠ ОШИБКА: ${preview.backfire.reasons[0]} → ФРЕНДЛИ ФАЕР!</span>`;
      } else if (preview.backfire && preview.backfire.severity === 'minor') {
        chips += `<span class="tag-warn">⚠ ${preview.backfire.reasons[0]} (отдача)</span>`;
      }

      this.els.liveTags.innerHTML = chips;
      const stepWord = preview.stepCount % 10 === 1 && preview.stepCount % 100 !== 11
        ? 'шаг'
        : preview.stepCount % 10 >= 2 && preview.stepCount % 10 <= 4 && (preview.stepCount % 100 < 10 || preview.stepCount % 100 >= 20)
          ? 'шага'
          : 'шагов';
      const stepLabel = preview.stepCount > 1 ? ` · ${preview.stepCount} ${stepWord}` : '';
      const isGlobal = (preview.steps && preview.steps.some((st) => st.modifiers && st.modifiers.global)) || (preview.modifiers && preview.modifiers.global);
      const globalLabel = isGlobal ? ' · ВСЯ АРЕНА' : '';
      const dangerLabel = preview.selfHarm ? ' · ☠ ПО СЕБЕ' : isMajorErr ? ' · ☠ СРЫВ' : '';
      if (preview.isDefineOnly) {
        this.els.liveStats.textContent = `Функция «${preview.fnName}» · Enter сохранит без траты слота`;
      } else if (preview.kind === 'mutate' && preview.stepCount === 1) {
        this.els.liveStats.textContent = `Мутация (${preview.selector ? preview.selector.label : 'ni'}) · ${preview.brewTime.toFixed(1)}с · ${preview.manaCost}м${dangerLabel}`;
      } else if (preview.kind === 'hook' && preview.stepCount === 1) {
        this.els.liveStats.textContent = `Хук (${preview.event}) · ${preview.brewTime.toFixed(1)}с · ${preview.manaCost}м${dangerLabel}`;
      } else {
        this.els.liveStats.textContent = `Урон ${preview.damage} · ${preview.brewTime.toFixed(1)}с · ${preview.charges} зар. · ${preview.manaCost}м${stepLabel}${globalLabel}${dangerLabel}`;
      }
    }

    _renderWordsGrid(query) {
      if (!this.els.lexWords) return;
      const { TOKI_LEXICON, TOKI_WORDS, getGlyphSvg } = Runecaster.Spells;
      const q = String(query || '').toLowerCase().trim();

      const filtered = TOKI_WORDS.filter((w) => {
        if (!q) return true;
        const entry = TOKI_LEXICON[w];
        return (
          w.includes(q) ||
          entry.ru.toLowerCase().includes(q) ||
          entry.head.note.toLowerCase().includes(q) ||
          (entry.mod.note && entry.mod.note.toLowerCase().includes(q))
        );
      });

      this.els.lexWords.innerHTML = filtered
        .map((w) => {
          const e = TOKI_LEXICON[w];
          return `
            <div class="lex-word-card cat-${e.cat}">
              <div class="lex-word-top">
                <span class="lex-glyph">${getGlyphSvg(w)}</span>
                <strong class="lex-toki">${w}</strong>
                <span class="lex-ru">${e.ru}</span>
              </div>
              <div class="lex-roles">
                <div><span>Основа:</span> ${e.head.note}</div>
                <div><span>Модиф:</span> ${e.mod.note || '—'}</div>
              </div>
            </div>`;
        })
        .join('');

      this._renderCompoundsGrid(q);
    }

    _renderCompoundsGrid(q) {
      if (!this.els.lexCompounds) return;
      const { COMPOUND_LIST } = Runecaster.Spells;
      const list = (COMPOUND_LIST || []).filter((c) => {
        if (!q) return true;
        return c.key.includes(q) || c.name.toLowerCase().includes(q) || c.els.some((el) => el.includes(q));
      });
      this.els.lexCompounds.innerHTML = list
        .map((c) => `<button type="button" class="example-btn" data-example="${c.key}"><strong>${c.key}</strong> — <span>${c.name}</span></button>`)
        .join('');
      this.els.lexCompounds.querySelectorAll('[data-example]').forEach((btn) => {
        btn.addEventListener('click', () => this._applyExamplePhrase(btn.getAttribute('data-example')));
      });
    }

    _applyExamplePhrase(txt) {
      this.engine.state = 'playing';
      this.syncState('playing');
      if (this.engine.mode === 'sandbox') {
        this.engine.submitSpellDescription(txt);
        if (this.els.spellInput) {
          this.els.spellInput.value = '';
          this.updateLivePreview();
        }
      } else if (this.els.spellInput) {
        this.els.spellInput.value = txt;
        this.engine.setTyping(true);
        this.updateLivePreview();
        this.els.spellInput.focus();
        const len = txt.length;
        if (typeof this.els.spellInput.setSelectionRange === 'function') {
          this.els.spellInput.setSelectionRange(len, len);
        }
      }
    }

    _populateLexicon(query) {
      const { REACTIONS, EXAMPLE_SPELLS } = Runecaster.Spells;
      this._renderWordsGrid(query);

      if (this.els.lexReactions) {
        this.els.lexReactions.innerHTML = Object.values(REACTIONS)
          .map(
            (r) => `
            <div class="lex-item" style="border-left-color:${r.accent}">
              <strong style="color:${r.accent}">${r.name}</strong>
              <span>${r.desc}</span>
            </div>`
          )
          .join('');
      }

      if (this.els.lexExamples) {
        this.els.lexExamples.innerHTML = EXAMPLE_SPELLS.map(
          (ex) => `<button type="button" class="example-btn" data-example="${ex.toki}"><strong>${ex.toki}</strong> — <span>${ex.ru}</span></button>`
        ).join('');

        this.els.lexExamples.querySelectorAll('[data-example]').forEach((btn) => {
          btn.addEventListener('click', () => this._applyExamplePhrase(btn.getAttribute('data-example')));
        });
      }
    }

    openMpModal(prefillCode = '') {
      this.mpSelectedMode = this.mpSelectedMode || 'coop';
      if (this.els.mpRoomCode) this.els.mpRoomCode.textContent = '-----';
      if (this.els.btnMpCopy) this.els.btnMpCopy.classList.add('hidden');
      if (this.els.btnMpTestTab) this.els.btnMpTestTab.classList.add('hidden');
      if (this.els.mpJoinInput) {
        this.els.mpJoinInput.value = String(prefillCode || '').toUpperCase();
      }
      this.updateMpStatus('idle', prefillCode ? 'Нажмите «Войти в комнату» для подключения.' : '');
      this.engine.state = 'mp_lobby';
      this.syncState('mp_lobby');
    }

    updateMpStatus(status, msg = '') {
      if (!this.els.mpStatus) return;
      const labels = {
        idle: 'Выберите режим и создайте комнату или введите код.',
        creating: 'Создание комнаты…',
        waiting: `Ожидание второго игрока… Код: ${Runecaster.Net ? Runecaster.Net.code : ''}`,
        connecting: 'Подключение к комнате…',
        connected: 'Подключено! Запуск игры…',
        disconnected: 'Соединение разорвано.',
        error: 'Ошибка подключения.',
      };
      this.els.mpStatus.textContent = msg || labels[status] || '';
      this.els.mpStatus.classList.toggle('error', status === 'error' || status === 'disconnected');
    }

    onMpConnected(role, subMode, code) {
      this.engine.startMultiplayer(role, subMode, code);
      this.syncState('playing');
    }

    onMpDisconnected() {
      if (this.engine.mp && this.engine.mp.active) {
        this.engine.leaveMultiplayer();
        this.openMpModal('');
        this.updateMpStatus('disconnected', 'Второй игрок отключился.');
      } else {
        this.updateMpStatus('disconnected', 'Соединение разорвано.');
      }
    }

    syncState(state) {
      const e = this.engine;
      const setModal = (el, open) => {
        if (el) el.classList.toggle('hidden', !open);
      };

      setModal(this.els.modalMenu, state === 'menu');
      setModal(this.els.modalMp, state === 'mp_lobby');
      setModal(this.els.modalGrimoire, state === 'grimoire');
      setModal(this.els.modalPause, state === 'paused');
      setModal(this.els.modalGameover, state === 'gameover');

      if (this.els.btnPauseLeaveMp) {
        this.els.btnPauseLeaveMp.classList.toggle('hidden', !(e.mp && e.mp.active));
      }
      if (this.els.hudMpPill) {
        this.els.hudMpPill.classList.toggle('hidden', !(e.mp && e.mp.active && state === 'playing'));
      }

      if (state === 'grimoire' && this.els.lexSearch) {
        setTimeout(() => this.els.lexSearch.focus(), 30);
      }

      if (state === 'gameover') {
        this.els.goWave.textContent = e.wave;
        this.els.goCrafted.textContent = e.scrollsCrafted;
        this.els.goCast.textContent = e.spellsCast;
      }

      if (this.els.sandboxPanel) {
        this.els.sandboxPanel.classList.toggle('hidden', !(e.mode === 'sandbox' && state === 'playing'));
      }
    }

    updateHUD() {
      const e = this.engine;
      const p = e.player;
      if (!p) return;

      this.els.hpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
      this.els.hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;

      const infMana = e.mode === 'sandbox';
      this.els.manaFill.style.width = infMana ? '100%' : `${Math.max(0, (p.mana / p.maxMana) * 100)}%`;
      this.els.manaText.textContent = infMana ? '∞' : `${Math.floor(p.mana)} / ${p.maxMana}`;

      if (e.mp && e.mp.active) {
        this.els.wave.textContent = e.mp.subMode === 'pvp' ? 'Дуэль PvP' : `Кооп · ${e.wave}`;
        if (this.els.hudMpPill && this.els.hudMpK && this.els.hudMpV) {
          this.els.hudMpPill.classList.remove('hidden');
          if (e.mp.subMode === 'pvp') {
            this.els.hudMpK.textContent = 'Счёт PvP';
            this.els.hudMpV.textContent = `${e.mp.scores.p1} : ${e.mp.scores.p2}`;
          } else {
            const ally = e.remotePlayer;
            this.els.hudMpK.textContent = 'Союзник';
            this.els.hudMpV.textContent = ally ? (ally.downed ? 'ПАЛ' : `${Math.ceil(ally.hp)} HP`) : '-';
          }
        }
      } else {
        this.els.wave.textContent = e.mode === 'sandbox' ? 'Полигон' : `${e.wave}`;
        if (this.els.hudMpPill) this.els.hudMpPill.classList.add('hidden');
      }

      if (this.els.deck) {
        this.els.deck.classList.toggle('typing-focus', e.isTyping);
      }

      if (this.els.waveBanner) {
        const isWaveMode = e.mode === 'arena' || (e.mp && e.mp.active && e.mp.subMode === 'coop');
        const showBanner = isWaveMode && e.waveDirector.waveBannerTimer > 0 && e.state === 'playing';
        this.els.waveBanner.classList.toggle('hidden', !showBanner);
        if (showBanner) {
          this.els.waveBanner.textContent = e.wave % 3 === 0 ? `ВОЛНА ${e.wave} — БОСС!` : `ВОЛНА ${e.wave}`;
        }
      }

      const boss = e.enemies.find((en) => en.isBoss);
      if (this.els.bossBar) {
        this.els.bossBar.classList.toggle('hidden', !boss || e.state !== 'playing');
        if (boss) {
          this.els.bossName.textContent = boss.name;
          this.els.bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
        }
      }

      for (let i = 0; i < 4; i++) {
        const slot = p.slots[i];
        const card = document.getElementById(`slot-card-${i}`);
        const nameEl = document.getElementById(`slot-name-${i}`);
        const metaEl = document.getElementById(`slot-meta-${i}`);
        const barEl = document.getElementById(`slot-bar-${i}`);
        if (!card || !nameEl || !metaEl || !barEl) continue;

        card.classList.toggle('active-slot', p.activeSlot === i);

        if (slot.status === 'empty') {
          card.style.borderColor = 'rgba(148, 163, 184, 0.25)';
          nameEl.textContent = 'lipu ala (пусто)';
          nameEl.style.color = '#64748b';
          metaEl.textContent = 'Enter → toki pona';
          barEl.style.width = '0%';
        } else if (slot.status === 'brewing') {
          card.style.borderColor = slot.spell.color;
          nameEl.textContent = slot.spell.displayName;
          nameEl.style.color = slot.spell.color;
          const left = Math.max(0, slot.brewTime - slot.brewProgress);
          metaEl.textContent = `Заготовка: ${left.toFixed(1)}с`;
          barEl.style.background = slot.spell.color;
          barEl.style.width = `${Math.min(100, (slot.brewProgress / slot.brewTime) * 100)}%`;
        } else {
          const slotMajor = slot.spell.backfire && slot.spell.backfire.severity === 'major';
          const slotDanger = slot.spell.selfHarm || slotMajor;
          const borderCol = slotDanger ? '#f43f5e' : slot.spell.color;
          card.style.borderColor = borderCol;
          nameEl.textContent = slot.spell.displayName;
          nameEl.style.color = borderCol;
          const dangerTag = slot.spell.selfHarm ? ' · ☠ ФРЕНДЛИ ФАЕР' : slotMajor ? ' · ☠ СРЫВ' : '';
          metaEl.textContent = `${slot.charges}/${slot.maxCharges} зар. · ${slot.spell.manaCost}м${dangerTag}`;
          barEl.style.background = borderCol;
          barEl.style.width = '100%';
        }
      }
    }
  }

  Runecaster.UI = GameUI;
})(window);
