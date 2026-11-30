'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || process.argv[2] || 7777);
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_FRAME_BYTES = 4 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const rooms = new Map();
const clients = new Set();

function getServerAddresses(port) {
  const ifaces = os.networkInterfaces();
  const list = [];
  for (const [name, entries] of Object.entries(ifaces)) {
    if (!Array.isArray(entries)) continue;
    for (const info of entries) {
      if (info.family !== 'IPv4' || info.internal) continue;
      list.push({
        iface: name,
        ip: info.address,
        port,
        url: `http://${info.address}:${port}`,
        isPorthole: name.toLowerCase().startsWith('porthole'),
      });
    }
  }
  list.sort((a, b) => Number(b.isPorthole) - Number(a.isPorthole));
  return list;
}

function getOpenRooms() {
  const open = [];
  for (const room of rooms.values()) {
    if (!room.guest && room.host && !room.host.closed) {
      open.push({
        code: room.code,
        subMode: room.subMode,
        createdAt: room.createdAt,
      });
    }
  }
  return open;
}

function generateRoomCode() {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-5);
}

function encodeWsFrame(opcode, payload) {
  const data = Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload || ''), 'utf8');
  const len = data.length;
  let headerLen = 2;
  if (len >= 65536) headerLen = 10;
  else if (len >= 126) headerLen = 4;

  const frame = Buffer.allocUnsafe(headerLen + len);
  frame[0] = 0x80 | (opcode & 0x0f);
  if (headerLen === 2) {
    frame[1] = len;
  } else if (headerLen === 4) {
    frame[1] = 126;
    frame.writeUInt16BE(len, 2);
  } else {
    frame[1] = 127;
    frame.writeBigUInt64BE(BigInt(len), 2);
  }
  data.copy(frame, headerLen);
  return frame;
}

function forwardRawRelay(client, payloadBuf) {
  if (!client.roomCode) return false;
  const room = rooms.get(client.roomCode);
  if (!room) return false;
  const peer = room.host === client ? room.guest : room.host;
  if (!peer || peer.closed || peer.socket.destroyed) return true;
  if (peer.socket.writableLength >= 256 * 1024) return true;
  try {
    peer.socket.write(encodeWsFrame(0x1, payloadBuf));
  } catch (e) {}
  return true;
}

function sendJson(client, obj) {
  if (!client || client.closed || client.socket.destroyed) return false;
  try {
    const frame = encodeWsFrame(0x1, JSON.stringify(obj));
    client.socket.write(frame);
    return true;
  } catch (e) {
    return false;
  }
}

function broadcastRoomsList() {
  const payload = { type: 'rooms_list', rooms: getOpenRooms() };
  for (const client of clients) {
    sendJson(client, payload);
  }
}

function detachClientFromRoom(client, reasonMsg) {
  if (!client || !client.roomCode) return;
  const code = client.roomCode;
  client.roomCode = null;
  const room = rooms.get(code);
  if (!room) return;

  const isHost = room.host === client;
  const peer = isHost ? room.guest : room.host;
  rooms.delete(code);

  if (peer && !peer.closed) {
    peer.roomCode = null;
    sendJson(peer, {
      type: 'peer_left',
      message: reasonMsg || (isHost ? 'Хост закрыл комнату' : 'Игрок отключился'),
    });
  }

  broadcastRoomsList();
}

function handleClientMessage(client, msg) {
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'host_room') {
    detachClientFromRoom(client);
    const code = generateRoomCode();
    const subMode = msg.subMode === 'pvp' ? 'pvp' : 'coop';
    const room = {
      code,
      subMode,
      host: client,
      guest: null,
      createdAt: Date.now(),
    };
    rooms.set(code, room);
    client.roomCode = code;
    sendJson(client, { type: 'room_created', code, subMode });
    broadcastRoomsList();
    return;
  }

  if (msg.type === 'join_room') {
    const clean = String(msg.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 3) {
      sendJson(client, { type: 'error', message: 'Введите корректный код комнаты (например ABCDE)' });
      return;
    }

    const room = rooms.get(clean);
    if (!room || !room.host || room.host.closed) {
      sendJson(client, { type: 'error', message: `Комната ${clean} не найдена` });
      return;
    }
    if (room.host === client) {
      sendJson(client, { type: 'error', message: 'Вы уже являетесь хостом этой комнаты' });
      return;
    }
    if (room.guest && !room.guest.closed) {
      sendJson(client, { type: 'error', message: `Комната ${clean} уже заполнена` });
      return;
    }

    detachClientFromRoom(client);
    room.guest = client;
    client.roomCode = clean;

    sendJson(room.host, { type: 'matched', role: 'host', subMode: room.subMode, code: clean });
    sendJson(room.guest, { type: 'matched', role: 'guest', subMode: room.subMode, code: clean });
    broadcastRoomsList();
    return;
  }

  if (msg.type === 'relay') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room) return;
    const peer = room.host === client ? room.guest : room.host;
    if (peer && !peer.closed) {
      sendJson(peer, { type: 'relay', payload: msg.payload });
    }
    return;
  }

  if (msg.type === 'leave_room') {
    detachClientFromRoom(client);
  }
}

function closeClientSocket(client, code = 1000) {
  if (!client || client.closed) return;
  client.closed = true;
  clients.delete(client);
  detachClientFromRoom(client);
  try {
    if (!client.socket.destroyed) {
      const closeBody = Buffer.allocUnsafe(2);
      closeBody.writeUInt16BE(code, 0);
      client.socket.end(encodeWsFrame(0x8, closeBody));
    }
  } catch (e) {}
}

function processClientFrames(client) {
  while (client.buffer.length >= 2) {
    const b0 = client.buffer[0];
    const b1 = client.buffer[1];
    const fin = (b0 & 0x80) !== 0;
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let payloadLen = b1 & 0x7f;
    let offset = 2;

    if (payloadLen === 126) {
      if (client.buffer.length < offset + 2) return;
      payloadLen = client.buffer.readUInt16BE(offset);
      offset += 2;
    } else if (payloadLen === 127) {
      if (client.buffer.length < offset + 8) return;
      const bigLen = client.buffer.readBigUInt64BE(offset);
      if (bigLen > BigInt(MAX_FRAME_BYTES)) {
        closeClientSocket(client, 1009);
        return;
      }
      payloadLen = Number(bigLen);
      offset += 8;
    }

    if (payloadLen > MAX_FRAME_BYTES) {
      closeClientSocket(client, 1009);
      return;
    }

    if (!masked) {
      closeClientSocket(client, 1002);
      return;
    }

    const totalLen = offset + 4 + payloadLen;
    if (client.buffer.length < totalLen) return;

    const maskKey = client.buffer.subarray(offset, offset + 4);
    const payload = Buffer.allocUnsafe(payloadLen);
    for (let i = 0; i < payloadLen; i++) {
      payload[i] = client.buffer[offset + 4 + i] ^ maskKey[i & 3];
    }
    client.buffer = client.buffer.subarray(totalLen);

    if (opcode === 0x8) {
      closeClientSocket(client, 1000);
      return;
    }

    if (opcode === 0x9) {
      try {
        if (!client.socket.destroyed) client.socket.write(encodeWsFrame(0xA, payload));
      } catch (e) {}
      continue;
    }

    if (opcode === 0xA) {
      client.missedPongs = 0;
      continue;
    }

    if (opcode === 0x1 || opcode === 0x2) {
      if (fin) {
        if (opcode === 0x1) {
          if (payload.length > 16 && payload.subarray(0, 16).toString('utf8') === '{"type":"relay",') {
            if (forwardRawRelay(client, payload)) continue;
          }
          try {
            const msg = JSON.parse(payload.toString('utf8'));
            handleClientMessage(client, msg);
          } catch (e) {}
        }
      } else {
        client.fragOpcode = opcode;
        client.fragChunks = [payload];
        client.fragBytes = payload.length;
      }
      continue;
    }

    if (opcode === 0x0) {
      if (!client.fragChunks) {
        closeClientSocket(client, 1002);
        return;
      }
      client.fragBytes += payload.length;
      if (client.fragBytes > MAX_FRAME_BYTES) {
        closeClientSocket(client, 1009);
        return;
      }
      client.fragChunks.push(payload);
      if (fin) {
        const full = Buffer.concat(client.fragChunks, client.fragBytes);
        const origOpcode = client.fragOpcode;
        client.fragOpcode = 0;
        client.fragChunks = null;
        client.fragBytes = 0;
        if (origOpcode === 0x1) {
          try {
            const msg = JSON.parse(full.toString('utf8'));
            handleClientMessage(client, msg);
          } catch (e) {}
        }
      }
    }
  }
}

function serveStaticFile(req, res, pathname) {
  let reqPath = pathname === '/' ? '/index.html' : pathname;
  try {
    reqPath = decodeURIComponent(reqPath);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  const normalized = path.posix.normalize(reqPath);
  const segments = normalized.split('/').filter(Boolean);
  if (segments.some((seg) => seg.startsWith('.'))) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const filePath = path.resolve(ROOT_DIR, '.' + normalized);
  const rel = path.relative(ROOT_DIR, filePath);
  if (rel.startsWith('..') || path.isAbsolute(rel) || rel === 'server.js') {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  if (req.method === 'GET' && pathname === '/api/info') {
    const body = JSON.stringify({
      ok: true,
      port: PORT,
      addresses: getServerAddresses(PORT),
      rooms: getOpenRooms(),
    });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(body);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  serveStaticFile(req, res, pathname);
});

server.on('upgrade', (req, socket) => {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];
  const upgradeHdr = String(req.headers.upgrade || '').toLowerCase();
  const wsKey = req.headers['sec-websocket-key'];

  if (pathname !== '/ws' || upgradeHdr !== 'websocket' || !wsKey) {
    socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
    socket.destroy();
    return;
  }

  const acceptKey = crypto
    .createHash('sha1')
    .update(String(wsKey).trim() + WS_GUID)
    .digest('base64');

  socket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptKey}`,
      '\r\n',
    ].join('\r\n')
  );

  socket.setNoDelay(true);
  socket.setKeepAlive(true, 15000);

  const client = {
    socket,
    buffer: Buffer.alloc(0),
    roomCode: null,
    closed: false,
    missedPongs: 0,
    fragOpcode: 0,
    fragChunks: null,
    fragBytes: 0,
  };

  clients.add(client);

  socket.on('data', (chunk) => {
    if (client.closed) return;
    client.buffer = client.buffer.length ? Buffer.concat([client.buffer, chunk]) : chunk;
    processClientFrames(client);
  });

  socket.on('close', () => {
    if (!client.closed) {
      client.closed = true;
      clients.delete(client);
      detachClientFromRoom(client);
    }
  });

  socket.on('error', () => {
    if (!client.closed) {
      client.closed = true;
      clients.delete(client);
      detachClientFromRoom(client);
    }
  });

  sendJson(client, {
    type: 'server_info',
    port: PORT,
    addresses: getServerAddresses(PORT),
  });
  sendJson(client, {
    type: 'rooms_list',
    rooms: getOpenRooms(),
  });
});

const heartbeatTimer = setInterval(() => {
  for (const client of clients) {
    if (client.closed || client.socket.destroyed) continue;
    if (client.missedPongs >= 2) {
      client.closed = true;
      clients.delete(client);
      detachClientFromRoom(client);
      client.socket.destroy();
      continue;
    }
    client.missedPongs++;
    try {
      client.socket.write(encodeWsFrame(0x9, Buffer.alloc(0)));
    } catch (e) {}
  }
}, 15000);
heartbeatTimer.unref();

server.listen(PORT, HOST, () => {
  const addrs = getServerAddresses(PORT);
  const portholeAddrs = addrs.filter((a) => a.isPorthole);
  const lanAddrs = addrs.filter((a) => !a.isPorthole);

  console.log('');
  console.log('=== TOKI WAWA LAN / Porthole Server ===');
  console.log(`TCP Port:       ${PORT}`);
  console.log(`Local (host):   http://localhost:${PORT}`);
  if (portholeAddrs.length > 0) {
    for (const a of portholeAddrs) {
      console.log(`Porthole LAN:   ${a.url}  (${a.iface})`);
    }
  }
  for (const a of lanAddrs) {
    console.log(`LAN:            ${a.url}  (${a.iface})`);
  }
  console.log('=======================================');
});
