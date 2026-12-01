(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  class GameUI {
    constructor(engine) {
      this.engine = engine;
      this.els = {};
      this.slotEls = [];
      this._hudCache = {};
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
        mpServerAddr: $('mp-server-addr'),
        mpRoomsList: $('mp-rooms-list'),
        mpRoomCode: $('mp-room-code'),
        btnMpCopy: $('btn-mp-copy'),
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

      this.slotEls = [];
      for (let i = 0; i < 4; i++) {
        this.slotEls.push({
          card: $(`slot-card-${i}`),
          nameEl: $(`slot-name-${i}`),
          metaEl: $(`slot-meta-${i}`),
          barEl: $(`slot-bar-${i}`),
        });
      }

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
        Runecaster.Net.hostRoom(this.mpSelectedMode || 'coop');
      });
      bindClick('btn-mp-copy', () => {
        if (!Runecaster.Net) return;
        const url = Runecaster.Net.getInviteUrl() || Runecaster.Net.code;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).catch(() => {});
        }
        this.updateMpStatus('waiting', `Ссылка скопирована (${url})! Код: ${Runecaster.Net.code}`);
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
        const isTouch = document.body.classList.contains('touch-mode');
        this.els.btnMute.textContent = isTouch ? (muted ? '🔇' : '🔊') : (muted ? '🔇 Звук [M]' : '🔊 Звук [M]');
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
            const isTouchMode = document.body.classList.contains('touch-mode');
            if (isTouchMode && e.player && e.player.activeSlot !== i) {
              if (Runecaster.Haptics) Runecaster.Haptics.pulse(10);
              const slot = e.player.slots[i];
              if (slot && slot.status === 'empty') {
                e.selectSlot(i);
                this.focusInput();
              } else {
                e.selectSlot(i);
              }
            } else {
              if (isTouchMode && Runecaster.Haptics) Runecaster.Haptics.pulse(16);
              e.castSlot(i);
            }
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
          const parsed = Runecaster.Spells.parseTokiPona(inp.value, this._getLocalUserFunctions());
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
        if (Runecaster.Haptics) Runecaster.Haptics.pulse(20);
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

    _getLocalUserFunctions() {
      return (this.engine && this.engine.player && this.engine.player.userFunctions) ||
        (Runecaster.Spells && Runecaster.Spells.USER_FUNCTIONS) ||
        {};
    }

    updateLivePreview() {
      const inp = this.els.spellInput;
      if (!inp || !this.els.liveTags || !this.els.liveStats) return;
      const raw = inp.value;
      const trimmed = raw.trim();
      const userFns = this._getLocalUserFunctions();

      // Autocomplete suggestions for current partial word + user-defined macros
      if (this.els.liveSuggest) {
        const trailingMatch = raw.match(/([a-zA-Z0-9_-]+)$/);
        const partial = trailingMatch ? trailingMatch[1].toLowerCase() : '';
        const fnMatches = partial.length >= 1
          ? Object.keys(userFns)
              .filter((fn) => fn.startsWith(partial))
              .map((fn) => ({ word: fn, ru: `функция: ${userFns[fn]}` }))
          : [];
        const wordSuggestions = partial.length >= 1 ? Runecaster.Spells.suggestWords(partial) : [];
        const suggestions = fnMatches.concat(wordSuggestions).slice(0, 6);
        const exactFn = userFns[partial];
        if (suggestions.length > 0 && !Runecaster.Spells.TOKI_LEXICON[partial] && !exactFn) {
          this.els.liveSuggest.innerHTML = suggestions
            .map(
              (s) => `<button type="button" class="suggest-chip" data-suggest="${s.word}"><strong>${s.word}</strong> <span>${s.ru}</span></button>`
            )
            .join('');
          this.els.liveSuggest.querySelectorAll('[data-suggest]').forEach((btn) => {
            btn.addEventListener('pointerdown', (ev) => {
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

      const preview = Runecaster.Spells.compileSpell(trimmed, userFns);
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

    openMpModal(prefillCode = '', autoJoin = false) {
      this.mpSelectedMode = this.mpSelectedMode || 'coop';
      if (this.els.mpRoomCode) this.els.mpRoomCode.textContent = '-----';
      if (this.els.btnMpCopy) this.els.btnMpCopy.classList.add('hidden');
      if (this.els.mpJoinInput) {
        this.els.mpJoinInput.value = String(prefillCode || '').toUpperCase();
      }
      this.updateMpStatus('idle', prefillCode ? 'Подключение к комнате…' : '');
      this.engine.state = 'mp_lobby';
      this.syncState('mp_lobby');

      if (Runecaster.Net) {
        Runecaster.Net.connectLobby();
        if (Runecaster.Net.serverInfo) this.renderMpServerInfo(Runecaster.Net.serverInfo);
        this.renderMpRooms(Runecaster.Net.rooms || []);
        if (autoJoin && prefillCode) {
          Runecaster.Net.joinRoom(prefillCode);
        }
      }
    }

    renderMpServerInfo(info) {
      if (!this.els.mpServerAddr) return;
      if (!info || !Array.isArray(info.addresses) || info.addresses.length === 0) {
        this.els.mpServerAddr.textContent = `Порт сервера: ${info && info.port ? info.port : 7777} (TCP)`;
        return;
      }
      const porthole = info.addresses.find((a) => a.isPorthole);
      const preferred = porthole || info.addresses[0];
      const label = porthole ? 'Porthole Virtual LAN' : 'LAN адрес';
      this.els.mpServerAddr.innerHTML = '';
      this.els.mpServerAddr.appendChild(document.createTextNode(`${label}: `));
      const strong = document.createElement('strong');
      strong.textContent = preferred.url;
      this.els.mpServerAddr.appendChild(strong);
      this.els.mpServerAddr.appendChild(document.createTextNode(` · TCP порт ${info.port}`));
    }

    renderMpRooms(rooms) {
      const box = this.els.mpRoomsList;
      if (!box) return;
      const list = Array.isArray(rooms) ? rooms : [];
      box.innerHTML = '';
      if (list.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'mp-rooms-empty';
        empty.textContent = 'Нет открытых комнат';
        box.appendChild(empty);
        return;
      }

      const myCode = Runecaster.Net ? Runecaster.Net.code : '';
      for (const r of list) {
        const row = document.createElement('div');
        row.className = 'mp-room-row';

        const meta = document.createElement('div');
        meta.className = 'mp-room-meta';
        const modeIcon = r.subMode === 'pvp' ? '⚔️ PvP' : '🛡 Кооп';
        const codeEl = document.createElement('strong');
        codeEl.textContent = r.code;
        meta.appendChild(codeEl);
        meta.appendChild(document.createTextNode(` ${modeIcon}`));
        row.appendChild(meta);

        if (myCode && r.code === myCode) {
          const own = document.createElement('span');
          own.className = 'mp-rooms-empty';
          own.textContent = '(Ваша комната)';
          row.appendChild(own);
        } else {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn-secondary mp-room-join-btn';
          btn.textContent = 'Войти';
          btn.addEventListener('click', () => {
            Runecaster.Audio.init();
            if (Runecaster.Net) Runecaster.Net.joinRoom(r.code);
          });
          row.appendChild(btn);
        }
        box.appendChild(row);
      }
    }

    updateMpStatus(status, msg = '') {
      const code = Runecaster.Net ? Runecaster.Net.code : '';
      if (this.els.mpRoomCode) {
        this.els.mpRoomCode.textContent = status === 'waiting' && code ? code : '-----';
      }
      if (this.els.btnMpCopy) {
        this.els.btnMpCopy.classList.toggle('hidden', !(status === 'waiting' && code));
      }

      if (!this.els.mpStatus) return;
      const labels = {
        idle: 'Выберите режим и создайте комнату или выберите открытую.',
        creating: 'Создание комнаты…',
        waiting: `Ожидание второго игрока… Код: ${code}`,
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

      if (state === 'grimoire' && this.els.lexSearch && !document.body.classList.contains('touch-mode')) {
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

      if (this.onStateSynced) {
        this.onStateSynced(state);
      }
    }

    _setText(key, el, val) {
      if (!el || this._hudCache[key] === val) return;
      this._hudCache[key] = val;
      el.textContent = val;
    }

    _setStyle(key, el, prop, val) {
      if (!el || this._hudCache[key] === val) return;
      this._hudCache[key] = val;
      el.style[prop] = val;
    }

    _setClass(key, el, cls, on) {
      const flag = Boolean(on);
      if (!el || this._hudCache[key] === flag) return;
      this._hudCache[key] = flag;
      el.classList.toggle(cls, flag);
    }

    updateHUD() {
      const e = this.engine;
      const p = e.player;
      if (!p) return;

      const hpPct = `${Math.round(Math.max(0, (p.hp / p.maxHp) * 100) * 2) / 2}%`;
      this._setStyle('hpW', this.els.hpFill, 'width', hpPct);
      this._setText('hpT', this.els.hpText, `${Math.ceil(p.hp)} / ${p.maxHp}`);

      const infMana = e.mode === 'sandbox';
      const manaPct = infMana ? '100%' : `${Math.round(Math.max(0, (p.mana / p.maxMana) * 100) * 2) / 2}%`;
      this._setStyle('manaW', this.els.manaFill, 'width', manaPct);
      this._setText('manaT', this.els.manaText, infMana ? '∞' : `${Math.floor(p.mana)} / ${p.maxMana}`);

      if (e.mp && e.mp.active) {
        this._setText('wave', this.els.wave, e.mp.subMode === 'pvp' ? 'Дуэль PvP' : `Кооп · ${e.wave}`);
        if (this.els.hudMpPill && this.els.hudMpK && this.els.hudMpV) {
          this._setClass('mpPillHid', this.els.hudMpPill, 'hidden', false);
          if (e.mp.subMode === 'pvp') {
            this._setText('mpK', this.els.hudMpK, 'Счёт PvP');
            this._setText('mpV', this.els.hudMpV, `${e.mp.scores.p1} : ${e.mp.scores.p2}`);
          } else {
            const ally = e.remotePlayer;
            this._setText('mpK', this.els.hudMpK, 'Союзник');
            this._setText('mpV', this.els.hudMpV, ally ? (ally.downed ? 'ПАЛ' : `${Math.ceil(ally.hp)} HP`) : '-');
          }
        }
      } else {
        this._setText('wave', this.els.wave, e.mode === 'sandbox' ? 'Полигон' : `${e.wave}`);
        if (this.els.hudMpPill) this._setClass('mpPillHid', this.els.hudMpPill, 'hidden', true);
      }

      if (this.els.deck) {
        this._setClass('deckType', this.els.deck, 'typing-focus', e.isTyping);
      }

      if (this.els.waveBanner) {
        const isWaveMode = e.mode === 'arena' || (e.mp && e.mp.active && e.mp.subMode === 'coop');
        const showBanner = isWaveMode && e.waveDirector.waveBannerTimer > 0 && e.state === 'playing';
        this._setClass('wBanHid', this.els.waveBanner, 'hidden', !showBanner);
        if (showBanner) {
          this._setText('wBanTxt', this.els.waveBanner, e.wave % 3 === 0 ? `ВОЛНА ${e.wave} — БОСС!` : `ВОЛНА ${e.wave}`);
        }
      }

      let boss = null;
      for (let i = 0; i < e.enemies.length; i++) {
        if (e.enemies[i].isBoss) { boss = e.enemies[i]; break; }
      }
      if (this.els.bossBar) {
        const hideBoss = !boss || e.state !== 'playing';
        this._setClass('bossHid', this.els.bossBar, 'hidden', hideBoss);
        if (!hideBoss) {
          this._setText('bossName', this.els.bossName, boss.name);
          const bossPct = `${Math.round(Math.max(0, (boss.hp / boss.maxHp) * 100) * 2) / 2}%`;
          this._setStyle('bossW', this.els.bossHpFill, 'width', bossPct);
        }
      }

      for (let i = 0; i < 4; i++) {
        const slot = p.slots[i];
        const refs = this.slotEls[i];
        if (!refs || !refs.card || !refs.nameEl || !refs.metaEl || !refs.barEl) continue;
        const { card, nameEl, metaEl, barEl } = refs;

        this._setClass(`sAct${i}`, card, 'active-slot', p.activeSlot === i);

        if (slot.status === 'empty') {
          this._setStyle(`sBd${i}`, card, 'borderColor', 'rgba(148, 163, 184, 0.25)');
          this._setText(`sNm${i}`, nameEl, 'lipu ala (пусто)');
          this._setStyle(`sNc${i}`, nameEl, 'color', '#64748b');
          this._setText(`sMt${i}`, metaEl, 'Enter → toki pona');
          this._setStyle(`sBw${i}`, barEl, 'width', '0%');
        } else if (slot.status === 'brewing') {
          this._setStyle(`sBd${i}`, card, 'borderColor', slot.spell.color);
          this._setText(`sNm${i}`, nameEl, slot.spell.displayName);
          this._setStyle(`sNc${i}`, nameEl, 'color', slot.spell.color);
          const left = Math.max(0, slot.brewTime - slot.brewProgress);
          this._setText(`sMt${i}`, metaEl, `Заготовка: ${left.toFixed(1)}с`);
          this._setStyle(`sBb${i}`, barEl, 'background', slot.spell.color);
          const pct = `${Math.round(Math.min(100, (slot.brewProgress / slot.brewTime) * 100))}%`;
          this._setStyle(`sBw${i}`, barEl, 'width', pct);
        } else {
          const slotMajor = slot.spell.backfire && slot.spell.backfire.severity === 'major';
          const slotDanger = slot.spell.selfHarm || slotMajor;
          const borderCol = slotDanger ? '#f43f5e' : slot.spell.color;
          this._setStyle(`sBd${i}`, card, 'borderColor', borderCol);
          this._setText(`sNm${i}`, nameEl, slot.spell.displayName);
          this._setStyle(`sNc${i}`, nameEl, 'color', borderCol);
          const dangerTag = slot.spell.selfHarm ? ' · ☠ ФРЕНДЛИ ФАЕР' : slotMajor ? ' · ☠ СРЫВ' : '';
          this._setText(`sMt${i}`, metaEl, `${slot.charges}/${slot.maxCharges} зар. · ${slot.spell.manaCost}м${dangerTag}`);
          this._setStyle(`sBb${i}`, barEl, 'background', borderCol);
          this._setStyle(`sBw${i}`, barEl, 'width', '100%');
        }
      }
    }
  }

  Runecaster.UI = GameUI;
})(window);
