(function (global) {
  'use strict';

  const Runecaster = (global.Runecaster = global.Runecaster || {});

  class NetManager {
    constructor() {
      this.role = null;
      this.code = '';
      this.subMode = 'coop';
      this.status = 'idle';
      this.errorMessage = '';
      this.rooms = [];
      this.serverInfo = null;

      this.ws = null;
      this._pendingAction = null;

      this.onStatusChange = null;
      this.onMessage = null;
      this.onConnected = null;
      this.onDisconnected = null;
      this.onRoomsChange = null;
      this.onServerInfo = null;

      if (typeof global.addEventListener === 'function') {
        global.addEventListener('beforeunload', () => {
          if (this.ws) {
            try { this.ws.close(1000, 'unload'); } catch (e) {}
          }
        });
      }
    }

    _notifyStatus(status, msg = '') {
      this.status = status;
      this.errorMessage = msg;
      if (this.onStatusChange) this.onStatusChange(status, msg);
    }

    _wsUrl() {
      if (!global.location || !global.location.host) return '';
      const proto = global.location.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${global.location.host}/ws`;
    }

    _sendRaw(obj) {
      if (this.ws && this.ws.readyState === global.WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify(obj));
          return true;
        } catch (e) {
          return false;
        }
      }
      return false;
    }

    connectLobby() {
      if (typeof global.WebSocket !== 'function') {
        this._notifyStatus('error', 'WebSocket не поддерживается этим браузером');
        return false;
      }

      const wsUrl = this._wsUrl();
      if (!wsUrl) {
        this._notifyStatus('error', 'Откройте игру через локальный сервер (node server.js -> http://localhost:7777)');
        return false;
      }

      if (this.ws && (this.ws.readyState === global.WebSocket.OPEN || this.ws.readyState === global.WebSocket.CONNECTING)) {
        return true;
      }

      try {
        const ws = new global.WebSocket(wsUrl);
        this.ws = ws;

        ws.onopen = () => {
          if (this.ws !== ws) return;
          if (this._pendingAction) {
            const action = this._pendingAction;
            this._pendingAction = null;
            this._sendRaw(action);
          }
        };

        ws.onmessage = (ev) => {
          if (this.ws !== ws) return;
          let msg;
          try {
            msg = JSON.parse(ev.data);
          } catch (e) {
            return;
          }
          if (!msg || typeof msg !== 'object') return;

          if (msg.type === 'server_info') {
            this.serverInfo = { port: msg.port, addresses: Array.isArray(msg.addresses) ? msg.addresses : [] };
            if (this.onServerInfo) this.onServerInfo(this.serverInfo);
            return;
          }

          if (msg.type === 'rooms_list') {
            this.rooms = Array.isArray(msg.rooms) ? msg.rooms : [];
            if (this.onRoomsChange) this.onRoomsChange(this.rooms);
            return;
          }

          if (msg.type === 'room_created') {
            this.role = 'host';
            this.code = msg.code || '';
            this.subMode = msg.subMode === 'pvp' ? 'pvp' : 'coop';
            this._notifyStatus('waiting', `Комната ${this.code} открыта. Ждём второго игрока…`);
            return;
          }

          if (msg.type === 'matched') {
            this.role = msg.role === 'host' ? 'host' : 'guest';
            this.subMode = msg.subMode === 'pvp' ? 'pvp' : 'coop';
            this.code = msg.code || this.code;
            this._notifyStatus('connected', '');
            if (this.onConnected) this.onConnected(this.role, this.subMode, this.code);
            return;
          }

          if (msg.type === 'relay') {
            if (this.onMessage) this.onMessage(msg.payload);
            return;
          }

          if (msg.type === 'peer_left') {
            const wasConnected = this.status === 'connected';
            this.role = null;
            this.code = '';
            this._notifyStatus('disconnected', msg.message || 'Второй игрок отключился');
            if (wasConnected && this.onDisconnected) this.onDisconnected();
            return;
          }

          if (msg.type === 'error') {
            this.role = null;
            this.code = '';
            this._notifyStatus('error', msg.message || 'Ошибка сервера');
          }
        };

        ws.onclose = () => {
          if (this.ws !== ws) return;
          this.ws = null;
          this._pendingAction = null;
          const wasActive = this.status === 'connected' || this.status === 'waiting' || this.status === 'connecting';
          this.role = null;
          this.code = '';
          if (wasActive) {
            const wasConnected = this.status === 'connected';
            this._notifyStatus('disconnected', 'Нет связи с сервером игры (проверьте, что node server.js запущен)');
            if (wasConnected && this.onDisconnected) this.onDisconnected();
          }
        };

        ws.onerror = () => {
          if (this.ws !== ws) return;
          if (this.status !== 'connected') {
            this._notifyStatus('error', 'Не удалось подключиться к серверу игры (node server.js)');
          }
        };
      } catch (e) {
        this._notifyStatus('error', 'Ошибка открытия WebSocket-соединения');
        return false;
      }

      return true;
    }

    hostRoom(subMode = 'coop') {
      const mode = subMode === 'pvp' ? 'pvp' : 'coop';
      this.role = 'host';
      this.subMode = mode;
      this.code = '';
      this._notifyStatus('creating', 'Создание комнаты на сервере…');

      const action = { type: 'host_room', subMode: mode };
      if (!this.connectLobby()) return '';

      if (this.ws && this.ws.readyState === global.WebSocket.OPEN) {
        this._sendRaw(action);
      } else {
        this._pendingAction = action;
      }
      return '';
    }

    joinRoom(rawCode) {
      const clean = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (clean.length < 3) {
        this._notifyStatus('error', 'Введите код комнаты (например ABCDE)');
        return false;
      }

      this.role = 'guest';
      this.code = clean;
      this._notifyStatus('connecting', `Подключение к комнате ${clean}…`);

      const action = { type: 'join_room', code: clean };
      if (!this.connectLobby()) return false;

      if (this.ws && this.ws.readyState === global.WebSocket.OPEN) {
        this._sendRaw(action);
      } else {
        this._pendingAction = action;
      }
      return true;
    }

    send(payload, opts) {
      if (this.status !== 'connected') return false;
      if (opts && opts.droppable && this.ws && this.ws.bufferedAmount > 65536) {
        return false;
      }
      return this._sendRaw({ type: 'relay', payload });
    }

    disconnect(silent = false) {
      this._pendingAction = null;
      this._sendRaw({ type: 'leave_room' });
      this.role = null;
      this.code = '';
      if (!silent) {
        this._notifyStatus('idle', '');
      } else {
        this.status = 'idle';
        this.errorMessage = '';
      }
    }

    getShareBaseUrl() {
      if (!global.location) return '';
      const host = global.location.hostname;
      if ((host === 'localhost' || host === '127.0.0.1') && this.serverInfo && Array.isArray(this.serverInfo.addresses) && this.serverInfo.addresses.length > 0) {
        const preferred = this.serverInfo.addresses.find((a) => a.isPorthole) || this.serverInfo.addresses[0];
        if (preferred && preferred.ip) {
          return `http://${preferred.ip}:${this.serverInfo.port}`;
        }
      }
      const cleanPath = (global.location.pathname || '').replace(/\/$/, '');
      return `${global.location.origin || ''}${cleanPath}`;
    }

    getInviteUrl() {
      const base = this.getShareBaseUrl();
      if (!base) return '';
      return this.code ? `${base}/?room=${encodeURIComponent(this.code)}` : `${base}/`;
    }
  }

  Runecaster.NetManager = NetManager;
  Runecaster.Net = new NetManager();
})(window);
