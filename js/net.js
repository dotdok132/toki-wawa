(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PEER_PREFIX = 'tokiwawa-room-';
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  class NetManager {
    constructor() {
      this.role = null;
      this.code = '';
      this.subMode = 'coop';
      this.status = 'idle';
      this.transport = null;
      this.errorMessage = '';

      this.peer = null;
      this.conn = null;
      this.bc = null;
      this._connectTimer = null;
      this._peerFallbackTimer = null;
      this._mockSend = null;

      this.onStatusChange = null;
      this.onMessage = null;
      this.onConnected = null;
      this.onDisconnected = null;
    }

    generateCode() {
      let out = '';
      for (let i = 0; i < 5; i++) {
        out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      return out;
    }

    _notifyStatus(status, msg = '') {
      this.status = status;
      this.errorMessage = msg;
      if (this.onStatusChange) this.onStatusChange(status, msg);
    }

    _triggerConnected() {
      if (this._connectTimer) {
        clearTimeout(this._connectTimer);
        this._connectTimer = null;
      }
      if (this._peerFallbackTimer) {
        clearTimeout(this._peerFallbackTimer);
        this._peerFallbackTimer = null;
      }
      this._notifyStatus('connected', '');
      if (this.onConnected) this.onConnected(this.role, this.subMode, this.code);
    }

    _openBroadcastChannel(code, asHost) {
      if (typeof global.BroadcastChannel !== 'function') return false;
      try {
        this.bc = new global.BroadcastChannel(`toki-wawa-mp-${code}`);
      } catch (e) {
        return false;
      }

      this.bc.onmessage = (ev) => {
        const data = ev && ev.data;
        if (!data || typeof data !== 'object') return;

        if (asHost) {
          if (data.__bc === 'hello') {
            if (this.transport === 'peerjs' && this.conn) return;
            this.transport = 'broadcast';
            try {
              this.bc.postMessage({ __bc: 'accepted', subMode: this.subMode });
            } catch (e) {}
            if (this.status !== 'connected') {
              this._triggerConnected();
            }
            return;
          }
          if (data.__bc === 'bye' && this.transport === 'broadcast') {
            this.transport = null;
            this._notifyStatus('disconnected', 'Игрок отключился');
            if (this.onDisconnected) this.onDisconnected();
            return;
          }
          if (data.__bc === 'data' && this.transport === 'broadcast') {
            if (this.onMessage) this.onMessage(data.payload);
          }
        } else {
          if (data.__bc === 'accepted') {
            if (this.status === 'connected') return;
            this.transport = 'broadcast';
            this.subMode = data.subMode || 'coop';
            if (this.peer) {
              try { this.peer.destroy(); } catch (e) {}
              this.peer = null;
            }
            this._triggerConnected();
            return;
          }
          if (data.__bc === 'bye' && this.transport === 'broadcast') {
            this.transport = null;
            this._notifyStatus('disconnected', 'Хост закрыл комнату');
            if (this.onDisconnected) this.onDisconnected();
            return;
          }
          if (data.__bc === 'data' && this.transport === 'broadcast') {
            if (this.onMessage) this.onMessage(data.payload);
          }
        }
      };

      return true;
    }

    hostRoom(subMode = 'coop') {
      this.disconnect(true);
      this.role = 'host';
      this.subMode = subMode === 'pvp' ? 'pvp' : 'coop';
      this.code = this.generateCode();
      this._notifyStatus('creating', '');

      const hasBc = this._openBroadcastChannel(this.code, true);

      if (typeof global.Peer === 'function') {
        try {
          const peer = new global.Peer(PEER_PREFIX + this.code, {
            config: { iceServers: ICE_SERVERS },
          });
          this.peer = peer;

          peer.on('open', () => {
            if (this.peer !== peer) return;
            if (this.status === 'creating') {
              this._notifyStatus('waiting', '');
            }
          });

          peer.on('connection', (conn) => {
            if (this.peer !== peer) return;
            if (this.conn && this.status === 'connected') {
              try { conn.close(); } catch (e) {}
              return;
            }
            this.conn = conn;
            conn.on('open', () => {
              if (this.conn !== conn) return;
              this.transport = 'peerjs';
              this._triggerConnected();
            });
            conn.on('data', (payload) => {
              if (this.conn !== conn) return;
              if (this.onMessage) this.onMessage(payload);
            });
            conn.on('close', () => {
              if (this.conn !== conn) return;
              this.conn = null;
              if (this.transport === 'peerjs') {
                this.transport = null;
                this._notifyStatus('disconnected', 'Игрок отключился');
                if (this.onDisconnected) this.onDisconnected();
              }
            });
            conn.on('error', () => {
              if (this.conn !== conn) return;
              this._notifyStatus('error', 'Ошибка WebRTC-соединения');
            });
          });

          peer.on('error', (err) => {
            if (this.peer !== peer) return;
            if (hasBc && this.status !== 'connected') {
              this._notifyStatus('waiting', 'Локальный режим (2 вкладки) готов; онлайн-сигнальный сервер недоступен');
            } else if (this.status !== 'connected') {
              const reason = err && err.type ? ` (${err.type})` : '';
              this._notifyStatus('error', `Не удалось создать онлайн-комнату${reason}`);
            }
          });
        } catch (e) {
          if (hasBc) {
            this._notifyStatus('waiting', 'Режим 2 вкладок готов (WebRTC недоступен)');
          } else {
            this._notifyStatus('error', 'Не удалось запустить сетевой модуль');
          }
        }
      } else {
        if (hasBc) {
          this._notifyStatus('waiting', 'Режим 2 вкладок готов (PeerJS не загружен)');
        } else {
          this._notifyStatus('error', 'Ни WebRTC (PeerJS), ни BroadcastChannel недоступны');
        }
      }

      return this.code;
    }

    joinRoom(rawCode) {
      const clean = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (clean.length < 3) {
        this._notifyStatus('error', 'Введите код комнаты (например ABCDE)');
        return false;
      }

      this.disconnect(true);
      this.role = 'guest';
      this.code = clean;
      this._notifyStatus('connecting', '');

      const hasBc = this._openBroadcastChannel(clean, false);
      if (hasBc) {
        try {
          this.bc.postMessage({ __bc: 'hello' });
        } catch (e) {}
      }

      const startPeerJoin = () => {
        if (this.role !== 'guest' || this.code !== clean || this.status === 'connected') return;
        if (typeof global.Peer !== 'function') {
          if (!hasBc) {
            this._notifyStatus('error', 'PeerJS не загружен и BroadcastChannel недоступен');
          }
          return;
        }
        try {
          const peer = new global.Peer({ config: { iceServers: ICE_SERVERS } });
          this.peer = peer;

          peer.on('open', () => {
            if (this.peer !== peer || this.status === 'connected') return;
            const conn = peer.connect(PEER_PREFIX + clean, { reliable: true });
            this.conn = conn;

            conn.on('open', () => {
              if (this.conn !== conn || this.status === 'connected') return;
              this.transport = 'peerjs';
              this._triggerConnected();
            });
            conn.on('data', (payload) => {
              if (this.conn !== conn) return;
              if (this.onMessage) this.onMessage(payload);
            });
            conn.on('close', () => {
              if (this.conn !== conn) return;
              this.conn = null;
              if (this.transport === 'peerjs') {
                this.transport = null;
                this._notifyStatus('disconnected', 'Хост закрыл комнату');
                if (this.onDisconnected) this.onDisconnected();
              }
            });
            conn.on('error', () => {
              if (this.conn !== conn) return;
              if (this.status !== 'connected') {
                this._notifyStatus('error', 'Ошибка подключения к комнате');
              }
            });
          });

          peer.on('error', () => {
            if (this.peer !== peer) return;
            if (this.status !== 'connected') {
              this._notifyStatus('error', 'Комната не найдена или хост недоступен');
            }
          });
        } catch (e) {
          if (!hasBc && this.status !== 'connected') {
            this._notifyStatus('error', 'Ошибка запуска WebRTC');
          }
        }
      };

      this._peerFallbackTimer = setTimeout(startPeerJoin, hasBc ? 180 : 0);
      this._connectTimer = setTimeout(() => {
        if (this.status === 'connecting' && this.role === 'guest' && this.code === clean) {
          this._notifyStatus('error', 'Комната не найдена или хост недоступен');
        }
      }, 10000);

      return true;
    }

    send(payload) {
      if (this.transport === 'mock' && typeof this._mockSend === 'function') {
        this._mockSend(payload);
        return true;
      }
      if (this.transport === 'peerjs' && this.conn && this.conn.open) {
        try {
          this.conn.send(payload);
          return true;
        } catch (e) {
          return false;
        }
      }
      if (this.transport === 'broadcast' && this.bc) {
        try {
          this.bc.postMessage({ __bc: 'data', payload });
          return true;
        } catch (e) {
          return false;
        }
      }
      return false;
    }

    disconnect(silent = false) {
      if (this._connectTimer) {
        clearTimeout(this._connectTimer);
        this._connectTimer = null;
      }
      if (this._peerFallbackTimer) {
        clearTimeout(this._peerFallbackTimer);
        this._peerFallbackTimer = null;
      }
      if (this.bc) {
        try {
          if (this.transport === 'broadcast') {
            this.bc.postMessage({ __bc: 'bye' });
          }
          this.bc.close();
        } catch (e) {}
        this.bc = null;
      }
      if (this.conn) {
        try { this.conn.close(); } catch (e) {}
        this.conn = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch (e) {}
        this.peer = null;
      }
      this.role = null;
      this.code = '';
      this.transport = null;
      this._mockSend = null;
      if (!silent) {
        this._notifyStatus('idle', '');
      } else {
        this.status = 'idle';
        this.errorMessage = '';
      }
    }

    getInviteUrl() {
      if (!global.location) return '';
      const base = `${global.location.origin || ''}${global.location.pathname || ''}`;
      return this.code ? `${base}?room=${encodeURIComponent(this.code)}` : base;
    }
  }

  Runecaster.NetManager = NetManager;
  Runecaster.Net = new NetManager();
})(window);
