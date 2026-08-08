const express = require('express');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const HTTP_PORT = Number(process.env.PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);
const HOST = process.env.HOST || '0.0.0.0';
const CERT_DIR = path.join(__dirname, 'certs');
const CERT_PATH = process.env.HTTPS_CERT_PATH || path.join(CERT_DIR, 'cert.pem');
const KEY_PATH = process.env.HTTPS_KEY_PATH || path.join(CERT_DIR, 'key.pem');
const HTTPS_ENABLED = fs.existsSync(CERT_PATH) && fs.existsSync(KEY_PATH);

function getLocalIPv4Addresses() {
  const nets = os.networkInterfaces();
  const values = [];
  for (const entries of Object.values(nets)) {
    for (const entry of entries || []) {
      if (!entry || entry.family !== 'IPv4' || entry.internal) continue;
      if (!values.includes(entry.address)) values.push(entry.address);
    }
  }
  return values;
}

function buildHttpsUrl(hostname, originalUrl = '/') {
  return `https://${hostname}:${HTTPS_PORT}${originalUrl}`;
}

function getLanInfo() {
  const addresses = getLocalIPv4Addresses();
  return {
    host: HOST,
    httpPort: HTTP_PORT,
    httpsPort: HTTPS_PORT,
    httpsEnabled: HTTPS_ENABLED,
    addresses,
    localHttp: `http://localhost:${HTTP_PORT}`,
    localHttps: HTTPS_ENABLED ? `https://localhost:${HTTPS_PORT}` : '',
    peerHttpsUrls: HTTPS_ENABLED ? addresses.map((ip) => `https://${ip}:${HTTPS_PORT}`) : [],
    peerHttpUrls: addresses.map((ip) => `http://${ip}:${HTTP_PORT}`),
  };
}

const app = express();
app.use(express.json({ limit: '10mb' }));

app.use((req, res, next) => {
  if (!HTTPS_ENABLED) return next();
  if (req.secure) return next();
  if (req.headers.upgrade && String(req.headers.upgrade).toLowerCase() === 'websocket') return next();
  if (req.path === '/health' || req.path === '/api/lan-info' || req.path === '/api/model-preflight') return next();
  const hostHeader = String(req.headers.host || '').split(':')[0] || req.hostname || 'localhost';
  return res.redirect(307, buildHttpsUrl(hostHeader, req.originalUrl || '/'));
});

const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir, {
  extensions: ['html'],
  setHeaders(res, filePath) {
    if (filePath.endsWith('.js')) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    }
  },
}));

app.get('/health', (_req, res) => {
  res.json({ ok: true, app: 'SouthStack Distributed Agentic', ...getLanInfo() });
});

app.get('/api/lan-info', (_req, res) => {
  res.json(getLanInfo());
});

const MODEL_PREFLIGHT_TARGETS = [
  { name: 'huggingface', url: 'https://huggingface.co/' },
  { name: 'raw_githubusercontent', url: 'https://raw.githubusercontent.com/' },
  { name: 'github', url: 'https://github.com/' },
];

async function probeUrl(url, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: controller.signal });
    return { ok: true, status: response.status };
  } catch (headError) {
    try {
      const response = await fetch(url, { method: 'GET', redirect: 'follow', signal: controller.signal });
      return { ok: true, status: response.status };
    } catch (error) {
      return { ok: false, error: error?.message || String(error || 'probe failed') };
    }
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/model-preflight', async (_req, res) => {
  const checks = await Promise.all(MODEL_PREFLIGHT_TARGETS.map(async (item) => ({
    name: item.name,
    url: item.url,
    ...(await probeUrl(item.url)),
  })));
  res.json({
    ok: true,
    secureContextRecommended: true,
    lan: getLanInfo(),
    checks,
  });
});

const LOCAL_COMPILER_URL = process.env.LOCAL_COMPILER_URL || '';
const RUNNER_URL = process.env.RUNNER_URL || '';
const RUNNER_LANGUAGE_MAP = {
  '.c': 'c',
  '.cpp': 'c++',
  '.cc': 'c++',
  '.cxx': 'c++',
  '.java': 'java',
  '.go': 'go',
  '.rs': 'rust',
  '.php': 'php',
  '.rb': 'ruby',
  '.cs': 'csharp',
  '.kt': 'kotlin',
  '.swift': 'swift',
  '.scala': 'scala',
  '.r': 'r',
  '.lua': 'lua',
  '.pl': 'perl',
  '.sh': 'bash',
  '.bash': 'bash',
  '.ts': 'typescript',
  '.hs': 'haskell',
  '.dart': 'dart',
  '.pas': 'pascal',
  '.groovy': 'groovy',
  '.clj': 'clojure',
  '.jl': 'julia',
  '.fs': 'fsharp'
};

function trimUrl(value = '') {
  return String(value || '').trim().replace(/\/$/, '');
}

function getExtension(filename = '') {
  return path.extname(String(filename || '').toLowerCase());
}

function getRunnerCandidates(rawUrl = '') {
  const base = trimUrl(rawUrl);
  if (!base) return [];
  if (/\/execute$/i.test(base)) return [base];
  return [`${base}/api/v2/execute`, `${base}/api/v2/piston/execute`];
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let data = {};
  try {
    data = await response.json();
  } catch (_error) {}
  return { response, data };
}

async function executeViaLocalCompiler(localCompilerUrl, language, content) {
  const { response, data } = await postJson(trimUrl(localCompilerUrl), {
    language,
    files: [{ content }],
  });
  if (!response.ok) throw new Error(data?.message || `Local compiler returned HTTP ${response.status}.`);
  return {
    ok: true,
    stdout: data?.run?.stdout || '',
    stderr: data?.run?.stderr || '',
    compile_stderr: data?.compile?.stderr || '',
    source: 'local-compiler',
  };
}

async function executeViaRunner(runnerUrl, language, content) {
  const candidates = getRunnerCandidates(runnerUrl);
  let lastError = null;
  for (const candidate of candidates) {
    try {
      const { response, data } = await postJson(candidate, {
        language,
        version: '',
        files: [{ content }],
      });
      if (!response.ok) {
        lastError = new Error(data?.message || `Runner returned HTTP ${response.status}.`);
        continue;
      }
      return {
        ok: true,
        stdout: data?.run?.stdout || '',
        stderr: data?.run?.stderr || '',
        compile_stderr: data?.compile?.stderr || '',
        source: 'piston-runner',
      };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('No working runner endpoint found.');
}

app.post('/api/run', async (req, res) => {
  try {
    const filename = String(req.body?.filename || '').trim();
    const content = String(req.body?.content || '');
    const ext = getExtension(filename);
    const localCompilerUrl = trimUrl(req.body?.localCompilerUrl || LOCAL_COMPILER_URL);
    const runnerUrl = trimUrl(req.body?.runnerUrl || RUNNER_URL);

    if (!filename) return res.status(400).json({ ok: false, error: 'filename is required.' });
    if (!content) return res.status(400).json({ ok: false, error: 'content is required.' });

    const localCompilerLang = ext === '.c' ? 'c' : (ext === '.java' ? 'java' : (['.cpp', '.cc', '.cxx'].includes(ext) ? 'c++' : ''));
    if (localCompilerLang && localCompilerUrl) {
      const output = await executeViaLocalCompiler(localCompilerUrl, localCompilerLang, content);
      return res.json(output);
    }

    const runnerLanguage = RUNNER_LANGUAGE_MAP[ext];
    if (runnerLanguage && runnerUrl) {
      const output = await executeViaRunner(runnerUrl, runnerLanguage, content);
      return res.json(output);
    }

    return res.status(400).json({
      ok: false,
      error: localCompilerLang
        ? 'No compiler runner configured for this file. Set Local Compiler URL for C/C++/Java or set a self-hosted Piston Runner URL for broader language support.'
        : 'No runner configured for this language. JS, HTML, and Python run directly in the browser. For many other languages, set a self-hosted Piston Runner URL in the UI.',
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message || 'Execution failed.' });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

const httpServer = http.createServer(app);
const httpsServer = HTTPS_ENABLED
  ? https.createServer({
      key: fs.readFileSync(KEY_PATH),
      cert: fs.readFileSync(CERT_PATH),
    }, app)
  : null;

const wsServer = httpsServer || httpServer;
const wss = new WebSocketServer({ noServer: true });

wsServer.on('upgrade', (request, socket, head) => {
  const pathname = String(request.url || '').split('?')[0];
  if (pathname !== '/collab') {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(request, socket, head, (ws) => wss.emit('connection', ws, request));
});

const rooms = new Map();
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomId(length = 10) {
  return crypto.randomBytes(Math.ceil(length / 2)).toString('hex').slice(0, length);
}

function createRoomCode(length = 6) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  throw new Error('Could not allocate a room code.');
}

function defaultSnapshot() {
  return {
    activeFile: 'main.js',
    files: {
      'main.js': "console.log('SouthStack distributed room ready');\n",
    },
  };
}

function send(ws, payload) {
  if (!ws || ws.readyState !== ws.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch (error) {
    console.error('Send failed:', error.message);
  }
}

function getSafeMember(member) {
  return {
    clientId: member.clientId,
    nickname: member.nickname,
    roleMode: member.roleMode,
    aiReady: !!member.aiReady,
    modelId: member.modelId || '',
    busy: !!member.busy,
    currentTaskId: member.currentTaskId || '',
    joinedAt: member.joinedAt,
  };
}

function getRoomPayload(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return null;
  return {
    roomCode,
    hostClientId: room.hostClientId,
    snapshot: room.snapshot,
    members: [...room.members.values()].map(getSafeMember),
  };
}

function broadcastRoom(roomCode, payload, exceptClientId = '') {
  const room = rooms.get(roomCode);
  if (!room) return;
  for (const member of room.members.values()) {
    if (exceptClientId && member.clientId === exceptClientId) continue;
    send(member.ws, payload);
  }
}

function broadcastRoomState(roomCode) {
  const payload = getRoomPayload(roomCode);
  if (!payload) return;
  broadcastRoom(roomCode, { type: 'room_state', ...payload });
}

function ensureRoomExists(roomCode) {
  if (!rooms.has(roomCode)) {
    rooms.set(roomCode, {
      hostClientId: '',
      snapshot: defaultSnapshot(),
      members: new Map(),
    });
  }
  return rooms.get(roomCode);
}

function isHostMember(room, clientId) {
  return !!room && !!clientId && room.hostClientId === clientId;
}

function leaveCurrentRoom(ws) {
  if (!ws.roomCode) return;
  const roomCode = ws.roomCode;
  const room = rooms.get(roomCode);
  if (!room) {
    ws.roomCode = '';
    return;
  }

  room.members.delete(ws.clientId);

  if (room.hostClientId === ws.clientId) {
    const nextHost = room.members.values().next().value;
    room.hostClientId = nextHost ? nextHost.clientId : '';
    if (nextHost) {
      nextHost.roleMode = 'host';
      nextHost.ws.roleMode = 'host';
      send(nextHost.ws, { type: 'host_promoted', roomCode, hostClientId: nextHost.clientId });
    }
  }

  if (room.members.size === 0) {
    rooms.delete(roomCode);
  } else {
    broadcastRoomState(roomCode);
  }

  ws.roomCode = '';
}

function joinRoom(ws, roomCode, createIfMissing = false) {
  if (!roomCode) throw new Error('Room code missing.');
  if (!createIfMissing && !rooms.has(roomCode)) {
    const error = new Error('Room not found.');
    error.status = 404;
    throw error;
  }

  leaveCurrentRoom(ws);
  const room = ensureRoomExists(roomCode);
  if (!room.hostClientId) room.hostClientId = ws.clientId;

  room.members.set(ws.clientId, {
    ws,
    clientId: ws.clientId,
    nickname: ws.nickname,
    roleMode: ws.roleMode,
    aiReady: ws.aiReady,
    modelId: ws.modelId,
    busy: ws.busy,
    currentTaskId: ws.currentTaskId,
    joinedAt: Date.now(),
  });
  ws.roomCode = roomCode;

  send(ws, { type: 'room_joined', ...getRoomPayload(roomCode) });
  broadcastRoomState(roomCode);
}

function updateMemberProfile(ws, patch = {}) {
  ws.nickname = String(patch.nickname || ws.nickname || 'Agent').slice(0, 40);
  const room = rooms.get(ws.roomCode);
  const requestedRole = String(patch.roleMode || ws.roleMode || 'peer') === 'peer' ? 'peer' : 'host';
  ws.roleMode = room && isHostMember(room, ws.clientId) ? 'host' : (requestedRole === 'peer' ? 'peer' : 'peer');
  ws.aiReady = !!patch.aiReady;
  ws.modelId = String(patch.modelId || '').slice(0, 120);
  ws.busy = !!patch.busy;
  ws.currentTaskId = String(patch.currentTaskId || '').slice(0, 120);

  if (!room) return;
  const member = room.members.get(ws.clientId);
  if (!member) return;

  member.nickname = ws.nickname;
  member.roleMode = isHostMember(room, ws.clientId) ? 'host' : 'peer';
  ws.roleMode = member.roleMode;
  member.aiReady = ws.aiReady;
  member.modelId = ws.modelId;
  member.busy = ws.busy;
  member.currentTaskId = ws.currentTaskId;

  if (!room.hostClientId) room.hostClientId = ws.clientId;
  broadcastRoomState(ws.roomCode);
}

function relayToTarget(roomCode, targetClientId, payload, fallbackToHost = false) {
  const room = rooms.get(roomCode);
  if (!room) return false;
  const target = room.members.get(targetClientId);
  if (target) {
    send(target.ws, payload);
    return true;
  }
  if (fallbackToHost && room.hostClientId && room.members.has(room.hostClientId)) {
    send(room.members.get(room.hostClientId).ws, payload);
    return true;
  }
  return false;
}

wss.on('connection', (ws) => {
  ws.clientId = randomId(12);
  ws.roomCode = '';
  ws.nickname = `Agent-${ws.clientId.slice(0, 4)}`;
  ws.roleMode = 'host';
  ws.aiReady = false;
  ws.modelId = '';
  ws.busy = false;
  ws.currentTaskId = '';

  send(ws, {
    type: 'hello',
    clientId: ws.clientId,
  });

  ws.on('message', (buffer) => {
    let message;
    try {
      message = JSON.parse(String(buffer || '{}'));
    } catch (_error) {
      send(ws, { type: 'error', message: 'Invalid JSON message.' });
      return;
    }

    try {
      switch (message.type) {
        case 'create_room': {
          ws.nickname = String(message.nickname || ws.nickname || 'Host').slice(0, 40);
          ws.roleMode = 'host';
          const roomCode = createRoomCode();
          joinRoom(ws, roomCode, true);
          break;
        }

        case 'join_room': {
          ws.nickname = String(message.nickname || ws.nickname || 'Peer').slice(0, 40);
          ws.roleMode = 'peer';
          joinRoom(ws, String(message.roomCode || '').trim().toUpperCase(), false);
          break;
        }

        case 'leave_room': {
          leaveCurrentRoom(ws);
          send(ws, { type: 'room_left', clientId: ws.clientId });
          break;
        }

        case 'update_profile': {
          updateMemberProfile(ws, message);
          break;
        }

        case 'snapshot_update': {
          const room = rooms.get(ws.roomCode);
          if (!room) break;
          if (!isHostMember(room, ws.clientId)) {
            send(ws, { type: 'error', message: 'Only the host can update the shared snapshot.' });
            break;
          }
          if (message.snapshot && typeof message.snapshot === 'object') {
            const fallback = defaultSnapshot();
            room.snapshot = {
              activeFile: String(message.snapshot.activeFile || 'main.js'),
              files: message.snapshot.files && typeof message.snapshot.files === 'object'
                ? message.snapshot.files
                : fallback.files,
              folders: Array.isArray(message.snapshot.folders)
                ? message.snapshot.folders.map((item) => String(item || '')).filter(Boolean)
                : fallback.folders,
              builder: message.snapshot.builder && typeof message.snapshot.builder === 'object'
                ? message.snapshot.builder
                : fallback.builder,
            };
            broadcastRoom(ws.roomCode, {
              type: 'snapshot_sync',
              roomCode: ws.roomCode,
              snapshot: room.snapshot,
              updatedBy: ws.clientId,
            }, ws.clientId);
          }
          break;
        }

        case 'project_context':
        case 'task_progress':
        case 'task_result':
        case 'task_failed':
        case 'terminal_note':
        case 'agent_log':
        case 'webrtc_signal':
        case 'builder_action': {
          const room = rooms.get(ws.roomCode);
          if (!room) break;
          const targetClientId = String(message.targetClientId || '').trim();
          const payload = {
            ...message,
            sourceClientId: ws.clientId,
            roomCode: ws.roomCode,
          };
          if (targetClientId) {
            relayToTarget(ws.roomCode, targetClientId, payload, true);
          } else {
            broadcastRoom(ws.roomCode, payload, ws.clientId);
          }
          break;
        }

        case 'task_assign': {
          const room = rooms.get(ws.roomCode);
          if (!room) break;
          if (!isHostMember(room, ws.clientId)) {
            send(ws, { type: 'error', message: 'Only the host can assign tasks.' });
            break;
          }
          const targetClientId = String(message.targetClientId || '').trim();
          if (!targetClientId) break;
          relayToTarget(ws.roomCode, targetClientId, {
            ...message,
            sourceClientId: ws.clientId,
            roomCode: ws.roomCode,
          }, false);
          break;
        }

        default:
          send(ws, { type: 'error', message: `Unknown message type: ${message.type}` });
      }
    } catch (error) {
      send(ws, { type: 'error', message: error.message || 'Message handling failed.' });
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(ws);
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error.message);
    leaveCurrentRoom(ws);
  });
});

httpServer.listen(HTTP_PORT, HOST, () => {
  console.log(`SouthStack HTTP server listening at http://${HOST}:${HTTP_PORT}`);
  const info = getLanInfo();
  if (HTTPS_ENABLED) {
    console.log(`HTTP now redirects app traffic to HTTPS for secure WebGPU/WebLLM access.`);
  }
  for (const url of info.peerHttpUrls) console.log(`HTTP LAN: ${url}`);
});

if (HTTPS_ENABLED && httpsServer) {
  httpsServer.listen(HTTPS_PORT, HOST, () => {
    const info = getLanInfo();
    console.log(`SouthStack HTTPS server listening at https://${HOST}:${HTTPS_PORT}`);
    console.log(`Open this secure URL on peer laptops so WebGPU/WebLLM can load:`);
    for (const url of info.peerHttpsUrls) console.log(`  ${url}`);
    console.log(`If Chrome warns about the self-signed certificate, choose Advanced -> Proceed once.`);
  });
} else {
  console.warn('HTTPS certificates were not found. Peer devices may fail to expose WebGPU over plain HTTP.');
}
