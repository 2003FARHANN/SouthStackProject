const WEBLLM_MODULE_URL = '/vendor/web-llm/index.js';
const DEFAULT_MODEL_ID = 'Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC';
const MODEL_CATALOG = [
  { id: 'Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 Coder 0.5B', tier: 'Ultrafast coder' },
  { id: 'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 Coder 1.5B', tier: 'Balanced coder' },
  { id: 'Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 Coder 3B', tier: 'Heavier coder' },
  { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 0.5B', tier: 'General ultrafast' },
  { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 1.5B', tier: 'General balanced' },
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', label: 'Llama 3.2 1B', tier: 'General assistant' },
];
const STORAGE_KEY = 'southstack-distributed-agentic-v3';
const MODEL_LOAD_TIMEOUT_MS = 420000;
const MODEL_PREFLIGHT_CACHE_MS = 10 * 60 * 1000;
const PYODIDE_VERSION = '0.29.3';

const BUILDER_LOCK_TTL_MS = 15000;
const BUILDER_LIVE_PREVIEW_INTERVAL_MS = 42;
const BUILDER_STALE_GUARD_MS = 6500;
const BUILDER_REFERENCE_MAX_SIDE = 1200;
const BUILDER_COMPONENT_LIBRARY = [
  { type: 'heading', label: 'Heading', hint: 'Hero title or section headline' },
  { type: 'text', label: 'Text', hint: 'Paragraph or supporting copy' },
  { type: 'button', label: 'Button', hint: 'Primary call to action' },
  { type: 'input', label: 'Input', hint: 'Field or search control' },
  { type: 'card', label: 'Card', hint: 'Summary card or feature block' },
  { type: 'navbar', label: 'Navbar', hint: 'Top navigation bar' },
  { type: 'badge', label: 'Badge', hint: 'Tag, chip, or pill' },
  { type: 'image', label: 'Image', hint: 'Hero media or reference card' },
];
const BUILDER_PRESET_SIZES = {
  desktop: { width: 1440, minHeight: 900 },
  tablet: { width: 960, minHeight: 1180 },
  mobile: { width: 430, minHeight: 1500 },
};

function defaultBuilderState() {
  return {
    prompt: '',
    components: [],
    canvas: { width: 1440, minHeight: 900, background: '#0f172a' },
    referenceImage: null,
    locks: {},
    selectedId: '',
    sharedVersion: 1,
    actionSeq: 0,
    lastSavedFile: '',
  };
}

function cloneJson(value) {
  try { return JSON.parse(JSON.stringify(value)); } catch (_error) { return null; }
}

function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function normalizeHexColor(value, fallback = '#ffffff') {
  const raw = String(value || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(raw)) return `#${raw.slice(1).split('').map((c) => c + c).join('')}`.toLowerCase();
  return fallback;
}

function builderComponentDefaults(type = 'card') {
  const base = {
    id: `cmp_${randomId(8)}`,
    type,
    text: 'Component',
    x: 60,
    y: 60,
    w: 240,
    h: 100,
    src: '',
    style: { background: '#111827', color: '#f8fafc', borderRadius: 18, fontSize: 18, borderColor: '#334155' },
  };
  const presets = {
    heading: { text: 'Build faster with SouthStack', w: 420, h: 94, style: { background: '#1d4ed8', color: '#ffffff', borderRadius: 24, fontSize: 34, borderColor: '#3b82f6' } },
    text: { text: 'Collaborate with peers, drag blocks, and turn ideas into exportable UI files.', w: 360, h: 120, style: { background: '#0f172a', color: '#dbeafe', borderRadius: 20, fontSize: 16, borderColor: '#334155' } },
    button: { text: 'Get Started', w: 180, h: 58, style: { background: '#2563eb', color: '#ffffff', borderRadius: 18, fontSize: 18, borderColor: '#60a5fa' } },
    input: { text: 'Enter your email', w: 300, h: 56, style: { background: '#ffffff', color: '#0f172a', borderRadius: 18, fontSize: 15, borderColor: '#cbd5e1' } },
    card: { text: 'Analytics Card', w: 280, h: 170, style: { background: '#111827', color: '#f8fafc', borderRadius: 24, fontSize: 18, borderColor: '#334155' } },
    navbar: { text: 'SouthStack Studio', w: 840, h: 72, style: { background: '#020617', color: '#f8fafc', borderRadius: 24, fontSize: 18, borderColor: '#1e293b' } },
    badge: { text: 'Beta', w: 120, h: 44, style: { background: '#7c3aed', color: '#ffffff', borderRadius: 999, fontSize: 14, borderColor: '#8b5cf6' } },
    image: { text: 'Reference', w: 320, h: 220, src: '', style: { background: '#0f172a', color: '#f8fafc', borderRadius: 24, fontSize: 16, borderColor: '#334155' } },
  };
  const preset = presets[type] || presets.card;
  return { ...base, ...preset, style: { ...base.style, ...(preset.style || {}) } };
}

function sanitizeBuilderComponent(raw = {}, index = 0) {
  const base = builderComponentDefaults(String(raw?.type || 'card'));
  const type = BUILDER_COMPONENT_LIBRARY.some((item) => item.type === raw?.type) ? raw.type : base.type;
  return {
    id: String(raw?.id || base.id || `cmp_${index}_${randomId(5)}`),
    type,
    text: String(raw?.text || base.text || '').slice(0, 260),
    x: clampNumber(raw?.x, 0, 2000, base.x),
    y: clampNumber(raw?.y, 0, 2000, base.y),
    w: clampNumber(raw?.w, 64, 1400, base.w),
    h: clampNumber(raw?.h, 38, 1000, base.h),
    src: String(raw?.src || base.src || ''),
    style: {
      background: normalizeHexColor(raw?.style?.background, base.style.background),
      color: normalizeHexColor(raw?.style?.color, base.style.color),
      borderRadius: clampNumber(raw?.style?.borderRadius, 0, 60, base.style.borderRadius),
      fontSize: clampNumber(raw?.style?.fontSize, 10, 64, base.style.fontSize),
      borderColor: normalizeHexColor(raw?.style?.borderColor, base.style.borderColor),
    },
  };
}

function sanitizeBuilderState(raw = {}) {
  const next = defaultBuilderState();
  const input = raw && typeof raw === 'object' ? raw : {};
  next.prompt = String(input.prompt || '').slice(0, 6000);
  next.components = Array.isArray(input.components) ? input.components.map((item, index) => sanitizeBuilderComponent(item, index)).slice(0, 80) : [];
  next.canvas = {
    width: clampNumber(input.canvas?.width, 360, 2200, next.canvas.width),
    minHeight: clampNumber(input.canvas?.minHeight, 420, 2400, next.canvas.minHeight),
    background: normalizeHexColor(input.canvas?.background, next.canvas.background),
  };
    if (input.referenceImage && typeof input.referenceImage === 'object' && input.referenceImage.dataUrl) {
    const rawAnalysis = input.referenceImage.analysis && typeof input.referenceImage.analysis === 'object' ? input.referenceImage.analysis : {};
    next.referenceImage = {
      name: String(input.referenceImage.name || 'reference-image').slice(0, 120),
      dataUrl: String(input.referenceImage.dataUrl || ''),
      width: clampNumber(input.referenceImage.width, 0, 4000, 0),
      height: clampNumber(input.referenceImage.height, 0, 4000, 0),
      palette: Array.isArray(input.referenceImage.palette) ? input.referenceImage.palette.map((item) => normalizeHexColor(item, '#64748b')).slice(0, 5) : [],
      analysis: {
        orientation: ['portrait', 'landscape', 'square'].includes(rawAnalysis.orientation) ? rawAnalysis.orientation : '',
        tone: ['dark', 'light', 'mixed'].includes(rawAnalysis.tone) ? rawAnalysis.tone : '',
        aspect: clampNumber(rawAnalysis.aspect, 0, 8, 0),
        luminance: clampNumber(rawAnalysis.luminance, 0, 255, 0),
        layoutHint: String(rawAnalysis.layoutHint || '').slice(0, 80),
        focusRegion: String(rawAnalysis.focusRegion || '').slice(0, 40),
        density: ['dense', 'balanced', 'spacious'].includes(rawAnalysis.density) ? rawAnalysis.density : '',
        hasTopBar: !!rawAnalysis.hasTopBar,
        hasSidebar: !!rawAnalysis.hasSidebar,
        hasRightRail: !!rawAnalysis.hasRightRail,
        transitionScore: clampNumber(rawAnalysis.transitionScore, 0, 999, 0),
        bandCount: clampNumber(rawAnalysis.bandCount, 0, 24, 0),
      },
    };
  }
  next.selectedId = String(input.selectedId || '').slice(0, 120);
  const now = Date.now();
  next.locks = {};
  if (input.locks && typeof input.locks === 'object') {
    Object.entries(input.locks).forEach(([componentId, lock]) => {
      if (!componentId || !lock || typeof lock !== 'object') return;
      const expiresAt = clampNumber(lock.expiresAt, 0, now + (BUILDER_LOCK_TTL_MS * 4), now + BUILDER_LOCK_TTL_MS);
      if (expiresAt <= now) return;
      next.locks[componentId] = {
        clientId: String(lock.clientId || '').slice(0, 40),
        nickname: String(lock.nickname || 'Peer').slice(0, 40),
        expiresAt,
      };
    });
  }
  next.sharedVersion = clampNumber(input.sharedVersion, 1, 999999999, 1);
  next.actionSeq = clampNumber(input.actionSeq, 0, 999999999, 0);
  next.lastSavedFile = String(input.lastSavedFile || '').slice(0, 240);
  return next;
}


let CreateWebWorkerMLCEngine = null;
let prebuiltAppConfig = { model_list: [], cacheBackend: 'indexeddb' };
let webllmModulePromise = null;
let monacoReadyPromise = null;
let modelPreflightCache = { data: null, fetchedAt: 0, promise: null };

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function debounce(fn, wait = 200) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function randomId(length = 8) {
  return Math.random().toString(36).slice(2, 2 + length);
}

function toTitle(value = '') {
  return String(value || '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function normalizeRoomCode(value = '') {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function createCompatCaches() {
  const stores = new Map();
  const toResponse = async (value) => {
    if (value == null) return undefined;
    if (typeof Response !== 'undefined' && value instanceof Response) return value.clone();
    return new Response(value);
  };
  const getStore = (name = 'default') => {
    if (!stores.has(name)) stores.set(name, new Map());
    const bucket = stores.get(name);
    return {
      async match(request) {
        const key = typeof request === 'string' ? request : request?.url || String(request || '');
        return toResponse(bucket.get(key));
      },
      async put(request, response) {
        const key = typeof request === 'string' ? request : request?.url || String(request || '');
        bucket.set(key, response?.clone ? response.clone() : response);
      },
      async delete(request) {
        const key = typeof request === 'string' ? request : request?.url || String(request || '');
        return bucket.delete(key);
      },
    };
  };
  return {
    async open(name) { return getStore(name); },
    async has(name) { return stores.has(name); },
    async delete(name) { return stores.delete(name); },
    async keys() { return [...stores.keys()]; },
  };
}

function ensureCompatBrowserApis(scope = globalThis) {
  if (!scope.crypto) scope.crypto = {};
  if (typeof scope.crypto.randomUUID !== 'function') {
    scope.crypto.randomUUID = () => {
      const bytes = new Uint8Array(16);
      if (typeof scope.crypto.getRandomValues === 'function') {
        scope.crypto.getRandomValues(bytes);
      } else {
        for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
      }
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = [...bytes].map((v) => v.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    };
  }
  if (!scope.caches) scope.caches = createCompatCaches();
}

ensureCompatBrowserApis();

async function ensureWebLLMModuleLoaded() {
  if (!webllmModulePromise) {
    webllmModulePromise = import(WEBLLM_MODULE_URL)
      .then((module) => {
        CreateWebWorkerMLCEngine = module.CreateWebWorkerMLCEngine;
        const importedList = Array.isArray(module?.prebuiltAppConfig?.model_list) ? module.prebuiltAppConfig.model_list : [];
        const allowedIds = new Set(MODEL_CATALOG.map((item) => item.id));
        const filteredList = importedList.filter((item) => allowedIds.has(String(item?.model_id || '')));
        prebuiltAppConfig = {
          ...(module.prebuiltAppConfig || {}),
          model_list: filteredList.length ? filteredList : importedList,
          cacheBackend: 'indexeddb',
        };
        if (!prebuiltAppConfig.model_list.some((item) => item.model_id === state.ai.selectedModel)) {
          state.ai.selectedModel = prebuiltAppConfig.model_list[0]?.model_id || DEFAULT_MODEL_ID;
          if (el.modelSelect) el.modelSelect.value = state.ai.selectedModel;
          persistState();
        }
        return module;
      })
      .catch((error) => {
        webllmModulePromise = null;
        throw error;
      });
  }
  return webllmModulePromise;
}

const el = {
  nicknameInput: document.getElementById('nickname-input'),
  roleSelect: document.getElementById('role-select'),
  createRoomBtn: document.getElementById('create-room-btn'),
  joinRoomInput: document.getElementById('join-room-input'),
  joinRoomBtn: document.getElementById('join-room-btn'),
  copyRoomLinkBtn: document.getElementById('copy-room-link-btn'),
  leaveRoomBtn: document.getElementById('leave-room-btn'),
  modelSelect: document.getElementById('model-select'),
  loadModelBtn: document.getElementById('load-model-btn'),
  retryModelBtn: document.getElementById('retry-model-btn'),
  cancelModelBtn: document.getElementById('cancel-model-btn'),
  modelDiagnosticsBtn: document.getElementById('model-diagnostics-btn'),
  socketStatusPill: document.getElementById('socket-status-pill'),
  roomStatusPill: document.getElementById('room-status-pill'),
  roleStatusPill: document.getElementById('role-status-pill'),
  modelStatusPill: document.getElementById('model-status-pill'),
  projectStatusPill: document.getElementById('project-status-pill'),
  roomCodeDisplay: document.getElementById('room-code-display'),
  clientIdDisplay: document.getElementById('client-id-display'),
  hostDisplay: document.getElementById('host-display'),
  participantCount: document.getElementById('participant-count'),
  collabConnectionPill: document.getElementById('collab-connection-pill'),
  peerList: document.getElementById('peer-list'),
  newFileInput: document.getElementById('new-file-input'),
  newFileBtn: document.getElementById('new-file-btn'),
  newFolderBtn: document.getElementById('new-folder-btn'),
  renameEntryBtn: document.getElementById('rename-entry-btn'),
  fileList: document.getElementById('file-list'),
  exportZipBtn: document.getElementById('export-zip-btn'),
  downloadFileBtn: document.getElementById('download-file-btn'),
  pushSnapshotBtn: document.getElementById('push-snapshot-btn'),
  activeFileLabel: document.getElementById('active-file-label'),
  editorModeNote: document.getElementById('editor-mode-note'),
  editorPermissionPill: document.getElementById('editor-permission-pill'),
  runFileBtn: document.getElementById('run-file-btn'),
  autoDebugBtn: document.getElementById('auto-debug-btn'),
  workspaceCodeBtn: document.getElementById('workspace-code-btn'),
  workspaceBuilderBtn: document.getElementById('workspace-builder-btn'),
  builderWorkspace: document.getElementById('builder-workspace'),
  builderPalette: document.getElementById('builder-palette'),
  builderLayerList: document.getElementById('builder-layer-list'),
  builderShell: document.querySelector('.builder-shell'),
  builderToggleLeftBtn: document.getElementById('builder-toggle-left-btn'),
  builderToggleRightBtn: document.getElementById('builder-toggle-right-btn'),
  builderCanvasShell: document.getElementById('builder-canvas-shell'),
  builderCanvasViewport: document.getElementById('builder-canvas-viewport'),
  builderCanvasFrame: document.getElementById('builder-canvas-frame'),
  builderCanvas: document.getElementById('builder-canvas'),
  builderReferenceOverlay: document.getElementById('builder-reference-overlay'),
  builderFocusBtn: document.getElementById('builder-focus-btn'),
  builderPresetDesktopBtn: document.getElementById('builder-preset-desktop-btn'),
  builderPresetTabletBtn: document.getElementById('builder-preset-tablet-btn'),
  builderPresetMobileBtn: document.getElementById('builder-preset-mobile-btn'),
  builderCanvasWidthInput: document.getElementById('builder-canvas-width-input'),
  builderCanvasHeightInput: document.getElementById('builder-canvas-height-input'),
  builderCanvasBgInput: document.getElementById('builder-canvas-bg-input'),
  builderZoomOutBtn: document.getElementById('builder-zoom-out-btn'),
  builderZoomFitBtn: document.getElementById('builder-zoom-fit-btn'),
  builderZoomInBtn: document.getElementById('builder-zoom-in-btn'),
  builderZoomValue: document.getElementById('builder-zoom-value'),
  builderCanvasMeta: document.getElementById('builder-canvas-meta'),
  builderTemplateLandingBtn: document.getElementById('builder-template-landing-btn'),
  builderTemplateDashboardBtn: document.getElementById('builder-template-dashboard-btn'),
  builderTemplateMobileBtn: document.getElementById('builder-template-mobile-btn'),
  builderSyncPill: document.getElementById('builder-sync-pill'),
  builderSyncNote: document.getElementById('builder-sync-note'),
  builderReferenceInput: document.getElementById('builder-reference-input'),
  builderReferenceMeta: document.getElementById('builder-reference-meta'),
  builderReferencePreview: document.getElementById('builder-reference-preview'),
  builderReferenceUploadBtn: document.getElementById('builder-reference-upload-btn'),
  builderCaptureReferenceBtn: document.getElementById('builder-capture-reference-btn'),
  builderGenerateFromReferenceBtn: document.getElementById('builder-generate-from-reference-btn'),
  builderToggleReferenceBtn: document.getElementById('builder-toggle-reference-btn'),
  builderReferenceToolbarUploadBtn: document.getElementById('builder-reference-toolbar-upload-btn'),
  builderReferenceToolbarGenerateBtn: document.getElementById('builder-reference-toolbar-generate-btn'),
  builderReferenceToolbarToggleBtn: document.getElementById('builder-reference-toolbar-toggle-btn'),
  builderAddReferenceImageBtn: document.getElementById('builder-add-reference-image-btn'),
  builderClearReferenceBtn: document.getElementById('builder-clear-reference-btn'),
  builderReferenceDock: document.getElementById('builder-reference-dock'),
  builderReferenceDockImage: document.getElementById('builder-reference-dock-image'),
  builderReferenceDockMeta: document.getElementById('builder-reference-dock-meta'),
  builderReferenceExpandBtn: document.getElementById('builder-reference-expand-btn'),
  builderReferenceMinimizeBtn: document.getElementById('builder-reference-minimize-btn'),
  builderReferenceDockPreview: document.getElementById('builder-reference-dock-preview'),
  builderPushBtn: document.getElementById('builder-push-btn'),
  builderSaveHtmlBtn: document.getElementById('builder-save-html-btn'),
  builderSaveJsonBtn: document.getElementById('builder-save-json-btn'),
  builderClearBtn: document.getElementById('builder-clear-btn'),
  builderPrompt: document.getElementById('builder-prompt'),
  builderGenerateBtn: document.getElementById('builder-generate-btn'),
  builderSaveAgentFileBtn: document.getElementById('builder-save-agent-file-btn'),
  builderAgentNote: document.getElementById('builder-agent-note'),
  builderInspector: document.getElementById('builder-inspector'),
  builderLockPill: document.getElementById('builder-lock-pill'),
  builderPropText: document.getElementById('builder-prop-text'),
  builderPropX: document.getElementById('builder-prop-x'),
  builderPropY: document.getElementById('builder-prop-y'),
  builderPropW: document.getElementById('builder-prop-w'),
  builderPropH: document.getElementById('builder-prop-h'),
  builderPropBg: document.getElementById('builder-prop-bg'),
  builderPropColor: document.getElementById('builder-prop-color'),
  builderPropRadius: document.getElementById('builder-prop-radius'),
  builderPropFont: document.getElementById('builder-prop-font'),
  builderDuplicateBtn: document.getElementById('builder-duplicate-btn'),
  builderDeleteBtn: document.getElementById('builder-delete-btn'),
  deleteFileBtn: document.getElementById('delete-file-btn'),
  terminalOutput: document.getElementById('terminal-output'),
  copyTerminalBtn: document.getElementById('copy-terminal-btn'),
  clearTerminalBtn: document.getElementById('clear-terminal-btn'),
  terminalStatusPill: document.getElementById('terminal-status-pill'),
  terminalCommand: document.getElementById('terminal-command'),
  projectPrompt: document.getElementById('project-prompt'),
  voicePromptBtn: document.getElementById('voice-prompt-btn'),
  voiceStatus: document.getElementById('voice-status'),
  builderVoicePromptBtn: document.getElementById('builder-voice-prompt-btn'),
  builderVoiceToolbarBtn: document.getElementById('builder-voice-toolbar-btn'),
  builderVoiceStatus: document.getElementById('builder-voice-status'),
  builderClearPromptBtn: document.getElementById('builder-clear-prompt-btn'),
  chatMessages: document.getElementById('chat-messages'),
  chatInput: document.getElementById('chat-input'),
  chatMicBtn: document.getElementById('chat-mic-btn'),
  sendChatBtn: document.getElementById('send-chat-btn'),
  aiVoiceToggleBtn: document.getElementById('ai-voice-toggle-btn'),
  applyTargetBadge: document.getElementById('apply-target-badge'),
  newChatBtn: document.getElementById('new-chat-btn'),
  clearChatBtn: document.getElementById('clear-chat-btn'),
  renameChatBtn: document.getElementById('rename-chat-btn'),
  deleteChatBtn: document.getElementById('delete-chat-btn'),
  chatSessionList: document.getElementById('chat-session-list'),
  chatSessionRoomBadge: document.getElementById('chat-session-room-badge'),
  chatFreshNote: document.getElementById('chat-fresh-note'),
  chatDebugBtn: document.getElementById('chat-debug-btn'),
  forceFileContextToggle: document.getElementById('force-file-context-toggle'),
  chatModeSelect: document.getElementById('chat-mode-select'),
  chatSelfCheckToggle: document.getElementById('chat-self-check-toggle'),
  chatContextNote: document.getElementById('chat-context-note'),
  toastStack: document.getElementById('toast-stack'),
  chatVoiceStatus: document.getElementById('chat-voice-status'),
  diffModal: document.getElementById('diff-modal'),
  diffMeta: document.getElementById('diff-meta'),
  diffOld: document.getElementById('diff-old'),
  diffNew: document.getElementById('diff-new'),
  diffCloseBtn: document.getElementById('diff-close-btn'),
  diffApplyBtn: document.getElementById('diff-apply-btn'),
  diffNewFileBtn: document.getElementById('diff-new-file-btn'),
  diffInsertBtn: document.getElementById('diff-insert-btn'),
  diffReplaceSelectionBtn: document.getElementById('diff-replace-selection-btn'),
  runnerUrlInput: document.getElementById('runner-url-input'),
  localCompilerUrlInput: document.getElementById('local-compiler-url-input'),
  startBuildBtn: document.getElementById('start-build-btn'),
  modelProgressWrap: document.getElementById('model-progress-wrap'),
  modelProgressText: document.getElementById('model-progress-text'),
  modelProgressFill: document.getElementById('model-progress-fill'),
  modelHelpNote: document.getElementById('model-help-note'),
  contextPreview: document.getElementById('context-preview'),
  dashboardSummary: document.getElementById('dashboard-summary'),
  taskList: document.getElementById('task-list'),
};

const state = {
  ws: null,
  wsOpen: false,
  clientId: '',
  roomCode: '',
  hostClientId: '',
  nickname: 'Host',
  roleMode: 'host',
  members: [],
  vfs: {
    'main.js': "console.log('SouthStack distributed room ready');\n",
  },
  activeFile: 'main.js',
  folders: [],
  selectedEntry: { type: 'file', path: 'main.js' },
  editor: null,
  suppressEditorChange: false,
  socketReconnectTimer: null,
  pyodide: null,
  pyodidePromise: null,
  ai: {
    engine: null,
    worker: null,
    loading: false,
    ready: false,
    selectedModel: DEFAULT_MODEL_ID,
    loadPromise: null,
    loadRequestId: 0,
    lastError: '',
    lastProgressAt: 0,
  },
  orchestration: {
    projectId: '',
    prompt: '',
    context: null,
    tasks: {},
    taskOrder: [],
    workerLoads: {},
  },
  peerExecution: {
    busy: false,
    currentTaskId: '',
  },
  rtc: {
    enabled: typeof RTCPeerConnection !== 'undefined',
    peers: {},
    config: {
      iceServers: [],
      iceCandidatePoolSize: 2,
    },
  },
  settings: {
    runnerUrl: '',
    localCompilerUrl: '',
  },
  lanInfo: null,
  voice: {
    supported: false,
    listening: false,
    recognition: null,
    target: 'prompt',
    aiVoiceEnabled: false,
    session: {
      baseText: '',
      finalText: '',
      interimText: '',
    },
  },
  execution: {
    lastRun: null,
    autoDebugBusy: false,
    lastAppliedFix: null,
  },
  builder: sanitizeBuilderState(defaultBuilderState()),
  chat: {
    messages: [],
    sending: false,
    forceFileContext: false,
    mode: 'auto',
    selfCheck: true,
    lastResetReason: '',
    sessionStore: {},
    currentSessionId: '',
    currentRoomKey: 'room:LOCAL',
    currentSessionByRoom: {},
    preview: null,
  },
  ui: {
    roomBusy: false,
    runBusy: false,
    workspaceMode: 'code',
    builderLeftPanelOpen: true,
    builderRightPanelOpen: true,
    builderFocusMode: false,
    builderZoom: 0.82,
    builderCanvasPreset: 'desktop',
    builderOptimisticPatch: null,
    builderActiveDrag: null,
    builderRemotePreviews: {},
    builderReferenceVisible: true,
    builderReferenceExpanded: false,
    builderAuthoritativeVersion: 0,
    builderLastAuthoritativeSeq: 0,
    builderCommittedDragSessions: {},
  },
  terminal: {
    lastKey: '',
    lastRepeat: 1,
    lastNode: null,
    sectionCount: 0,
  },
};

function getChatRoomKey(roomCode = state.roomCode) {
  const code = normalizeRoomCode(roomCode || '');
  return code ? `room:${code}` : 'room:LOCAL';
}

function defaultChatSessionTitle() {
  const roomKey = state.chat.currentRoomKey || getChatRoomKey();
  return roomKey === 'room:LOCAL' ? 'Local Chat' : `Room ${roomKey.replace(/^room:/, '')}`;
}

function sanitizeChatSession(raw = {}) {
  const fallbackId = crypto.randomUUID();
  return {
    id: String(raw.id || fallbackId),
    title: String(raw.title || 'Untitled Chat').slice(0, 80),
    messages: Array.isArray(raw.messages) ? raw.messages.slice(-40).map((item) => ({
      role: item?.role === 'user' ? 'user' : 'ai',
      content: String(item?.content || '').trim(),
      at: String(item?.at || ''),
    })).filter((item) => item.content) : [],
    createdAt: Number(raw.createdAt || Date.now()),
    updatedAt: Number(raw.updatedAt || Date.now()),
  };
}

function getChatSessionsForRoom(roomKey = state.chat.currentRoomKey) {
  if (!state.chat.sessionStore[roomKey]) state.chat.sessionStore[roomKey] = [];
  state.chat.sessionStore[roomKey] = state.chat.sessionStore[roomKey].map((item) => sanitizeChatSession(item));
  return state.chat.sessionStore[roomKey];
}

function syncCurrentChatSession() {
  const roomKey = state.chat.currentRoomKey || getChatRoomKey();
  const sessions = getChatSessionsForRoom(roomKey);
  if (!sessions.length) return;
  const activeId = state.chat.currentSessionId || state.chat.currentSessionByRoom[roomKey] || sessions[0].id;
  const session = sessions.find((item) => item.id === activeId) || sessions[0];
  if (!session) return;
  session.messages = state.chat.messages.slice(-40);
  session.updatedAt = Date.now();
  if (!session.title || /^Untitled Chat|^Local Chat|^Room [A-Z0-9]+$/i.test(session.title)) {
    const firstUser = session.messages.find((item) => item.role === 'user')?.content || '';
    if (firstUser.trim()) session.title = firstUser.trim().replace(/\s+/g, ' ').slice(0, 48);
  }
  state.chat.currentSessionId = session.id;
  state.chat.currentSessionByRoom[roomKey] = session.id;
  sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

function ensureChatSessionForRoom(roomKey = state.chat.currentRoomKey, options = {}) {
  const sessions = getChatSessionsForRoom(roomKey);
  if (!sessions.length) {
    const session = sanitizeChatSession({
      id: crypto.randomUUID(),
      title: options.title || defaultChatSessionTitle(),
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    sessions.unshift(session);
    state.chat.currentSessionId = session.id;
    state.chat.currentSessionByRoom[roomKey] = session.id;
  }
  return getChatSessionsForRoom(roomKey);
}

function loadChatSessionsForRoom(roomCode = state.roomCode, options = {}) {
  if (!options.skipSync) syncCurrentChatSession();
  const roomKey = getChatRoomKey(roomCode);
  state.chat.currentRoomKey = roomKey;
  const sessions = ensureChatSessionForRoom(roomKey, { title: defaultChatSessionTitle() });
  let nextId = state.chat.currentSessionByRoom[roomKey] || state.chat.currentSessionId;
  if (!sessions.some((item) => item.id === nextId)) nextId = sessions[0]?.id || '';
  state.chat.currentSessionId = nextId;
  state.chat.currentSessionByRoom[roomKey] = nextId;
  const activeSession = sessions.find((item) => item.id === nextId) || sessions[0];
  state.chat.messages = Array.isArray(activeSession?.messages) ? activeSession.messages.slice(-40) : [];
  if (el.chatSessionRoomBadge) {
    el.chatSessionRoomBadge.textContent = roomKey === 'room:LOCAL' ? 'Room: local' : `Room: ${roomKey.replace(/^room:/, '')}`;
  }
  renderChatSessions();
  renderChatMessages();
  persistState();
}

function createChatSession(options = {}) {
  const roomKey = state.chat.currentRoomKey || getChatRoomKey();
  syncCurrentChatSession();
  const session = sanitizeChatSession({
    id: crypto.randomUUID(),
    title: options.title || 'New Chat',
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  const sessions = getChatSessionsForRoom(roomKey);
  sessions.unshift(session);
  state.chat.currentSessionId = session.id;
  state.chat.currentSessionByRoom[roomKey] = session.id;
  state.chat.messages = [];
  renderChatSessions();
  renderChatMessages();
  persistState();
  return session;
}

function renderChatSessions() {
  if (!el.chatSessionList) return;
  const roomKey = state.chat.currentRoomKey || getChatRoomKey();
  const sessions = getChatSessionsForRoom(roomKey);
  el.chatSessionList.innerHTML = sessions.map((session) => {
    const active = session.id === state.chat.currentSessionId;
    const count = Array.isArray(session.messages) ? session.messages.length : 0;
    return `
      <div class="chat-session-item ${active ? 'active' : ''}" data-session-id="${escapeHtml(session.id)}">
        <div class="chat-session-title">${escapeHtml(session.title || 'Untitled Chat')}</div>
        <div class="chat-session-meta">
          <span>${count} msg • ${new Date(session.updatedAt || Date.now()).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
          <div class="chat-session-actions">
            <button type="button" data-session-action="rename" data-session-id="${escapeHtml(session.id)}">Rename</button>
            <button type="button" data-session-action="delete" data-session-id="${escapeHtml(session.id)}">Delete</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function switchChatSession(sessionId = '') {
  const roomKey = state.chat.currentRoomKey || getChatRoomKey();
  syncCurrentChatSession();
  const sessions = getChatSessionsForRoom(roomKey);
  const next = sessions.find((item) => item.id === sessionId);
  if (!next) return;
  state.chat.currentSessionId = next.id;
  state.chat.currentSessionByRoom[roomKey] = next.id;
  state.chat.messages = next.messages.slice(-40);
  state.chat.lastResetReason = '';
  renderChatSessions();
  renderChatMessages();
  persistState();
}

function renameChatSession(sessionId = state.chat.currentSessionId) {
  const roomKey = state.chat.currentRoomKey || getChatRoomKey();
  const sessions = getChatSessionsForRoom(roomKey);
  const session = sessions.find((item) => item.id === sessionId);
  if (!session) return;
  const next = window.prompt('Rename chat session', session.title || 'Untitled Chat');
  if (!next) return;
  session.title = String(next).trim().slice(0, 80) || session.title;
  session.updatedAt = Date.now();
  renderChatSessions();
  persistState();
  showToast('Chat session renamed.', 'success', 1500);
}

function deleteChatSession(sessionId = state.chat.currentSessionId) {
  const roomKey = state.chat.currentRoomKey || getChatRoomKey();
  const sessions = getChatSessionsForRoom(roomKey);
  const session = sessions.find((item) => item.id === sessionId);
  if (!session) return;
  if (!window.confirm(`Delete chat session "${session.title}"?`)) return;
  state.chat.sessionStore[roomKey] = sessions.filter((item) => item.id !== sessionId);
  ensureChatSessionForRoom(roomKey, { title: defaultChatSessionTitle() });
  const updated = getChatSessionsForRoom(roomKey);
  const next = updated[0];
  state.chat.currentSessionId = next?.id || '';
  state.chat.currentSessionByRoom[roomKey] = state.chat.currentSessionId;
  state.chat.messages = next?.messages?.slice(-40) || [];
  renderChatSessions();
  renderChatMessages();
  persistState();
  showToast('Chat session deleted.', 'info', 1500);
}

function loadPersistedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    state.nickname = String(saved.nickname || state.nickname || 'Host').slice(0, 40);
    state.roleMode = saved.roleMode === 'peer' ? 'peer' : 'host';
    if (saved.vfs && typeof saved.vfs === 'object' && Object.keys(saved.vfs).length) {
      state.vfs = saved.vfs;
    }
    if (saved.activeFile && state.vfs[saved.activeFile]) {
      state.activeFile = saved.activeFile;
    } else if (!state.vfs[state.activeFile]) {
      state.activeFile = Object.keys(state.vfs)[0];
    }
    state.folders = Array.isArray(saved.folders) ? saved.folders.map((item) => String(item || '')).filter(Boolean) : [];
    state.builder = sanitizeBuilderState(saved.builder || state.builder);
    state.ui.workspaceMode = saved.workspaceMode === 'builder' ? 'builder' : 'code';
    state.ui.builderLeftPanelOpen = saved.builderLeftPanelOpen !== false;
    state.ui.builderRightPanelOpen = saved.builderRightPanelOpen !== false;
    state.ui.builderFocusMode = !!saved.builderFocusMode;
    state.ui.builderZoom = clampNumber(saved.builderZoom, 0.35, 1.6, state.ui.builderZoom || 0.82);
    state.ui.builderCanvasPreset = ['desktop','tablet','mobile','custom'].includes(saved.builderCanvasPreset) ? saved.builderCanvasPreset : 'desktop';
    state.ui.builderReferenceVisible = saved.builderReferenceVisible !== false;
    if (saved.prompt) el.projectPrompt.value = saved.prompt;
    if (saved.builderPrompt && el.builderPrompt) el.builderPrompt.value = String(saved.builderPrompt);
    if (saved.chatInput && el.chatInput) el.chatInput.value = String(saved.chatInput);
    state.chat.forceFileContext = !!saved.forceFileContext;
    state.chat.mode = ['auto', 'standalone', 'active', 'related', 'code'].includes(saved.chatMode) ? saved.chatMode : 'auto';
    state.chat.selfCheck = saved.chatSelfCheck !== false;
    state.chat.lastResetReason = String(saved.chatLastResetReason || '');
    state.voice.aiVoiceEnabled = !!saved.aiVoiceEnabled;
    state.settings.runnerUrl = String(saved.runnerUrl || '').trim();
    state.settings.localCompilerUrl = String(saved.localCompilerUrl || '').trim();
    state.ai.selectedModel = String(saved.selectedModel || state.ai.selectedModel || DEFAULT_MODEL_ID);
    state.chat.sessionStore = saved.chatSessionStore && typeof saved.chatSessionStore === 'object' ? saved.chatSessionStore : {};
    state.chat.currentSessionByRoom = saved.chatCurrentSessionByRoom && typeof saved.chatCurrentSessionByRoom === 'object' ? saved.chatCurrentSessionByRoom : {};
    if (Array.isArray(saved.chatMessages) && saved.chatMessages.length) {
      state.chat.sessionStore['room:LOCAL'] = [sanitizeChatSession({
        id: crypto.randomUUID(),
        title: 'Imported Local Chat',
        messages: saved.chatMessages,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      })];
    }
    if (el.runnerUrlInput) el.runnerUrlInput.value = state.settings.runnerUrl;
    if (el.localCompilerUrlInput) el.localCompilerUrlInput.value = state.settings.localCompilerUrl;
    if (el.chatModeSelect) el.chatModeSelect.value = state.chat.mode;
    if (el.chatSelfCheckToggle) el.chatSelfCheckToggle.checked = !!state.chat.selfCheck;
    loadChatSessionsForRoom('', { skipSync: true });
  } catch (_error) {}
}

function persistState() {
  syncCurrentChatSession();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
    nickname: state.nickname,
    roleMode: state.roleMode,
    vfs: state.vfs,
    activeFile: state.activeFile,
    builder: sanitizeBuilderState(state.builder),
    workspaceMode: state.ui.workspaceMode,
    builderLeftPanelOpen: state.ui.builderLeftPanelOpen,
    builderRightPanelOpen: state.ui.builderRightPanelOpen,
    builderFocusMode: state.ui.builderFocusMode,
    builderZoom: state.ui.builderZoom,
    builderCanvasPreset: state.ui.builderCanvasPreset,
    builderReferenceVisible: state.ui.builderReferenceVisible,
    prompt: el.projectPrompt.value,
    builderPrompt: el.builderPrompt?.value || state.builder.prompt || '',
    chatInput: el.chatInput?.value || '',
    forceFileContext: state.chat.forceFileContext,
    chatMode: state.chat.mode,
    chatSelfCheck: state.chat.selfCheck,
    chatLastResetReason: state.chat.lastResetReason,
    aiVoiceEnabled: state.voice.aiVoiceEnabled,
    runnerUrl: state.settings.runnerUrl,
    localCompilerUrl: state.settings.localCompilerUrl,
    selectedModel: state.ai.selectedModel,
    folders: state.folders.slice(),
    chatSessionStore: state.chat.sessionStore,
    chatCurrentSessionByRoom: state.chat.currentSessionByRoom,
  }));
  } catch (error) {
    console.warn('Persist state failed:', error?.message || error);
  }
}

function populateModelOptions() {
  if (!el.modelSelect) return;
  el.modelSelect.innerHTML = MODEL_CATALOG.map((model) => (
    `<option value="${esc(model.id)}">${esc(model.label)} — ${esc(model.tier)}</option>`
  )).join('');
  const ids = new Set(MODEL_CATALOG.map((item) => item.id));
  if (!ids.has(state.ai.selectedModel)) state.ai.selectedModel = DEFAULT_MODEL_ID;
  el.modelSelect.value = state.ai.selectedModel;
}

function setPill(element, text) {
  if (element) element.textContent = text;
}

function showToast(message = '', kind = 'info', timeout = 2400) {
  if (!el.toastStack || !message) return;
  const toast = document.createElement('div');
  toast.className = `toast ${kind}`;
  toast.textContent = String(message);
  el.toastStack.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 180);
  }, timeout);
}

function setRoomButtonsState() {
  const busy = !!state.ui.roomBusy;
  if (el.createRoomBtn) el.createRoomBtn.disabled = busy || !state.wsOpen;
  if (el.joinRoomBtn) el.joinRoomBtn.disabled = busy || !state.wsOpen;
  if (el.leaveRoomBtn) el.leaveRoomBtn.disabled = busy || !state.roomCode;
}

function setRunButtonState() {
  if (!el.runFileBtn) return;
  const inBuilder = state.ui.workspaceMode === 'builder';
  el.runFileBtn.disabled = !!state.ui.runBusy || inBuilder;
  el.runFileBtn.textContent = state.ui.runBusy ? 'Running…' : (inBuilder ? 'Run (Code Only)' : 'Run');
  el.runFileBtn.classList.toggle('run-active', !!state.ui.runBusy);
}

function setChatUiState() {
  const busy = !!state.chat.sending;
  if (el.sendChatBtn) {
    el.sendChatBtn.disabled = busy;
    el.sendChatBtn.textContent = busy ? 'Sending…' : 'Send';
  }
  if (el.chatMicBtn) el.chatMicBtn.disabled = busy;
  if (el.chatModeSelect) el.chatModeSelect.disabled = busy;
  if (el.chatSelfCheckToggle) el.chatSelfCheckToggle.disabled = busy;
  if (el.newChatBtn) el.newChatBtn.disabled = busy;
  if (el.clearChatBtn) el.clearChatBtn.disabled = busy;
  updateChatContextHint();
  updateFreshChatNote();
}

function setForceFileContextUi() {
  if (el.forceFileContextToggle) el.forceFileContextToggle.checked = !!state.chat.forceFileContext;
}

function updateChatContextHint(intent = null, plan = null) {
  if (!el.chatContextNote) return;
  const mode = state.chat.mode || 'auto';
  if (plan && plan.summary) {
    el.chatContextNote.textContent = plan.summary;
    return;
  }
  if (mode === 'standalone') {
    el.chatContextNote.textContent = 'Standalone mode answers fresh questions without using editor files.';
    return;
  }
  if (mode === 'active') {
    el.chatContextNote.textContent = `Active-file mode always includes ${state.activeFile || 'the open file'}.`;
    return;
  }
  if (mode === 'related') {
    el.chatContextNote.textContent = 'Related-files mode includes the active file plus nearby files when they look relevant.';
    return;
  }
  if (mode === 'code') {
    el.chatContextNote.textContent = 'Code-only mode pushes the model to answer with code first and minimal explanation.';
    return;
  }
  el.chatContextNote.textContent = intent === 'standalone'
    ? 'Auto mode kept this prompt standalone.'
    : 'Auto mode will include only the file context that seems useful for this request.';
}

function applyChatPreset(kind = '') {
  const file = state.activeFile || 'current file';
  const presets = {
    explain: `Explain the active file ${file}. Summarize what it does, main risks, and the next improvement.`,
    refactor: `Refactor the active file ${file} for readability and maintainability. Return the full improved file in a fenced code block.`,
    tests: `Write tests for the active file ${file}. Return the most appropriate test file in a fenced code block.`,
    fresh: `Generate a fresh standalone implementation for ${file}. Return only the full code in a fenced code block.`,
  };
  if (!presets[kind] || !el.chatInput) return;
  el.chatInput.value = presets[kind];
  state.chat.forceFileContext = kind !== 'fresh';
  state.chat.mode = kind === 'fresh' ? 'standalone' : 'active';
  if (el.chatModeSelect) el.chatModeSelect.value = state.chat.mode;
  setForceFileContextUi();
  updateChatContextHint(kind === 'fresh' ? 'standalone' : kind);
  persistState();
  el.chatInput.focus();
  showToast(`Prepared ${kind} prompt.`, 'info', 1800);
}

function normalizePath(input = '') {
  return String(input || '').replace(/\\+/g, '/').replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/').trim();
}

function normalizeFolderPath(input = '') {
  return normalizePath(input).replace(/\/$/, '');
}

function ensureFolderAncestors(pathname = '') {
  const normalized = normalizeFolderPath(pathname);
  if (!normalized) return;
  const parts = normalized.split('/').filter(Boolean);
  let cursor = '';
  parts.forEach((part) => {
    cursor = cursor ? `${cursor}/${part}` : part;
    if (!state.folders.includes(cursor)) state.folders.push(cursor);
  });
}

function ensureFoldersFromFiles() {
  Object.keys(state.vfs).forEach((filename) => {
    const normalized = normalizePath(filename);
    const parts = normalized.split('/');
    if (parts.length > 1) ensureFolderAncestors(parts.slice(0, -1).join('/'));
  });
  state.folders = Array.from(new Set(state.folders.map((item) => normalizeFolderPath(item)).filter(Boolean))).sort();
}

function getFolderChildren(folderPath = '') {
  const prefix = folderPath ? `${folderPath}/` : '';
  const folders = state.folders
    .filter((item) => {
      if (!prefix) return !item.includes('/');
      return item.startsWith(prefix) && !item.slice(prefix.length).includes('/');
    })
    .sort();
  const files = Object.keys(state.vfs)
    .filter((filename) => {
      const normalized = normalizePath(filename);
      if (!prefix) return !normalized.includes('/');
      return normalized.startsWith(prefix) && !normalized.slice(prefix.length).includes('/');
    })
    .sort();
  return { folders, files };
}

function escapeHtml(text = '') {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function refreshApplyTargetBadge() {
  if (!el.applyTargetBadge) return;
  el.applyTargetBadge.textContent = `Target: ${state.activeFile || 'none'}`;
}

function updateRoomPanelMeta() {
  if (el.participantCount) el.participantCount.textContent = String(Math.max(1, state.members.length || (state.roomCode ? 1 : 1)));
  if (el.collabConnectionPill) {
    const connected = state.roomCode && state.wsOpen;
    el.collabConnectionPill.textContent = connected ? 'Connected' : (state.wsOpen ? 'Ready' : 'Offline');
    el.collabConnectionPill.className = `status-pill small-pill ${connected ? 'success' : 'neutral'}`;
  }
}

function updateTerminalMeta(status = '', command = '') {
  if (el.terminalStatusPill && status) {
    el.terminalStatusPill.textContent = status;
    const tone = /error/i.test(status) ? 'danger' : /warn/i.test(status) ? 'warning' : /success|ready|done/i.test(status) ? 'success' : 'neutral';
    el.terminalStatusPill.className = `status-pill small-pill ${tone}`;
  }
  if (el.terminalCommand && command) el.terminalCommand.textContent = command;
}

function formatTerminalTime(date = new Date()) {
  try {
    return new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(date);
  } catch (_error) {
    return date.toLocaleTimeString();
  }
}

function resetTerminalRepeatState() {
  state.terminal.lastKey = '';
  state.terminal.lastRepeat = 1;
  state.terminal.lastNode = null;
}

function buildTerminalEntry(text, kind = 'info', options = {}) {
  const entry = document.createElement('div');
  entry.className = `terminal-entry log-${kind}${options.section ? ' terminal-section' : ''}`;
  entry.dataset.kind = kind;

  const header = document.createElement('div');
  header.className = 'terminal-entry-header';

  const meta = document.createElement('div');
  meta.className = 'terminal-entry-meta';

  const badge = document.createElement('span');
  badge.className = 'terminal-kind-badge';
  badge.textContent = options.label || (options.section ? 'section' : kind);

  const time = document.createElement('span');
  time.className = 'terminal-time';
  time.textContent = formatTerminalTime(options.at || new Date());

  const repeat = document.createElement('span');
  repeat.className = 'terminal-repeat-badge hidden';

  meta.appendChild(badge);
  meta.appendChild(time);
  meta.appendChild(repeat);
  header.appendChild(meta);

  const message = document.createElement('div');
  message.className = 'terminal-entry-message';
  message.textContent = String(text || '');

  entry.appendChild(header);
  entry.appendChild(message);
  entry.__repeatBadge = repeat;
  entry.__messageNode = message;
  return entry;
}

function trimTerminalEntries(maxEntries = 320) {
  if (!el.terminalOutput) return;
  while (el.terminalOutput.childElementCount > maxEntries) {
    if (state.terminal.lastNode === el.terminalOutput.firstElementChild) resetTerminalRepeatState();
    el.terminalOutput.removeChild(el.terminalOutput.firstElementChild);
  }
}

function terminalSection(title, kind = 'accent') {
  state.terminal.sectionCount += 1;
  resetTerminalRepeatState();
  const entry = buildTerminalEntry(title, kind, { section: true, label: `section ${state.terminal.sectionCount}` });
  el.terminalOutput.appendChild(entry);
  trimTerminalEntries();
  el.terminalOutput.scrollTop = el.terminalOutput.scrollHeight;
  if (kind === 'error') updateTerminalMeta('Error');
  else if (kind === 'warn') updateTerminalMeta('Warning');
  else if (kind === 'success') updateTerminalMeta('Success');
  else updateTerminalMeta('Running');
}

function terminalLine(text, kind = 'info', options = {}) {
  const message = String(text ?? '').replace(/\r\n/g, '\n').trimEnd();
  if (!message) return;
  const key = `${kind}::${message}`;
  if (!options.noDedup && state.terminal.lastNode && state.terminal.lastKey === key) {
    state.terminal.lastRepeat += 1;
    if (state.terminal.lastNode.__repeatBadge) {
      state.terminal.lastNode.__repeatBadge.classList.remove('hidden');
      state.terminal.lastNode.__repeatBadge.textContent = `×${state.terminal.lastRepeat}`;
    }
    el.terminalOutput.scrollTop = el.terminalOutput.scrollHeight;
    if (kind === 'error') updateTerminalMeta('Error');
    else if (kind === 'success') updateTerminalMeta('Success');
    else if (kind === 'warn') updateTerminalMeta('Warning');
    else if (kind === 'accent') updateTerminalMeta('Running');
    return;
  }
  const entry = buildTerminalEntry(message, kind, options);
  el.terminalOutput.appendChild(entry);
  state.terminal.lastKey = key;
  state.terminal.lastRepeat = 1;
  state.terminal.lastNode = entry;
  trimTerminalEntries();
  el.terminalOutput.scrollTop = el.terminalOutput.scrollHeight;
  if (kind === 'error') updateTerminalMeta('Error');
  else if (kind === 'success') updateTerminalMeta('Success');
  else if (kind === 'warn') updateTerminalMeta('Warning');
  else if (kind === 'accent') updateTerminalMeta('Running');
}

function rememberExecution(result = {}) {
  state.execution.lastRun = {
    file: result.file || state.activeFile || '',
    stdout: String(result.stdout || ''),
    stderr: String(result.stderr || ''),
    compileStderr: String(result.compileStderr || ''),
    source: String(result.source || ''),
    ok: !!result.ok,
    capturedAt: Date.now(),
  };
  const command = `${state.execution.lastRun.file || state.activeFile || 'file'} • ${state.execution.lastRun.source || 'runner'}`;
  const status = state.execution.lastRun.ok ? 'Success' : (getLatestExecutionIssue() ? 'Error' : 'Done');
  updateTerminalMeta(status, command);
}

function getLatestExecutionIssue() {
  const run = state.execution.lastRun;
  if (!run) return '';
  const parts = [run.compileStderr, run.stderr].map((item) => String(item || '').trim()).filter(Boolean);
  return parts.join('\n\n').trim();
}

function setAutoDebugButtonState() {
  if (!el.autoDebugBtn) return;
  const busy = !!state.execution.autoDebugBusy;
  el.autoDebugBtn.disabled = busy;
  el.autoDebugBtn.textContent = busy ? 'Debugging…' : 'Auto Debug';
}

function applyGeneratedCodeToActiveFile(code = '') {
  const file = state.activeFile;
  if (!file) return;
  state.vfs[file] = code;
  state.selectedEntry = { type: 'file', path: file };
  persistState();
  renderFiles();
  if (state.editor) {
    state.suppressEditorChange = true;
    state.editor.setValue(code);
    state.suppressEditorChange = false;
  }
}

function setVoiceStatus(text, kind = 'muted', target = 'prompt') {
  const node = target === 'chat' ? el.chatVoiceStatus : (target === 'builder' ? el.builderVoiceStatus : el.voiceStatus);
  if (!node) return;
  node.textContent = text;
  node.className = 'helper-note';
  if (kind === 'ready') node.classList.add('ready');
  if (kind === 'listening') node.classList.add('listening');
  if (kind === 'error') node.classList.add('error');
}

function getVoiceField(target = 'prompt') {
  if (target === 'chat') return el.chatInput;
  if (target === 'builder') return el.builderPrompt;
  return el.projectPrompt;
}

function summarizeVoiceCapture(text = '', label = 'Voice prompt ready.') {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return label;
  const clipped = normalized.length > 72 ? `${normalized.slice(0, 69)}...` : normalized;
  return `${label} Heard: ${clipped}`;
}

function stripForSpeech(text = '') {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, 'Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#>*_~\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function speakAssistantText(text = '') {
  if (!state.voice.aiVoiceEnabled || !('speechSynthesis' in window)) return;
  const clean = stripForSpeech(text).slice(0, 1200);
  if (!clean) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-US';
    window.speechSynthesis.speak(utterance);
  } catch (_error) {}
}

function refreshAiVoiceToggle() {
  if (!el.aiVoiceToggleBtn) return;
  el.aiVoiceToggleBtn.textContent = state.voice.aiVoiceEnabled ? '🔊 AI Voice ON' : '🔇 AI Voice OFF';
}

function initVoicePrompt() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setVoiceStatus('Voice prompt is not supported in this browser.', 'error', 'prompt');
    setVoiceStatus('Builder voice prompt is not supported in this browser.', 'error', 'builder');
    setVoiceStatus('Mic is not supported in this browser.', 'error', 'chat');
    if (el.voicePromptBtn) el.voicePromptBtn.disabled = true;
    if (el.builderVoicePromptBtn) el.builderVoicePromptBtn.disabled = true;
    if (el.builderVoiceToolbarBtn) el.builderVoiceToolbarBtn.disabled = true;
    if (el.chatMicBtn) el.chatMicBtn.disabled = true;
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => {
    state.voice.listening = true;
    state.voice.session.finalText = '';
    state.voice.session.interimText = '';
    const target = state.voice.target || 'prompt';
    if (target === 'chat') {
      setVoiceStatus('Listening… speak your chat message.', 'listening', 'chat');
      if (el.chatMicBtn) el.chatMicBtn.textContent = '⏹ Stop Mic';
    } else if (target === 'builder') {
      setVoiceStatus('Listening… speak your builder prompt.', 'listening', 'builder');
      if (el.builderVoicePromptBtn) el.builderVoicePromptBtn.textContent = '⏹ Stop Voice';
      if (el.builderVoiceToolbarBtn) el.builderVoiceToolbarBtn.textContent = '⏹ Stop Prompt';
    } else {
      setVoiceStatus('Listening… speak your project prompt.', 'listening', 'prompt');
      if (el.voicePromptBtn) el.voicePromptBtn.textContent = '⏹ Stop Voice';
    }
  };
  recognition.onresult = (event) => {
    let finalText = '';
    let interimText = '';
    for (let index = 0; index < event.results.length; index += 1) {
      const phrase = String(event.results[index]?.[0]?.transcript || '').trim();
      if (!phrase) continue;
      if (event.results[index].isFinal) finalText += `${phrase} `;
      else interimText += `${phrase} `;
    }
    state.voice.session.finalText = finalText.trim();
    state.voice.session.interimText = interimText.trim();
    const target = state.voice.target || 'prompt';
    const field = getVoiceField(target);
    if (!field) return;
    const combined = [
      ...(target === 'chat' ? [state.voice.session.baseText] : []),
      state.voice.session.finalText,
      state.voice.session.interimText,
    ].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    field.value = combined;
    if (target === 'builder') state.builder.prompt = combined;
    if (target === 'chat') {
      setVoiceStatus(summarizeVoiceCapture(combined, 'Mic active.'), 'listening', 'chat');
    } else if (target === 'builder') {
      setVoiceStatus(summarizeVoiceCapture(combined, 'Listening for your builder prompt.'), 'listening', 'builder');
    } else {
      setVoiceStatus(summarizeVoiceCapture(combined, 'Listening for your project prompt.'), 'listening', 'prompt');
    }
    persistState();
  };
  recognition.onend = () => {
    const target = state.voice.target || 'prompt';
    const field = getVoiceField(target);
    state.voice.listening = false;
    state.voice.session.baseText = field?.value || '';
    state.voice.session.finalText = '';
    state.voice.session.interimText = '';
    if (target === 'chat') {
      setVoiceStatus(summarizeVoiceCapture(field?.value || '', 'Mic ready.'), 'ready', 'chat');
      if (el.chatMicBtn) el.chatMicBtn.textContent = '🎤 Mic';
    } else if (target === 'builder') {
      setVoiceStatus(summarizeVoiceCapture(field?.value || '', 'Builder voice prompt ready.'), 'ready', 'builder');
      if (el.builderVoicePromptBtn) el.builderVoicePromptBtn.textContent = '🎤 Voice Prompt';
      if (el.builderVoiceToolbarBtn) el.builderVoiceToolbarBtn.textContent = '🎤 Prompt';
    } else {
      setVoiceStatus(summarizeVoiceCapture(field?.value || '', 'Voice prompt ready.'), 'ready', 'prompt');
      if (el.voicePromptBtn) el.voicePromptBtn.textContent = '🎤 Voice Prompt';
    }
    persistState();
  };
  recognition.onerror = (event) => {
    const target = state.voice.target || 'prompt';
    state.voice.listening = false;
    state.voice.session.finalText = '';
    state.voice.session.interimText = '';
    setVoiceStatus(`Voice error: ${event.error || 'unknown error'}.`, 'error', target);
    if (el.voicePromptBtn) el.voicePromptBtn.textContent = '🎤 Voice Prompt';
    if (el.builderVoicePromptBtn) el.builderVoicePromptBtn.textContent = '🎤 Voice Prompt';
    if (el.builderVoiceToolbarBtn) el.builderVoiceToolbarBtn.textContent = '🎤 Prompt';
    if (el.chatMicBtn) el.chatMicBtn.textContent = '🎤 Mic';
  };
  state.voice.supported = true;
  state.voice.recognition = recognition;
  setVoiceStatus('Voice prompt ready.', 'ready', 'prompt');
  setVoiceStatus('Builder voice prompt ready.', 'ready', 'builder');
  setVoiceStatus('Mic ready.', 'ready', 'chat');
}

function toggleVoiceInput(target = 'prompt') {
  if (!state.voice.recognition) {
    initVoicePrompt();
    if (!state.voice.recognition) return;
  }
  if (state.voice.listening) {
    if (state.voice.target !== target) {
      try { state.voice.recognition.stop(); } catch {}
      state.voice.listening = false;
    } else {
      state.voice.recognition.stop();
      return;
    }
  }
  state.voice.target = target;
  const field = getVoiceField(target);
  state.voice.session.baseText = target === 'chat' ? String(field?.value || '').trim() : '';
  if (field && target !== 'chat') field.value = '';
  if (target === 'builder') {
    state.builder.prompt = '';
    persistState();
  }
  state.voice.session.finalText = '';
  state.voice.session.interimText = '';
  try {
    state.voice.recognition.start();
  } catch (error) {
    setVoiceStatus(error?.message || 'Voice prompt failed to start.', 'error', target);
  }
}


function setModelHelp(message = '', kind = 'info') {
  if (!el.modelHelpNote) return;
  el.modelHelpNote.textContent = String(message || 'Start with Qwen 0.5B. First-time load downloads model files on each laptop.');
  el.modelHelpNote.classList.remove('ready', 'error', 'listening');
  if (kind === 'success') el.modelHelpNote.classList.add('ready');
  if (kind === 'error') el.modelHelpNote.classList.add('error');
}

function updateModelActionButtons() {
  const loading = !!state.ai.loading;
  if (el.loadModelBtn) {
    el.loadModelBtn.disabled = loading;
    el.loadModelBtn.textContent = loading ? 'Loading…' : (state.ai.ready ? 'Reload Model' : 'Load Model');
  }
  if (el.retryModelBtn) el.retryModelBtn.disabled = loading;
  if (el.cancelModelBtn) el.cancelModelBtn.disabled = !loading;
  if (el.modelDiagnosticsBtn) el.modelDiagnosticsBtn.disabled = false;
}

function resetAiRuntime(reason = '') {
  try { state.ai.worker?.terminate?.(); } catch (_error) {}
  state.ai.worker = null;
  state.ai.engine = null;
  state.ai.ready = false;
  if (reason) state.ai.lastError = String(reason);
}

function cancelModelLoad(message = 'Model load cancelled.') {
  if (!state.ai.loading) return;
  state.ai.loadRequestId += 1;
  state.ai.loading = false;
  state.ai.loadPromise = null;
  resetAiRuntime(message);
  setModelProgress(message, 0, true);
  setModelHelp('You can retry model loading after cancelling.', 'error');
  terminalLine(message, 'warn');
  updateStatusPills();
}

async function fetchModelPreflight(options = {}) {
  const useCache = options.useCache !== false;
  const background = !!options.background;
  const now = Date.now();

  if (useCache && modelPreflightCache.data && now - modelPreflightCache.fetchedAt < MODEL_PREFLIGHT_CACHE_MS) {
    return modelPreflightCache.data;
  }
  if (modelPreflightCache.promise) return modelPreflightCache.promise;

  modelPreflightCache.promise = (async () => {
    try {
      const response = await fetch('/api/model-preflight');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      modelPreflightCache.data = payload;
      modelPreflightCache.fetchedAt = Date.now();
      return payload;
    } catch (error) {
      const payload = { ok: false, error: error?.message || 'Preflight failed.' };
      if (!background) modelPreflightCache.data = payload;
      return payload;
    } finally {
      modelPreflightCache.promise = null;
    }
  })();

  return modelPreflightCache.promise;
}

function warmModelLoadingPath() {
  const kick = () => {
    ensureWebLLMModuleLoaded().catch(() => {});
    fetchModelPreflight({ background: true }).catch(() => {});
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(kick, { timeout: 2000 });
  } else {
    window.setTimeout(kick, 1200);
  }
}

async function runModelDiagnostics() {
  terminalSection('Model diagnostics', 'accent');
  const preflight = await fetchModelPreflight();
  const gpuExposed = !!navigator.gpu;
  terminalLine(`Diagnostics · secureContext=${window.isSecureContext} · navigator.gpu=${gpuExposed}`, gpuExposed ? 'success' : 'warn');
  if (preflight?.checks?.length) {
    preflight.checks.forEach((item) => {
      terminalLine(`Preflight ${item.name}: ${item.ok ? 'OK' : 'FAIL'}${item.status ? ` (${item.status})` : ''}${item.error ? ` — ${item.error}` : ''}`, item.ok ? 'success' : 'warn');
    });
  } else if (preflight?.error) {
    terminalLine(`Preflight failed: ${preflight.error}`, 'warn');
  }
  const secureUrl = state.lanInfo?.peerHttpsUrls?.[0] || state.lanInfo?.localHttps || location.origin;
  setModelHelp(gpuExposed ? `Diagnostics complete. For peer laptops, always open the secure URL: ${secureUrl}` : 'WebGPU is not exposed in this browser. Use Chrome/Edge, hardware acceleration, and the HTTPS LAN URL.', gpuExposed ? 'success' : 'error');
  showToast('Model diagnostics written to terminal.', 'info', 1800);
}

function updateStatusPills() {
  setPill(el.socketStatusPill, `Socket: ${state.wsOpen ? 'connected' : 'disconnected'}`);
  setPill(el.roomStatusPill, `Room: ${state.roomCode || 'none'}`);
  setPill(el.roleStatusPill, `Role: ${toTitle(state.roleMode)}`);
  setPill(el.modelStatusPill, `Model: ${state.ai.ready ? 'ready' : state.ai.loading ? 'loading' : state.ai.lastError ? 'error' : 'offline'}`);
  const activeProject = state.orchestration.projectId ? `active (${state.orchestration.projectId.slice(-4)})` : 'idle';
  setPill(el.projectStatusPill, `Project: ${activeProject}`);
  updateRoomPanelMeta();
  refreshApplyTargetBadge();
  setRoomButtonsState();
  setRunButtonState();
  setChatUiState();
  setForceFileContextUi();
  updateModelActionButtons();
}


function isRtcRelayType(type = '') {
  return [
    'snapshot_update',
    'project_context',
    'task_assign',
    'task_progress',
    'task_result',
    'task_failed',
    'terminal_note',
    'agent_log',
    'builder_action',
  ].includes(type);
}

function getRtcPeerEntry(clientId) {
  if (!clientId) return null;
  if (!state.rtc.peers[clientId]) {
    state.rtc.peers[clientId] = {
      pc: null,
      dc: null,
      connected: false,
      pendingCandidates: [],
      lastNotifiedState: '',
      offerInFlight: false,
      reconnectTimer: null,
    };
  }
  return state.rtc.peers[clientId];
}

function getRtcChannel(targetClientId = '') {
  const entry = getRtcPeerEntry(targetClientId);
  if (!entry?.dc) return null;
  if (entry.dc.readyState !== 'open') return null;
  return entry.dc;
}

function listRtcRecipientIds(payload = {}) {
  if (!state.roomCode) return [];
  if (payload.targetClientId) return [payload.targetClientId];
  if (isHostController()) {
    return state.members
      .filter((member) => member.clientId && member.clientId !== state.clientId)
      .map((member) => member.clientId);
  }
  return state.hostClientId && state.hostClientId !== state.clientId ? [state.hostClientId] : [];
}

function closeRtcPeer(targetClientId, reason = '') {
  const entry = state.rtc.peers[targetClientId];
  if (!entry) return;
  if (entry.reconnectTimer) {
    clearTimeout(entry.reconnectTimer);
    entry.reconnectTimer = null;
  }
  entry.offerInFlight = false;
  try {
    if (entry.dc) {
      entry.dc.onopen = null;
      entry.dc.onclose = null;
      entry.dc.onerror = null;
      entry.dc.onmessage = null;
      if (entry.dc.readyState !== 'closed') entry.dc.close();
    }
  } catch (_error) {}
  try {
    if (entry.pc) {
      entry.pc.onicecandidate = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.oniceconnectionstatechange = null;
      entry.pc.ondatachannel = null;
      entry.pc.close();
    }
  } catch (_error) {}
  delete state.rtc.peers[targetClientId];
  renderPeers();
  updateStatusPills();
  if (reason) terminalLine(`Direct link closed for ${targetClientId.slice(0, 8)} (${reason}).`, 'warn');
}

function closeAllRtcPeers(reason = '') {
  Object.keys(state.rtc.peers).forEach((clientId) => closeRtcPeer(clientId, reason));
}

function handleRtcStateChange(targetClientId) {
  const entry = getRtcPeerEntry(targetClientId);
  if (!entry?.pc) return;
  const stateLabel = entry.pc.connectionState || entry.pc.iceConnectionState || 'new';
  if (stateLabel === entry.lastNotifiedState) return;
  entry.lastNotifiedState = stateLabel;

  if (stateLabel === 'connected') {
    entry.connected = true;
    entry.offerInFlight = false;
    if (entry.reconnectTimer) {
      clearTimeout(entry.reconnectTimer);
      entry.reconnectTimer = null;
    }
    renderPeers();
    updateStatusPills();
    terminalLine(`WebRTC direct link ready: ${targetClientId.slice(0, 8)}`, 'success');
    return;
  }

  if (['closed', 'failed', 'disconnected'].includes(stateLabel)) {
    entry.connected = false;
    entry.offerInFlight = false;
    renderPeers();
    updateStatusPills();
    if (state.roomCode) {
      if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer);
      entry.reconnectTimer = setTimeout(() => {
        entry.reconnectTimer = null;
        if (!state.roomCode) return;
        const shouldReconnect = isHostController()
          ? state.members.some((member) => member.clientId === targetClientId)
          : state.hostClientId === targetClientId;
        if (shouldReconnect) startRtcOffer(targetClientId);
      }, 900);
    }
  }
}

function setupRtcDataChannel(targetClientId, channel) {
  const entry = getRtcPeerEntry(targetClientId);
  if (!entry) return;
  entry.dc = channel;
  channel.onopen = () => {
    entry.connected = true;
    entry.offerInFlight = false;
    renderPeers();
    updateStatusPills();
    terminalLine(`WebRTC data channel open: ${targetClientId.slice(0, 8)}`, 'success');
  };
  channel.onclose = () => {
    entry.connected = false;
    entry.offerInFlight = false;
    renderPeers();
    updateStatusPills();
  };
  channel.onerror = () => {
    entry.connected = false;
    entry.offerInFlight = false;
    renderPeers();
    updateStatusPills();
  };
  channel.onmessage = async (event) => {
    try {
      const message = JSON.parse(String(event.data || '{}'));
      await handleDirectMessage(message);
    } catch (_error) {
      terminalLine('Invalid WebRTC data message.', 'error');
    }
  };
}

function createRtcPeerConnection(targetClientId, initiator = false) {
  if (!state.rtc.enabled || !targetClientId || targetClientId === state.clientId) return null;
  const existing = state.rtc.peers[targetClientId];
  if (existing?.pc) return existing.pc;

  const entry = getRtcPeerEntry(targetClientId);
  const pc = new RTCPeerConnection(state.rtc.config);
  entry.pc = pc;
  entry.connected = false;
  entry.pendingCandidates = [];
  entry.offerInFlight = initiator;

  pc.onicecandidate = ({ candidate }) => {
    if (!candidate) return;
    sendSocketMessage({
      type: 'webrtc_signal',
      targetClientId,
      signal: { candidate },
    });
  };
  pc.onconnectionstatechange = () => handleRtcStateChange(targetClientId);
  pc.oniceconnectionstatechange = () => handleRtcStateChange(targetClientId);
  pc.ondatachannel = (event) => setupRtcDataChannel(targetClientId, event.channel);

  if (initiator) {
    const channel = pc.createDataChannel('southstack-agentic');
    setupRtcDataChannel(targetClientId, channel);
  }

  return pc;
}

async function startRtcOffer(targetClientId) {
  if (!state.rtc.enabled || !state.wsOpen || !state.roomCode) return;
  if (!isHostController()) return;
  const memberExists = state.members.some((member) => member.clientId === targetClientId);
  if (!memberExists) return;
  const entry = getRtcPeerEntry(targetClientId);
  const connectionState = entry?.pc?.connectionState || entry?.pc?.iceConnectionState || 'new';
  const dcState = entry?.dc?.readyState || 'closed';
  if (entry?.offerInFlight) return;
  if (dcState === 'open' || connectionState === 'connected') return;
  if (entry?.pc && ['new', 'connecting'].includes(connectionState)) return;
  if (entry?.dc && dcState === 'connecting') return;

  if (entry?.pc || entry?.dc) closeRtcPeer(targetClientId);
  const pc = createRtcPeerConnection(targetClientId, true);
  if (!pc) return;

  try {
    const currentEntry = getRtcPeerEntry(targetClientId);
    if (currentEntry) currentEntry.offerInFlight = true;
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendSocketMessage({
      type: 'webrtc_signal',
      targetClientId,
      signal: { description: pc.localDescription },
    });
  } catch (error) {
    terminalLine(`WebRTC offer failed for ${targetClientId.slice(0, 8)}: ${error?.message || 'unknown error'}`, 'error');
    closeRtcPeer(targetClientId);
  }
}

async function handleRtcSignal(message = {}) {
  if (!state.rtc.enabled) return;
  const sourceClientId = String(message.sourceClientId || '').trim();
  const signal = message.signal || {};
  if (!sourceClientId || sourceClientId === state.clientId) return;

  const shouldAccept = isHostController()
    ? state.members.some((member) => member.clientId === sourceClientId)
    : state.hostClientId === sourceClientId;
  if (!shouldAccept) return;

  const pc = createRtcPeerConnection(sourceClientId, false);
  const entry = getRtcPeerEntry(sourceClientId);
  if (!pc || !entry) return;

  try {
    if (signal.description) {
      const description = new RTCSessionDescription(signal.description);
      await pc.setRemoteDescription(description);
      entry.offerInFlight = false;

      if (description.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSocketMessage({
          type: 'webrtc_signal',
          targetClientId: sourceClientId,
          signal: { description: pc.localDescription },
        });
      }

      const queued = entry.pendingCandidates.splice(0);
      for (const candidate of queued) {
        try {
          await pc.addIceCandidate(candidate);
        } catch (_error) {}
      }
    }

    if (signal.candidate) {
      const candidate = new RTCIceCandidate(signal.candidate);
      if (pc.remoteDescription) await pc.addIceCandidate(candidate);
      else entry.pendingCandidates.push(candidate);
    }
  } catch (error) {
    entry.offerInFlight = false;
    terminalLine(`WebRTC signal failed for ${sourceClientId.slice(0, 8)}: ${error?.message || 'unknown error'}`, 'error');
  }
}

function syncRtcMesh() {
  if (!state.rtc.enabled) return;
  if (!state.roomCode || !state.clientId) {
    closeAllRtcPeers('room reset');
    return;
  }

  const expectedPeerIds = new Set();
  if (isHostController()) {
    state.members
      .filter((member) => member.clientId && member.clientId !== state.clientId)
      .forEach((member) => expectedPeerIds.add(member.clientId));
  } else if (state.hostClientId && state.hostClientId !== state.clientId) {
    expectedPeerIds.add(state.hostClientId);
  }

  Object.keys(state.rtc.peers).forEach((clientId) => {
    if (!expectedPeerIds.has(clientId)) closeRtcPeer(clientId);
  });

  if (isHostController()) {
    expectedPeerIds.forEach((clientId) => {
      const channel = getRtcChannel(clientId);
      if (!channel) startRtcOffer(clientId);
    });
  }
}

async function handleDirectMessage(message = {}) {
  if (message.targetClientId && message.targetClientId !== state.clientId) return;
  await handleSocketMessage({ ...message, transport: 'webrtc' });
}

function sendSocketMessage(payload) {
  if (!state.ws || state.ws.readyState !== WebSocket.OPEN) return false;
  state.ws.send(JSON.stringify(payload));
  return true;
}

function sendMessage(payload) {
  if (!payload || !payload.type) return false;
  if (!isRtcRelayType(payload.type) || !state.rtc.enabled || !state.roomCode) {
    return sendSocketMessage(payload);
  }

  const recipientIds = listRtcRecipientIds(payload);
  if (!recipientIds.length) return sendSocketMessage(payload);

  let delivered = false;
  for (const recipientId of recipientIds) {
    const channel = getRtcChannel(recipientId);
    if (channel) {
      const directPayload = {
        ...payload,
        targetClientId: recipientId,
        sourceClientId: state.clientId,
        roomCode: state.roomCode,
      };
      try {
        channel.send(JSON.stringify(directPayload));
        delivered = true;
      } catch (_error) {}
    } else {
      sendSocketMessage({ ...payload, targetClientId: recipientId });
      delivered = true;
    }
  }
  return delivered;
}

function isHostController() {
  return state.roomCode && state.clientId && state.clientId === state.hostClientId && state.roleMode === 'host';
}

function getHostMember() {
  return state.members.find((member) => member.clientId === state.hostClientId) || null;
}

function getEmptyChatMessage() {
  if (state.chat.lastResetReason === 'new') {
    return 'Fresh chat ready. Recommended: ask standalone questions first, then switch to Active file only when you want file-aware help.';
  }
  if (state.chat.lastResetReason === 'clear') {
    return 'Chat cleared. Ask a new question, or press New Chat for a full fresh-start reset.';
  }
  return 'Load the model, then chat with the local agent using text or voice.';
}

function updateFreshChatNote() {
  if (!el.chatFreshNote) return;
  const mode = state.chat.mode || 'auto';
  const forced = !!state.chat.forceFileContext;
  const base = forced || mode === 'active' || mode === 'related'
    ? 'Fresh tip: for new generic questions, press New Chat and use Standalone or Auto mode.'
    : 'Fresh tip: New Chat resets conversation context for cleaner answers.';
  el.chatFreshNote.innerHTML = `${base} <strong>Clear</strong> keeps your current mode but wipes only the current chat session history.`;
}

function resetChatForFreshStart() {
  createChatSession({ title: 'New Chat' });
  state.chat.forceFileContext = false;
  state.chat.mode = 'standalone';
  state.chat.selfCheck = true;
  state.chat.lastResetReason = 'new';
  if (el.chatInput) el.chatInput.value = '';
  if (el.chatModeSelect) el.chatModeSelect.value = 'standalone';
  if (el.chatSelfCheckToggle) el.chatSelfCheckToggle.checked = true;
  setForceFileContextUi();
  updateChatContextHint('standalone');
  updateFreshChatNote();
  renderChatMessages();
  renderChatSessions();
  persistState();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  showToast('Started a fresh chat session. Standalone mode is recommended for new questions.', 'success', 2100);
}

function clearChatHistory() {
  state.chat.messages = [];
  state.chat.lastResetReason = 'clear';
  renderChatMessages();
  updateFreshChatNote();
  persistState();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  showToast('Cleared current chat history.', 'info', 1500);
}

function getCurrentChatSessionTitle() {
  const sessions = getChatSessionsForRoom();
  return sessions.find((item) => item.id === state.chat.currentSessionId)?.title || 'Untitled Chat';
}

function renderChatMessages() {
  if (!el.chatMessages) return;
  if (!state.chat.messages.length) {
    el.chatMessages.innerHTML = `<div class="chat-empty">${getEmptyChatMessage()}</div>`;
    return;
  }
  el.chatMessages.innerHTML = state.chat.messages.map((message, index) => {
    const draftCode = message.role === 'ai' ? extractCodeCandidateFromChatMessage(message.content || '') : '';
    const actions = message.role === 'ai'
      ? `<div class="chat-msg-actions">${draftCode ? `
          <button data-chat-action="apply" data-chat-index="${index}">Apply to ${escapeHtml(state.activeFile || 'file')}</button>
          <button data-chat-action="new-file" data-chat-index="${index}">Apply as new file</button>
          <button data-chat-action="preview" data-chat-index="${index}">Preview diff</button>
          <button data-chat-action="insert" data-chat-index="${index}">Insert at cursor</button>
          <button data-chat-action="replace-selection" data-chat-index="${index}">Replace selected code</button>
          <button data-chat-action="copy" data-chat-index="${index}">Copy draft</button>` : `<button data-chat-action="copy-text" data-chat-index="${index}">Copy reply</button>`}</div>`
      : '';
    return `
      <div class="chat-msg ${message.role === 'user' ? 'user' : 'ai'}">
        <div class="chat-msg-head">
          <span>${message.role === 'user' ? 'You' : 'WebLLM Agent'} • ${escapeHtml(getCurrentChatSessionTitle())}</span>
          <span>${esc(message.at || '')}</span>
        </div>
        <div class="chat-msg-body">${renderChatMessageBody(message.content || '')}</div>
        ${actions}
      </div>
    `;
  }).join('');
  el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
}

function addChatMessage(role, content) {
  const text = String(content || '').trim();
  if (!text) return null;
  const message = {
    role,
    content: text,
    at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  state.chat.lastResetReason = '';
  state.chat.messages.push(message);
  state.chat.messages = state.chat.messages.slice(-40);
  syncCurrentChatSession();
  renderChatSessions();
  renderChatMessages();
  persistState();
  return message;
}

function renderChatMessageBody(content = '') {
  const raw = String(content || '');
  const blocks = [];
  let text = raw.replace(/```([\w-]+)?\n?([\s\S]*?)```/g, (_m, _lang, code) => {
    const token = `__CODE_BLOCK_${blocks.length}__`;
    blocks.push(`<pre><code>${escapeHtml(String(code || '').trim())}</code></pre>`);
    return token;
  });
  text = escapeHtml(text);
  text = text.replace(/`([^`\n]+)`/g, (_m, code) => `<span class="inline-code">${escapeHtml(code)}</span>`);
  text = text.replace(/\n\n/g, '</p><p>');
  text = text.replace(/\n/g, '<br>');
  blocks.forEach((block, index) => {
    text = text.replace(`__CODE_BLOCK_${index}__`, block);
  });
  return `<p>${text}</p>`;
}

function extractCodeCandidateFromChatMessage(content = '') {
  const raw = String(content || '').trim();
  const fenced = raw.match(/```[\w-]*\n([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  if (/\b(function|class|const|let|var|import|export|def |public class|#include|<html|body\s*\{|SELECT\b|package main|fn main)\b/i.test(raw)) {
    return raw;
  }
  return '';
}

function getChatDraft(index) {
  const message = state.chat.messages[index];
  const raw = extractCodeCandidateFromChatMessage(message?.content || '');
  return raw ? sanitizeGeneratedCode(raw, { file: state.activeFile }) : '';
}

function applyChatDraft(index) {
  const draft = getChatDraft(index);
  if (!draft) {
    alert('No code draft found in that reply.');
    return;
  }
  applyGeneratedCodeToActiveFile(draft);
  scheduleSnapshotPush();
  terminalLine(`Applied chat draft to ${state.activeFile}.`, 'success');
  showToast(`Applied draft to ${state.activeFile}.`, 'success', 1800);
}

function suggestNewFileNameFromDraft(index, draft = '') {
  const active = state.activeFile || 'generated.txt';
  const pieces = active.split('/');
  const original = pieces.pop() || 'generated.txt';
  const dir = pieces.join('/');
  const dot = original.lastIndexOf('.');
  const stem = dot > 0 ? original.slice(0, dot) : original;
  const ext = dot > 0 ? original.slice(dot) : '.txt';
  return normalizePath(`${dir ? `${dir}/` : ''}${stem}-ai-${index + 1}${ext}`);
}

function applyDraftAsNewFile(index) {
  const draft = getChatDraft(index);
  if (!draft) {
    alert('No code draft found in that reply.');
    return;
  }
  const suggestion = suggestNewFileNameFromDraft(index, draft);
  const name = normalizePath(window.prompt('New file name', suggestion) || '');
  if (!name) return;
  if (state.vfs[name] && !window.confirm(`${name} already exists. Overwrite it?`)) return;
  const folder = name.includes('/') ? name.split('/').slice(0, -1).join('/') : '';
  if (folder) ensureFolderAncestors(folder);
  state.vfs[name] = draft;
  state.selectedEntry = { type: 'file', path: name };
  state.activeFile = name;
  persistState();
  renderFiles();
  switchFile(name);
  scheduleSnapshotPush();
  terminalLine(`Created ${name} from AI draft.`, 'success');
  showToast(`Applied draft as new file: ${name}.`, 'success', 1800);
}

function insertDraftAtCursor(index) {
  const draft = getChatDraft(index);
  if (!draft || !state.editor || !window.monaco) {
    alert('Open the editor to insert code.');
    return;
  }
  const position = state.editor.getPosition();
  const range = new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column);
  state.editor.executeEdits('chat-insert-draft', [{ range, text: draft, forceMoveMarkers: true }]);
  state.vfs[state.activeFile] = state.editor.getValue();
  persistState();
  scheduleSnapshotPush();
  showToast('Inserted AI draft at cursor.', 'success', 1700);
}

function replaceSelectionWithDraft(index) {
  const draft = getChatDraft(index);
  if (!draft || !state.editor) {
    alert('Open the editor to replace selected code.');
    return;
  }
  const selection = state.editor.getSelection();
  if (!selection || selection.isEmpty()) {
    alert('Select some code in the editor first.');
    return;
  }
  state.editor.executeEdits('chat-replace-selection', [{ range: selection, text: draft, forceMoveMarkers: true }]);
  state.vfs[state.activeFile] = state.editor.getValue();
  persistState();
  scheduleSnapshotPush();
  showToast('Replaced selected code with AI draft.', 'success', 1700);
}

function buildPreviewText(base = '', draft = '') {
  const oldLines = String(base || '').split('\n');
  const newLines = String(draft || '').split('\n');
  const max = Math.min(Math.max(oldLines.length, newLines.length), 260);
  const left = [];
  const right = [];
  for (let i = 0; i < max; i += 1) {
    const oldLine = oldLines[i] ?? '';
    const newLine = newLines[i] ?? '';
    const equal = oldLine === newLine;
    const leftPrefix = equal ? '  ' : '- ';
    const rightPrefix = equal ? '  ' : '+ ';
    left.push(`${leftPrefix}${oldLine}`);
    right.push(`${rightPrefix}${newLine}`);
  }
  if (oldLines.length > max) left.push(`… ${oldLines.length - max} more line(s)`);
  if (newLines.length > max) right.push(`… ${newLines.length - max} more line(s)`);
  return { left: left.join('\n'), right: right.join('\n') };
}

function openDraftPreview(index) {
  const draft = getChatDraft(index);
  if (!draft || !el.diffModal) {
    alert('No code draft found in that reply.');
    return;
  }
  const current = String(state.vfs[state.activeFile] || '');
  const preview = buildPreviewText(current, draft);
  state.chat.preview = { index, draft };
  if (el.diffOld) el.diffOld.textContent = preview.left;
  if (el.diffNew) el.diffNew.textContent = preview.right;
  if (el.diffMeta) el.diffMeta.textContent = `Previewing changes for ${state.activeFile}. Use Apply for full replacement, Insert for cursor insertion, or Replace selection for partial edits.`;
  el.diffModal.classList.remove('hidden');
  el.diffModal.setAttribute('aria-hidden', 'false');
}

function closeDraftPreview() {
  state.chat.preview = null;
  if (!el.diffModal) return;
  el.diffModal.classList.add('hidden');
  el.diffModal.setAttribute('aria-hidden', 'true');
}

function copyChatDraft(index, mode = 'draft') {
  const message = state.chat.messages[index];
  const text = mode === 'text' ? String(message?.content || '') : getChatDraft(index);
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => { terminalLine('Copied chat output.', 'success'); showToast('Copied chat output.', 'success', 1600); });
}

function inferChatIntent(userText = '') {
  const text = String(userText || '').toLowerCase().trim();
  if (!text) return 'standalone';
  if (/\bdebug\b|\bfix\b|\berror\b|\bbug\b|\bfailing\b|\bwhy\b.*\b(error|fail|broken)\b/.test(text)) return 'debug';
  if (/\bexplain\b|\bwhat does\b|\bwalk me through\b|\bsummary\b/.test(text)) return 'explain';
  if (/\brefactor\b|\bclean up\b|\boptimi[sz]e\b|\bimprove\b/.test(text)) return 'refactor';
  if (/\btest\b|\bunit test\b|\bintegration test\b/.test(text)) return 'tests';
  if (/\bgenerate\b|\bwrite\b|\bcreate\b|\bbuild\b|\bgive me\b|\bmake\b/.test(text)) return 'generate';
  if (/\bproject\b|\barchitecture\b|\bwhich file\b|\bhow do these files\b/.test(text)) return 'project';
  return 'standalone';
}

function shouldAttachFileContext(userText = '') {
  const mode = chooseChatContextMode(inferChatIntent(userText));
  return mode !== 'standalone' && mode !== 'code';
}

function chooseChatContextMode(intent = 'standalone') {
  const selected = state.chat.mode || 'auto';
  if (selected !== 'auto') return selected;
  if (state.chat.forceFileContext) return 'active';
  if (['debug', 'refactor', 'tests'].includes(intent)) return 'active';
  if (['explain', 'project'].includes(intent)) return 'related';
  return 'standalone';
}

function modelProfile(modelId = state.ai.selectedModel) {
  const id = String(modelId || '').toLowerCase();
  return {
    small: /(0\.5b|1b)/.test(id),
    coder: /coder/.test(id),
  };
}

function collectRelatedFiles(userText = '', limit = 4) {
  const files = Object.keys(state.vfs || {});
  if (!files.length) return [];
  const text = String(userText || '').toLowerCase();
  const active = state.activeFile || '';
  const activeDir = active.includes('/') ? active.split('/').slice(0, -1).join('/') : '';
  const activeCode = String(state.vfs[active] || '');
  const mentions = new Set();

  files.forEach((file) => {
    const lower = file.toLowerCase();
    const base = lower.split('/').pop();
    if (text.includes(lower) || (base && text.includes(base))) mentions.add(file);
  });

  const importRegex = /(?:from|import|require\()\s*['\"]([^'\"\)]+)['\"]/g;
  let match = null;
  while ((match = importRegex.exec(activeCode))) {
    const raw = match[1];
    files.forEach((file) => {
      const withoutExt = file.replace(/\.[^.\/]+$/, '');
      if (raw.endsWith(withoutExt) || raw.endsWith(file) || file.endsWith(`${raw}.js`) || file.endsWith(`${raw}.ts`) || file.endsWith(`${raw}.tsx`) || file.endsWith(`${raw}.jsx`)) {
        mentions.add(file);
      }
    });
  }

  const searchToken = text.split(/\s+/).find((token) => token.length > 4) || '';
  return files.map((file) => {
    let score = 0;
    if (file === active) score += 100;
    if (mentions.has(file)) score += 40;
    if (activeDir && file.startsWith(`${activeDir}/`)) score += 18;
    if (searchToken && file.toLowerCase().includes(searchToken)) score += 6;
    return { file, score };
  }).filter((item) => item.score > 0 || item.file === active)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.file);
}

function buildFileContextBundle(userText = '', mode = 'standalone') {
  if (mode === 'standalone' || mode === 'code') {
    return { files: [], text: '', summary: mode === 'code' ? 'Code-only mode stays focused on the request first.' : 'Standalone mode: no editor files attached.' };
  }
  const picked = mode === 'active'
    ? [state.activeFile].filter(Boolean)
    : collectRelatedFiles(userText, 4);
  const unique = Array.from(new Set(picked.filter(Boolean)));
  if (!unique.length) return { files: [], text: '', summary: 'No relevant files were attached.' };
  const snippets = unique.map((file) => {
    const raw = String(state.vfs[file] || '');
    const slice = raw.slice(0, file === state.activeFile ? 12000 : 3500);
    return `FILE: ${file}\n\n${slice}`;
  });
  return {
    files: unique,
    text: snippets.join('\n\n---\n\n'),
    summary: mode === 'active' ? `Attached active file: ${unique[0]}.` : `Attached related files: ${unique.join(', ')}.`,
  };
}

function buildChatSystemPrompt(intent = 'standalone', mode = 'standalone', bundle = { files: [] }) {
  const profile = modelProfile();
  const brevity = profile.small
    ? 'Keep the answer compact, concrete, and low-fluff because the local model is small.'
    : 'Be concise but complete.';
  const codeBias = profile.coder
    ? 'Prefer precise coding guidance and runnable code when appropriate.'
    : 'Balance explanation with practical code.';
  const modeRule = mode === 'code'
    ? 'Return code-first answers. If explanation is needed, keep it to 1-3 short bullets after the code.'
    : 'Use fenced code blocks for substantial code and plain text for short explanations.';
  const contextRule = bundle.files?.length
    ? `Use only the attached files that are relevant. Do not invent hidden files. Attached files: ${bundle.files.join(', ')}.`
    : 'No editor files are attached. Treat this as a standalone question.';
  const intentRules = {
    debug: 'Find the likeliest root cause first, then provide the corrected code or a targeted fix.',
    explain: 'Explain what the code does, call out risks, and mention the next improvement.',
    refactor: 'Improve readability, maintainability, and correctness without changing the intended behavior.',
    tests: 'Write practical tests that match the project stack and cover the main behaviors.',
    generate: 'Return a clean, complete implementation that the user can copy directly.',
    project: 'Answer using the project structure and relationships between files when helpful.',
    standalone: 'Answer directly without forcing file-specific assumptions.',
  };
  return [
    "You are SouthStack's local WebLLM coding assistant.",
    brevity,
    codeBias,
    modeRule,
    contextRule,
    intentRules[intent] || intentRules.standalone,
  ].join(' ');
}

function buildChatMessages(userText) {
  const intent = inferChatIntent(userText);
  const mode = chooseChatContextMode(intent);
  const bundle = buildFileContextBundle(userText, mode);
  const history = state.chat.messages.slice(-6).map((item) => ({
    role: item.role === 'user' ? 'user' : 'assistant',
    content: item.content,
  }));
  const latestIssue = intent === 'debug' ? getLatestExecutionIssue() : '';
  const contextParts = [];
  if (bundle.text) contextParts.push(`EDITOR CONTEXT\n\n${bundle.text}`);
  if (state.orchestration.context && ['project', 'generate', 'tests'].includes(intent)) {
    contextParts.push(`PROJECT CONTEXT\n\n${JSON.stringify({
      goal: state.orchestration.context.goal,
      stack: state.orchestration.context.stack,
      architecture: state.orchestration.context.architecture,
      plannedFiles: state.orchestration.context.plannedFiles,
    }, null, 2)}`);
  }
  if (latestIssue) contextParts.push(`LATEST RUN ISSUE\n\n${latestIssue}`);
  const extraInstruction = mode === 'code' ? 'Return the answer in code-first form. Prefer one fenced code block for the main solution.' : '';
  updateChatContextHint(intent, bundle);
  return {
    intent,
    mode,
    bundle,
    messages: [
      {
        role: 'system',
        content: buildChatSystemPrompt(intent, mode, bundle),
      },
      ...history,
      {
        role: 'user',
        content: [userText, extraInstruction, ...contextParts].filter(Boolean).join('\n\n'),
      },
    ],
  };
}

async function polishChatReply(userText, firstReply, chatPlan) {
  const intent = chatPlan?.intent || inferChatIntent(userText);
  if (!state.chat.selfCheck) return String(firstReply || '').trim();
  const needsCodePolish = ['debug', 'refactor', 'tests', 'generate'].includes(intent) || (chatPlan?.mode === 'code');
  if (!needsCodePolish) return String(firstReply || '').trim();
  const draft = String(firstReply || '').trim();
  if (draft.length < 40) return draft;
  const profile = modelProfile();
  const prompt = [
    `Original user request:\n${userText}`,
    chatPlan?.bundle?.text ? `Relevant editor context:\n${chatPlan.bundle.text.slice(0, 8000)}` : '',
    `Draft answer:\n${draft}`,
    'Revise the draft into the best final answer.',
    profile.small ? 'Keep the final answer short, correct, and easy to apply. Avoid repeating the prompt.' : 'Improve correctness, remove fluff, and make code more runnable and consistent.',
    chatPlan?.mode === 'code' ? 'Return code-first output. Use a single fenced code block for the primary solution.' : 'Keep the final answer clear and well structured. Use fenced code only when needed.',
    'Do not mention that you revised the draft.',
  ].filter(Boolean).join('\n\n');
  let refined = '';
  await streamModel([{ role: 'user', content: prompt }], (chunk) => { refined += chunk; });
  return String(refined || draft).trim();
}

function buildAutoDebugPrompt(filename, code, issueText) {
  const issueSection = issueText
    ? `LATEST EXECUTION ERROR OR WARNING:
${issueText}`
    : `LATEST EXECUTION ERROR OR WARNING:
No runtime output was captured. Review the code for obvious bugs and correctness issues.`;
  return `You are SouthStack's auto-debug agent.
Return ONLY valid JSON. No markdown fences.

JSON schema:
{
  "summary": "short explanation of the root cause and fix",
  "fixed_code": "full corrected file contents",
  "confidence": "high|medium|low"
}

FILE: ${filename}

${issueSection}

CURRENT CODE:
${code}

Rules:
- Return the complete corrected file contents in fixed_code
- Preserve the intended language and file role
- Do not change JavaScript into Python, or Python into JavaScript
- Do not include explanations, labels, or prose inside fixed_code
- Fix compile, syntax, runtime, and obvious logic issues when possible
- Do not leave placeholders like TODO unless absolutely necessary`;
}

function parseJsonObjectFromText(raw = '') {
  let text = String(raw || '').trim();
  const fenced = text.match(/```(?:json)?\n?([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first >= 0 && last > first) text = text.slice(first, last + 1);
  return JSON.parse(text);
}

function extractCodeFromDebugReply(raw = '', file = '') {
  const block = String(raw || '').match(/```[\w-]*\n([\s\S]*?)```/);
  if (block) return block[1].trim();
  const stripped = stripLeadingModelPreamble(String(raw || '').trim(), file);
  return looksLikeCodeForFile(stripped, file) ? stripped : '';
}

function stripLeadingModelPreamble(raw = '', file = '') {
  let text = String(raw || '').replace(/\r\n/g, '\n').trim();
  if (!text) return '';
  const lines = text.split('\n');
  const dropLine = (value) => /^(the corrected file contents are as follows:?|here(?:'| i)s(?: the)? corrected file contents:?|here(?:'| i)s the fixed code:?|fixed code:?|corrected code:?|updated code:?|summary:.*|explanation:.*|notes?:.*)$/i.test(String(value || '').trim());
  while (lines.length && dropLine(lines[0])) lines.shift();
  const cleaned = lines.join('\n').trim();
  return cleaned;
}

function looksLikeCodeForFile(raw = '', file = '') {
  const text = String(raw || '').trim();
  if (!text) return false;
  if (/^(json schema:|return only valid json|the corrected file contents are as follows:?|here(?:'| i)s the fixed code:?)/i.test(text)) return false;
  const ext = getFileExtension(file);
  if (ext === '.py') {
    return /(^|\n)\s*(def |class |import |from |if __name__ == ['\"]__main__['\"]:|print\(|for |while |if |try:|with |return\b|[A-Za-z_][A-Za-z0-9_]*\s*=)/.test(text) && !/[&]{2}|\|\|/.test(text);
  }
  if (ext === '.js' || ext === '.mjs' || ext === '.jsx') {
    return /(^|\n)\s*(function\b|const\b|let\b|var\b|class\b|import\b|export\b|console\.|document\.|window\.|async function\b|\(?\s*[^\n]*\)?\s*=>)/.test(text);
  }
  if (ext === '.ts' || ext === '.tsx') {
    return /(^|\n)\s*(function\b|const\b|let\b|var\b|class\b|import\b|export\b|interface\b|type\b|enum\b)/.test(text);
  }
  return /[{};<>()=]/.test(text) || /(^|\n)\s*(def |function\b|class\b|import\b)/.test(text);
}

async function validateGeneratedCodeForFile(file = '', code = '') {
  const text = stripLeadingModelPreamble(String(code || '').trim(), file);
  if (!text) return { ok: false, reason: 'The model response did not contain code.' };
  if (/^(json schema:|return only valid json|the corrected file contents are as follows:?|here(?:'| i)s the fixed code:?)/i.test(text)) {
    return { ok: false, reason: 'The model returned explanatory text instead of code.' };
  }
  const ext = getFileExtension(file);
  if (ext === '.js' || ext === '.mjs') {
    try {
      new Function(text);
      return { ok: true, code: text };
    } catch (error) {
      return { ok: false, reason: `JavaScript syntax check failed: ${error?.message || 'Unknown syntax error.'}` };
    }
  }
  if (ext === '.py') {
    if (/[&]{2}|\|\|/.test(text)) {
      return { ok: false, reason: 'Python code still contains JavaScript boolean operators.' };
    }
    try {
      const pyodide = await ensurePyodideLoaded();
      pyodide.globals.set('__southstack_autodebug_code__', text);
      try {
        pyodide.runPython("compile(__southstack_autodebug_code__, '<autodebug>', 'exec')");
      } finally {
        try { pyodide.globals.delete('__southstack_autodebug_code__'); } catch (_cleanupError) {}
      }
      return { ok: true, code: text };
    } catch (error) {
      return { ok: false, reason: `Python syntax check failed: ${error?.message || 'Unknown syntax error.'}` };
    }
  }
  if (!looksLikeCodeForFile(text, file)) {
    return { ok: false, reason: 'The model response did not look like valid code for this file type.' };
  }
  return { ok: true, code: text };
}

async function autoDebugCurrentFile() {
  if (state.execution.autoDebugBusy) return;
  const file = state.activeFile;
  if (!file) {
    alert('Open a file first.');
    return;
  }
  state.execution.autoDebugBusy = true;
  setAutoDebugButtonState();
  terminalSection(`Auto Debug • ${file}`, 'warn');
  terminalLine(`Auto Debug started for ${file}…`, 'warn');
  try {
    const code = String(state.vfs[file] || '');
    const issue = getLatestExecutionIssue();
    await ensureModelLoaded();
    addChatMessage('user', `Auto Debug: ${file}${issue ? `\n\n${issue}` : ''}`);
    let reply = '';
    await streamModel([{ role: 'user', content: buildAutoDebugPrompt(file, code, issue) }], (chunk) => { reply += chunk; });

    let parsed = null;
    try {
      parsed = parseJsonObjectFromText(reply);
    } catch (_error) {}

    const summary = String(parsed?.summary || '').trim() || 'Applied an automatic fix to the active file.';
    let fixedCode = String(parsed?.fixed_code || '').trim();
    if (!fixedCode) fixedCode = extractCodeFromDebugReply(reply, file);
    fixedCode = sanitizeGeneratedCode(stripLeadingModelPreamble(fixedCode, file), { file });
    if (!fixedCode) throw new Error('The auto-debug agent did not return usable code.');

    const validation = await validateGeneratedCodeForFile(file, fixedCode);
    if (!validation.ok) {
      throw new Error(validation.reason || 'The auto-debug output was invalid for this file type. Your original file was left unchanged.');
    }

    const safeCode = validation.code || fixedCode;
    applyGeneratedCodeToActiveFile(safeCode);
    state.execution.lastAppliedFix = { file, summary, at: Date.now(), previousCode: code };
    addChatMessage('ai', `Auto Debug applied to ${file}.\n\n${summary}`);
    terminalLine(`Auto Debug applied to ${file}.`, 'success');
  } catch (error) {
    terminalLine(error?.message || 'Auto Debug failed.', 'error');
    addChatMessage('ai', `Auto Debug failed: ${error?.message || 'Unknown error.'}`);
    showToast(error?.message || 'Auto Debug failed.', 'error', 2200);
  } finally {
    state.execution.autoDebugBusy = false;
    setAutoDebugButtonState();
  }
}

async function sendChatMessage() {
  const text = String(el.chatInput?.value || '').trim();
  if (!text || state.chat.sending) return;
  addChatMessage('user', text);
  el.chatInput.value = '';
  persistState();
  state.chat.sending = true;
  setChatUiState();
  const placeholder = addChatMessage('ai', '...');
  try {
    const chatPlan = buildChatMessages(text);
    let reply = '';
    await streamModel(chatPlan.messages, (chunk) => {
      reply += chunk;
      if (placeholder) placeholder.content = reply || '...';
      renderChatMessages();
    });
    let finalReply = (reply || 'No response.').trim();
    if (state.chat.selfCheck && ['debug', 'refactor', 'tests', 'generate'].includes(chatPlan.intent || '')) {
      if (placeholder) placeholder.content = `${finalReply}\n\nPolishing answer…`;
      renderChatMessages();
      finalReply = await polishChatReply(text, finalReply, chatPlan);
    }
    if (placeholder) placeholder.content = finalReply || 'No response.';
    renderChatMessages();
    persistState();
    speakAssistantText(finalReply);
  } catch (error) {
    if (placeholder) placeholder.content = `Error: ${error?.message || 'Chat failed.'}`;
    renderChatMessages();
    persistState();
    terminalLine(error?.message || 'Chat failed.', 'error');
    showToast(error?.message || 'Chat failed.', 'error', 2200);
  } finally {
    state.chat.sending = false;
    setChatUiState();
  }
}

function updateRoleUI() {
  const hostMode = isHostController() || (!state.roomCode && state.roleMode === 'host');
  const inBuilder = state.ui.workspaceMode === 'builder';
  el.editorModeNote.textContent = inBuilder
    ? (hostMode ? 'Collaborative UI Builder is live. Drag, position, and save the shared canvas.' : 'Builder changes are routed through the host to prevent peer conflicts.')
    : (hostMode ? 'Host can edit, run, and orchestrate.' : 'Peer follows the host snapshot and executes assigned tasks.');
  if (el.editorPermissionPill) {
    el.editorPermissionPill.textContent = hostMode ? 'Editable' : 'Read only';
    el.editorPermissionPill.className = `status-pill small-pill ${hostMode ? 'success' : 'neutral'}`;
  }
  if (state.editor) {
    state.editor.updateOptions({ readOnly: !hostMode });
  }
  if (el.autoDebugBtn) el.autoDebugBtn.disabled = inBuilder;
}

async function ensureMonacoReady() {
  if (!monacoReadyPromise) {
    monacoReadyPromise = new Promise((resolve) => {
      require.config({ paths: { vs: '/vendor/monaco/vs' } });
      require(['vs/editor/editor.main'], () => resolve(window.monaco));
    });
  }
  return monacoReadyPromise;
}

function getLanguageFromFilename(filename = '') {
  const ext = String(filename).split('.').pop().toLowerCase();
  const map = {
    js: 'javascript', ts: 'typescript', jsx: 'javascript', tsx: 'typescript', json: 'json',
    html: 'html', css: 'css', md: 'markdown', py: 'python', java: 'java', c: 'c', cpp: 'cpp',
    h: 'c', hpp: 'cpp', go: 'go', rs: 'rust', php: 'php', rb: 'ruby', sql: 'sql', yml: 'yaml', yaml: 'yaml', xml: 'xml', txt: 'plaintext',
  };
  return map[ext] || 'plaintext';
}

async function mountEditor() {
  await ensureMonacoReady();
  state.editor = monaco.editor.create(document.getElementById('monaco-container'), {
    value: state.vfs[state.activeFile] || '',
    language: getLanguageFromFilename(state.activeFile),
    theme: 'vs-dark',
    automaticLayout: true,
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 14,
    minimap: { enabled: false },
    smoothScrolling: true,
    padding: { top: 10 },
  });

  state.editor.onDidChangeModelContent(
    debounce(() => {
      if (state.suppressEditorChange) return;
      if (!isHostController() && state.roomCode) return;
      state.vfs[state.activeFile] = state.editor.getValue();
      persistState();
      renderFiles();
      scheduleSnapshotPush();
    }, 120)
  );

  updateRoleUI();
}

function renderExplorerBranch(folderPath = '', depth = 0) {
  const { folders, files } = getFolderChildren(folderPath);
  const parts = [];
  folders.forEach((folder) => {
    const label = folder.split('/').pop();
    const selected = state.selectedEntry?.type === 'folder' && state.selectedEntry?.path === folder;
    parts.push(`
      <div class="tree-node folder ${selected ? 'selected' : ''}" data-entry-type="folder" data-entry-path="${escapeHtml(folder)}">
        <div class="tree-node-meta">
          <span class="tree-indent" style="margin-left:${depth * 14}px"></span>
          <span class="tree-icon">📁</span>
          <span class="tree-label">${escapeHtml(label)}</span>
        </div>
        <div class="tree-node-actions">
          <button type="button" data-entry-action="rename" data-entry-type="folder" data-entry-path="${escapeHtml(folder)}">Rename</button>
          <button type="button" data-entry-action="delete" data-entry-type="folder" data-entry-path="${escapeHtml(folder)}">Delete</button>
        </div>
      </div>
      <div class="tree-children">${renderExplorerBranch(folder, depth + 1)}</div>
    `);
  });
  files.forEach((filename) => {
    const selected = filename === state.activeFile;
    const label = filename.split('/').pop();
    parts.push(`
      <div class="tree-node file ${selected ? 'active' : ''}" data-entry-type="file" data-entry-path="${escapeHtml(filename)}">
        <div class="tree-node-meta">
          <span class="tree-indent" style="margin-left:${depth * 14}px"></span>
          <span class="tree-icon">📄</span>
          <span class="tree-label">${escapeHtml(label)}</span>
        </div>
        <div class="tree-node-actions">
          <button type="button" data-entry-action="rename" data-entry-type="file" data-entry-path="${escapeHtml(filename)}">Rename</button>
          <button type="button" data-entry-action="delete" data-entry-type="file" data-entry-path="${escapeHtml(filename)}">Delete</button>
        </div>
      </div>
    `);
  });
  return parts.join('');
}

function renderFiles() {
  ensureFoldersFromFiles();
  el.fileList.innerHTML = renderExplorerBranch('', 0) || '<div class="task-meta">No files yet.</div>';
  el.activeFileLabel.textContent = state.activeFile;
  refreshApplyTargetBadge();
}

function switchFile(filename) {
  if (!state.vfs[filename]) return;
  state.activeFile = filename;
  state.selectedEntry = { type: 'file', path: filename };
  persistState();
  renderFiles();
  if (state.editor) {
    state.suppressEditorChange = true;
    state.editor.getModel().setValue(state.vfs[filename] || '');
    monaco.editor.setModelLanguage(state.editor.getModel(), getLanguageFromFilename(filename));
    state.suppressEditorChange = false;
  }
}

function starterForFile(filename) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.html')) {
    return '<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>New Page</title>\n</head>\n<body>\n  <h1>Hello SouthStack</h1>\n</body>\n</html>\n';
  }
  if (lower.endsWith('.css')) {
    return 'body {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n';
  }
  if (lower.endsWith('.json')) {
    return '{\n  "name": "sample-project"\n}\n';
  }
  if (lower.endsWith('.md')) {
    return '# New File\n';
  }
  if (lower.endsWith('.py')) {
    return 'def main():\n    print("Hello SouthStack")\n\n\nif __name__ == "__main__":\n    main()\n';
  }
  if (lower.endsWith('.java')) {
    return 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello SouthStack");\n  }\n}\n';
  }
  if (lower.endsWith('.c')) {
    return '#include <stdio.h>\n\nint main(void) {\n  printf("Hello SouthStack\\n");\n  return 0;\n}\n';
  }
  if (lower.endsWith('.cpp') || lower.endsWith('.cc') || lower.endsWith('.cxx')) {
    return '#include <iostream>\n\nint main() {\n  std::cout << "Hello SouthStack" << std::endl;\n  return 0;\n}\n';
  }
  if (lower.endsWith('.go')) {
    return 'package main\n\nimport "fmt"\n\nfunc main() {\n  fmt.Println("Hello SouthStack")\n}\n';
  }
  if (lower.endsWith('.rs')) {
    return 'fn main() {\n    println!("Hello SouthStack");\n}\n';
  }
  if (lower.endsWith('.rb')) {
    return 'puts "Hello SouthStack"\n';
  }
  if (lower.endsWith('.php')) {
    return '<?php\necho "Hello SouthStack\\n";\n';
  }
  if (lower.endsWith('.ts')) {
    return 'const message: string = "Hello SouthStack";\nconsole.log(message);\n';
  }
  if (lower.endsWith('.sh')) {
    return 'echo "Hello SouthStack"\n';
  }
  if (lower.endsWith('.cs')) {
    return 'using System;\n\nclass Program {\n  static void Main() {\n    Console.WriteLine("Hello SouthStack");\n  }\n}\n';
  }
  if (lower.endsWith('.kt')) {
    return 'fun main() {\n    println("Hello SouthStack")\n}\n';
  }
  if (lower.endsWith('.swift')) {
    return 'print("Hello SouthStack")\n';
  }
  return "console.log('Hello SouthStack');\n";
}

function createFile(filename) {
  let name = normalizePath(String(filename || '').trim());
  if (!name) return;
  if (state.selectedEntry?.type === 'folder' && !name.includes('/')) {
    name = `${state.selectedEntry.path}/${name}`;
  }
  if (state.vfs[name]) {
    switchFile(name);
    return;
  }
  const folder = name.includes('/') ? name.split('/').slice(0, -1).join('/') : '';
  if (folder) ensureFolderAncestors(folder);
  state.vfs[name] = starterForFile(name);
  state.activeFile = name;
  state.selectedEntry = { type: 'file', path: name };
  persistState();
  renderFiles();
  switchFile(name);
  scheduleSnapshotPush();
  terminalLine(`Created file ${name}`, 'accent');
}

function createFolder(folderPath) {
  let name = normalizeFolderPath(String(folderPath || '').trim());
  if (!name) return;
  if (state.selectedEntry?.type === 'folder' && !name.includes('/')) {
    name = `${state.selectedEntry.path}/${name}`;
  }
  ensureFolderAncestors(name);
  state.selectedEntry = { type: 'folder', path: name };
  persistState();
  renderFiles();
  scheduleSnapshotPush();
  terminalLine(`Created folder ${name}`, 'accent');
}

function deleteFolder(folderPath) {
  const target = normalizeFolderPath(folderPath);
  if (!target) return;
  const affectedFiles = Object.keys(state.vfs).filter((filename) => filename === target || filename.startsWith(`${target}/`));
  const affectedFolders = state.folders.filter((folder) => folder === target || folder.startsWith(`${target}/`));
  if (!window.confirm(`Delete folder ${target} and ${affectedFiles.length} file(s)?`)) return;
  affectedFiles.forEach((filename) => delete state.vfs[filename]);
  state.folders = state.folders.filter((folder) => !affectedFolders.includes(folder));
  if (!state.vfs[state.activeFile]) state.activeFile = Object.keys(state.vfs)[0] || 'main.js';
  state.selectedEntry = { type: 'file', path: state.activeFile };
  if (!Object.keys(state.vfs).length) state.vfs['main.js'] = starterForFile('main.js');
  persistState();
  renderFiles();
  switchFile(state.activeFile);
  scheduleSnapshotPush();
  terminalLine(`Deleted folder ${target}.`, 'warn');
}

function deleteFile(filename) {
  if (!state.vfs[filename]) return;
  if (Object.keys(state.vfs).length === 1) {
    alert('At least one file must remain.');
    return;
  }
  const confirmed = window.confirm(`Delete ${filename}?`);
  if (!confirmed) return;
  delete state.vfs[filename];
  if (!state.vfs[state.activeFile]) {
    state.activeFile = Object.keys(state.vfs)[0];
  }
  state.selectedEntry = { type: 'file', path: state.activeFile };
  persistState();
  renderFiles();
  switchFile(state.activeFile);
  scheduleSnapshotPush();
}

function renameSelectedEntry() {
  const entry = state.selectedEntry || { type: 'file', path: state.activeFile };
  if (!entry?.path) { alert('Select a file or folder first.'); return; }
  const currentName = entry.path;
  const baseLabel = currentName.split('/').pop();
  const nextLabel = window.prompt(`Rename ${entry.type}`, baseLabel);
  if (!nextLabel) return;
  if (entry.type === 'folder') {
    const parent = currentName.includes('/') ? currentName.split('/').slice(0, -1).join('/') : '';
    const nextPath = normalizeFolderPath(parent ? `${parent}/${nextLabel}` : nextLabel);
    if (!nextPath || nextPath === currentName) return;
    if (state.folders.includes(nextPath)) { alert('A folder with that name already exists.'); return; }
    const renamedFiles = {};
    Object.entries(state.vfs).forEach(([filename, content]) => {
      if (filename === currentName || filename.startsWith(`${currentName}/`)) {
        renamedFiles[filename.replace(currentName, nextPath)] = content;
        delete state.vfs[filename];
      }
    });
    Object.assign(state.vfs, renamedFiles);
    state.folders = state.folders.map((folder) => folder === currentName || folder.startsWith(`${currentName}/`) ? folder.replace(currentName, nextPath) : folder);
    if (state.activeFile === currentName || state.activeFile.startsWith(`${currentName}/`)) state.activeFile = state.activeFile.replace(currentName, nextPath);
    state.selectedEntry = { type: 'folder', path: nextPath };
    terminalLine(`Renamed folder to ${nextPath}.`, 'success');
  } else {
    const parent = currentName.includes('/') ? currentName.split('/').slice(0, -1).join('/') : '';
    const nextPath = normalizePath(parent ? `${parent}/${nextLabel}` : nextLabel);
    if (!nextPath || nextPath === currentName) return;
    if (state.vfs[nextPath]) { alert('A file with that name already exists.'); return; }
    state.vfs[nextPath] = state.vfs[currentName];
    delete state.vfs[currentName];
    if (parent) ensureFolderAncestors(parent);
    if (state.activeFile === currentName) state.activeFile = nextPath;
    state.selectedEntry = { type: 'file', path: nextPath };
    terminalLine(`Renamed file to ${nextPath}.`, 'success');
  }
  persistState();
  renderFiles();
  switchFile(state.activeFile);
  scheduleSnapshotPush();
}

function deleteSelectedEntry() {
  const entry = state.selectedEntry || { type: 'file', path: state.activeFile };
  if (!entry?.path) return;
  if (entry.type === 'folder') deleteFolder(entry.path);
  else deleteFile(entry.path);
}

function applySnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return;
  if (!snapshot.files || typeof snapshot.files !== 'object') return;
  state.vfs = { ...snapshot.files };
  state.folders = Array.isArray(snapshot.folders) ? snapshot.folders.map((item) => String(item || '')).filter(Boolean) : [];
  const snapshotBuilderVersion = Number(snapshot.builder?.sharedVersion || 0);
  const lastAuthoritativeVersion = Number(state.ui.builderAuthoritativeVersion || 0);
  const activeDrag = state.ui.builderActiveDrag;
  const staleBuilderSnapshot = !isHostController()
    && snapshotBuilderVersion
    && lastAuthoritativeVersion
    && snapshotBuilderVersion < lastAuthoritativeVersion;
  let shouldRenderBuilder = !activeDrag?.componentId && !staleBuilderSnapshot;
  const nextBuilder = staleBuilderSnapshot
    ? sanitizeBuilderState(state.builder)
    : sanitizeBuilderState(snapshot.builder || state.builder);
  const optimistic = state.ui.builderOptimisticPatch;
  if (!isHostController() && activeDrag?.componentId) {
    const currentComponent = state.builder.components.find((item) => item.id === activeDrag.componentId);
    const nextIndex = nextBuilder.components.findIndex((item) => item.id === activeDrag.componentId);
    if (currentComponent && nextIndex >= 0) nextBuilder.components[nextIndex] = sanitizeBuilderComponent(currentComponent, nextIndex);
  } else if (!isHostController() && optimistic?.componentId && Number(optimistic.until || 0) > Date.now()) {
    const index = nextBuilder.components.findIndex((item) => item.id === optimistic.componentId);
    if (index >= 0) {
      nextBuilder.components[index] = sanitizeBuilderComponent({
        ...nextBuilder.components[index],
        ...(optimistic.patch || {}),
      }, index);
    }
  } else {
    state.ui.builderOptimisticPatch = null;
  }
  const now = Date.now();
  Object.entries(state.ui.builderRemotePreviews || {}).forEach(([componentId, preview]) => {
    if (!preview || Number(preview.until || 0) <= now) {
      delete state.ui.builderRemotePreviews[componentId];
      return;
    }
    const index = nextBuilder.components.findIndex((item) => item.id === componentId);
    if (index >= 0 && componentId !== activeDrag?.componentId) {
      nextBuilder.components[index] = sanitizeBuilderComponent({
        ...nextBuilder.components[index],
        ...(preview.patch || {}),
      }, index);
    }
  });
  state.builder = nextBuilder;
  if (!staleBuilderSnapshot && snapshotBuilderVersion > lastAuthoritativeVersion) {
    state.ui.builderAuthoritativeVersion = snapshotBuilderVersion;
  }
  ensureFoldersFromFiles();
  state.activeFile = snapshot.activeFile && state.vfs[snapshot.activeFile]
    ? snapshot.activeFile
    : (Object.keys(state.vfs)[0] || 'main.js');
  persistState();
  renderFiles();
  switchFile(state.activeFile);
  if (shouldRenderBuilder) renderBuilderWorkspace();
  else {
    updateBuilderLockUi();
    renderBuilderLayers();
    renderBuilderInspector();
  }
}

function getSnapshot() {
  return {
    activeFile: state.activeFile,
    files: { ...state.vfs },
    folders: state.folders.slice(),
    builder: sanitizeBuilderState(state.builder),
  };
}

const scheduleSnapshotPush = debounce(() => {
  if (!isHostController()) return;
  sendMessage({
    type: 'snapshot_update',
    snapshot: getSnapshot(),
  });
}, 260);

function connectSocket() {
  clearTimeout(state.socketReconnectTimer);
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(`${protocol}//${location.host}/collab`);
  state.ws = socket;

  socket.onopen = () => {
    state.wsOpen = true;
    state.ui.roomBusy = false;
    updateStatusPills();
    terminalLine('Socket connected.', 'success');
    showToast('Socket connected.', 'success', 1400);
  };

  socket.onmessage = async (event) => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch (_error) {
      terminalLine('Invalid message from server.', 'error');
      return;
    }
    await handleSocketMessage(message);
  };

  socket.onclose = () => {
    state.wsOpen = false;
    state.ui.roomBusy = false;
    closeAllRtcPeers('signaling lost');
    updateStatusPills();
    terminalLine('Socket disconnected. Reconnecting…', 'warn');
    showToast('Socket disconnected. Reconnecting…', 'warn', 1800);
    state.socketReconnectTimer = setTimeout(connectSocket, 1500);
  };

  socket.onerror = () => {
    terminalLine('Socket error.', 'error');
  };
}

async function handleSocketMessage(message) {
  switch (message.type) {
    case 'hello':
      state.clientId = message.clientId || '';
      el.clientIdDisplay.textContent = state.clientId || '...';
      updateStatusPills();
      if (!rejoinKnownRoom()) maybeJoinRoomFromUrl();
      break;

    case 'room_joined':
    case 'room_state': {
      const previousRoomCode = state.roomCode;
      const previousMemberCount = state.members.length;
      const firstJoin = !state.roomCode && !!message.roomCode;
      state.ui.roomBusy = false;
      state.roomCode = message.roomCode || '';
      state.hostClientId = message.hostClientId || '';
      state.members = Array.isArray(message.members) ? message.members : [];
      if (state.clientId && state.clientId === state.hostClientId && state.roleMode !== 'host') {
        state.roleMode = 'host';
        if (el.roleSelect) el.roleSelect.value = 'host';
        persistState();
      }
      el.roomCodeDisplay.textContent = state.roomCode || '------';
      el.hostDisplay.textContent = getHostMember()?.nickname || '...';
      if (message.snapshot && !isHostController()) {
        applySnapshot(message.snapshot);
      }
      renderPeers();
      updateRoleUI();
      updateStatusPills();
      if (state.roomCode) updateProfile();
      reconcileTasksWithMembership();
      syncRtcMesh();
      if (isHostController() && state.builder.components.length && (firstJoin || previousMemberCount !== state.members.length)) scheduleSnapshotPush();
      if (previousRoomCode !== state.roomCode) loadChatSessionsForRoom(state.roomCode);
      if (firstJoin) showToast(`Connected to room ${state.roomCode}.`, 'success', 1800);
      break;
    }

    case 'room_left':
      state.ui.roomBusy = false;
      state.roomCode = '';
      state.hostClientId = '';
      state.members = [];
      if (el.roomCodeDisplay) el.roomCodeDisplay.textContent = '------';
      if (el.hostDisplay) el.hostDisplay.textContent = '...';
      closeAllRtcPeers('left room');
      renderPeers();
      updateStatusPills();
      loadChatSessionsForRoom('');
      showToast('Left the room.', 'info', 1600);
      break;

    case 'host_promoted':
      state.hostClientId = message.hostClientId || state.hostClientId;
      if (state.clientId && state.clientId === state.hostClientId) {
        state.roleMode = 'host';
        if (el.roleSelect) el.roleSelect.value = 'host';
        persistState();
      }
      renderPeers();
      updateRoleUI();
      updateStatusPills();
      terminalLine(state.clientId === state.hostClientId ? 'You were promoted to host after a disconnect.' : 'Host was reassigned after a disconnect.', 'warn');
      syncRtcMesh();
      break;

    case 'webrtc_signal':
      await handleRtcSignal(message);
      break;

    case 'builder_action':
      if (isHostController()) handleIncomingBuilderAction(message);
      else handleAuthoritativeBuilderAction(message);
      break;

    case 'snapshot_update':
      if (!isHostController() && message.snapshot) {
        applySnapshot(message.snapshot);
        terminalLine('Snapshot updated from host.', 'accent');
      }
      break;

    case 'snapshot_sync':
      if (!isHostController()) {
        applySnapshot(message.snapshot);
        terminalLine(`Snapshot updated from host.`, 'accent');
      }
      break;

    case 'project_context':
      state.orchestration.projectId = message.projectId || state.orchestration.projectId;
      state.orchestration.context = message.context || state.orchestration.context;
      renderContextPreview();
      updateStatusPills();
      break;

    case 'task_assign':
      if (message.targetClientId && message.targetClientId !== state.clientId) return;
      state.orchestration.projectId = message.projectId || state.orchestration.projectId;
      if (message.context) state.orchestration.context = message.context;
      renderContextPreview();
      await executePeerTask(message.task, message.sourceClientId || state.hostClientId);
      break;

    case 'task_progress':
      if (isHostController()) handleHostTaskProgress(message);
      break;

    case 'task_result':
      if (isHostController()) handleHostTaskResult(message);
      break;

    case 'task_failed':
      if (isHostController()) handleHostTaskFailed(message);
      break;

    case 'agent_log':
    case 'terminal_note':
      terminalLine(message.message || 'Remote note', message.kind || 'info');
      break;

    case 'error':
      state.ui.roomBusy = false;
      if (/room not found/i.test(String(message.message || '')) && state.roomCode) {
        state.roomCode = '';
        state.hostClientId = '';
        state.members = [];
        if (el.roomCodeDisplay) el.roomCodeDisplay.textContent = '------';
        if (el.hostDisplay) el.hostDisplay.textContent = '...';
        closeAllRtcPeers('room missing');
        renderPeers();
        loadChatSessionsForRoom('');
      }
      setRoomButtonsState();
      updateStatusPills();
      terminalLine(message.message || 'Unknown server error.', 'error');
      showToast(message.message || 'Unknown server error.', 'error', 2200);
      break;

    default:
      break;
  }
}

function rejoinKnownRoom() {
  const room = normalizeRoomCode(state.roomCode || '');
  if (!room || !state.clientId || !state.wsOpen || state.ui.roomBusy) return false;
  state.ui.roomBusy = true;
  setRoomButtonsState();
  terminalLine(`Rejoining room ${room} after reconnect…`, 'info');
  sendSocketMessage({
    type: 'join_room',
    roomCode: room,
    nickname: state.nickname,
    roleMode: state.roleMode,
  });
  return true;
}

function maybeJoinRoomFromUrl() {
  const params = new URLSearchParams(location.search);
  const room = normalizeRoomCode(params.get('room') || '');
  if (!room || state.roomCode || !state.clientId) return;
  el.joinRoomInput.value = room;
  joinRoom(room);
}

function createRoom() {
  if (!state.wsOpen || state.ui.roomBusy) return;
  state.ui.roomBusy = true;
  setRoomButtonsState();
  state.nickname = String(el.nicknameInput.value || state.nickname || 'Host').trim() || 'Host';
  terminalLine('Creating room…', 'info');
  sendMessage({ type: 'create_room', nickname: state.nickname });
}

function joinRoom(roomCode) {
  const code = normalizeRoomCode(roomCode || el.joinRoomInput.value);
  if (!code) {
    alert('Enter a valid room code.');
    return;
  }
  if (!state.wsOpen || state.ui.roomBusy) return;
  state.ui.roomBusy = true;
  setRoomButtonsState();
  state.nickname = String(el.nicknameInput.value || state.nickname || 'Peer').trim() || 'Peer';
  terminalLine(`Joining room ${code}…`, 'info');
  sendMessage({
    type: 'join_room',
    roomCode: code,
    nickname: state.nickname,
    roleMode: state.roleMode,
  });
}

function updateProfile() {
  if (!state.roomCode) return;
  state.nickname = String(el.nicknameInput.value || state.nickname || 'Agent').trim() || 'Agent';
  state.roleMode = el.roleSelect.value === 'peer' ? 'peer' : 'host';
  sendMessage({
    type: 'update_profile',
    nickname: state.nickname,
    roleMode: state.roleMode,
    aiReady: state.ai.ready,
    modelId: state.ai.selectedModel,
    busy: state.peerExecution.busy,
    currentTaskId: state.peerExecution.currentTaskId,
  });
  persistState();
  updateRoleUI();
  updateStatusPills();
}

function renderPeers() {
  el.peerList.innerHTML = '';
  if (!state.members.length) {
    el.peerList.innerHTML = '<div class="peer-card"><div class="task-meta">No agents connected yet.</div></div>';
    return;
  }
  if (el.participantCount) el.participantCount.textContent = String(Math.max(1, state.members.length || 1));
  state.members.forEach((member) => {
    const card = document.createElement('div');
    card.className = 'peer-card';
    const selfBadge = member.clientId === state.clientId ? ' (you)' : '';
    const roleClass = member.roleMode === 'peer' ? 'role-peer' : 'role-host';
    const stateClass = member.aiReady ? (member.busy ? 'state-busy' : 'state-ready') : 'state-offline';
    const stateLabel = member.aiReady ? (member.busy ? 'busy' : 'ready') : 'waiting';
    card.innerHTML = `
      <div class="peer-top">
        <strong>${esc(member.nickname || member.clientId)}${esc(selfBadge)}</strong>
        <span class="role-badge ${roleClass}">${esc(member.roleMode || 'host')}</span>
      </div>
      <div class="task-meta">Model: ${esc(member.modelId || 'not loaded')}</div>
      <div class="task-meta">Client: ${esc((member.clientId || '').slice(0, 8))}</div>
      <div class="task-meta">Transport: ${esc(member.clientId === state.clientId ? 'local' : (getRtcChannel(member.clientId) ? 'WebRTC direct' : 'signaling fallback'))}</div>
      <div><span class="state-badge ${stateClass}">${esc(stateLabel)}</span></div>
      ${member.currentTaskId ? `<div class="task-meta">Task: ${esc(member.currentTaskId)}</div>` : ''}
    `;
    el.peerList.appendChild(card);
  });
  el.hostDisplay.textContent = getHostMember()?.nickname || '...';
}

function renderContextPreview() {
  if (!state.orchestration.context) {
    el.contextPreview.textContent = 'No project context yet.';
    return;
  }
  const safePreview = {
    goal: state.orchestration.context.goal,
    stack: state.orchestration.context.stack,
    architecture: state.orchestration.context.architecture,
    apiContracts: state.orchestration.context.apiContracts,
    files: state.orchestration.context.plannedFiles,
  };
  el.contextPreview.textContent = JSON.stringify(safePreview, null, 2);
}

function summarizeTasks() {
  const tasks = state.orchestration.taskOrder.map((id) => state.orchestration.tasks[id]).filter(Boolean);
  return {
    total: tasks.length,
    queued: tasks.filter((task) => task.status === 'queued').length,
    running: tasks.filter((task) => ['assigned', 'generating'].includes(task.status)).length,
    done: tasks.filter((task) => task.status === 'completed').length,
    failed: tasks.filter((task) => task.status === 'failed').length,
  };
}

function renderDashboard() {
  const summary = summarizeTasks();
  el.dashboardSummary.innerHTML = [
    ['Total Tasks', summary.total],
    ['Queued', summary.queued],
    ['Running', summary.running],
    ['Done', summary.done],
    ['Failed', summary.failed],
    ['Workers', getAvailableWorkers().length],
  ].map(([label, value]) => `\n    <div class="summary-card">\n      <strong>${esc(value)}</strong>\n      <span>${esc(label)}</span>\n    </div>\n  `).join('');

  const tasks = state.orchestration.taskOrder.map((id) => state.orchestration.tasks[id]).filter(Boolean);
  if (!tasks.length) {
    el.taskList.innerHTML = '<div class="task-card"><div class="task-meta">No task plan created yet.</div></div>';
    return;
  }

  el.taskList.innerHTML = tasks.map((task) => `
    <div class="task-card">
      <div class="task-top">
        <div>
          <div class="task-file">${esc(task.file)}</div>
          <div class="task-meta">${esc(task.description)}</div>
        </div>
        <div class="state-badge status-${esc(task.status)}">${esc(task.status)}</div>
      </div>
      <div class="task-meta">Assigned: ${esc(task.assignedLabel || task.assignedTo || 'unassigned')}</div>
      <div class="task-meta">Expected: ${esc(task.expectedOutput)}</div>
      <div class="task-meta">Retries: ${esc(task.retries || 0)}</div>
      ${task.progressMessage ? `<div class="task-meta">Progress: ${esc(task.progressMessage)}</div>` : ''}
      <div class="task-requirements">
        <ul>${(task.requirements || []).map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
      </div>
    </div>
  `).join('');
  updateStatusPills();
}

function inferStack(prompt = '') {
  const lower = prompt.toLowerCase();
  const stack = [];
  if (/(react|vite)/.test(lower)) stack.push('react');
  if (/typescript|ts\b/.test(lower)) stack.push('typescript');
  if (/python|fastapi|flask/.test(lower)) stack.push('python');
  if (/node|express|backend|api|server|websocket/.test(lower)) stack.push('node');
  if (/database|sql|postgres|mysql|sqlite/.test(lower)) stack.push('sql');
  if (/css|style|responsive|ui/.test(lower)) stack.push('css');
  if (!stack.length) stack.push('html', 'css', 'javascript', 'node');
  return [...new Set(stack)];
}

function inferArchitecture(prompt = '', stack = []) {
  const lower = prompt.toLowerCase();
  if (/chat|messaging|websocket/.test(lower)) return 'Frontend + WebSocket backend + shared realtime events';
  if (/dashboard|admin|analytics/.test(lower)) return 'Frontend dashboard + API layer + optional persistence';
  if (/crud|todo|task manager/.test(lower)) return 'Client UI + REST API + persistence layer';
  if (stack.includes('react')) return 'React frontend + backend service + deployment notes';
  return 'Modular frontend + backend/service layer + project docs';
}

function inferApiContracts(prompt = '') {
  const lower = prompt.toLowerCase();
  if (/chat|websocket/.test(lower)) {
    return {
      'GET /health': { response: { ok: true } },
      'WS /ws': { events: ['message', 'user_joined', 'user_left'] },
    };
  }
  if (/crud|todo|task/.test(lower)) {
    return {
      'GET /api/items': { response: [{ id: 'number', title: 'string' }] },
      'POST /api/items': { body: { title: 'string' }, response: { ok: true } },
    };
  }
  return { 'GET /health': { response: { ok: true } } };
}


function createPlannerPrompt(prompt = '', context = {}) {
  return `You are the planning agent for a distributed coding system.
Return ONLY valid JSON. No markdown. No explanation.

Goal: ${prompt}
Stack: ${(context.stack || []).join(', ')}
Architecture: ${context.architecture || ''}
API contracts: ${JSON.stringify(context.apiContracts || {}, null, 2)}

Create a file-level task plan as a JSON array.
Each item must contain:
- file
- description
- requirements (array of strings)
- priority (1 highest, 3 lowest)
- dependsOn (array of file paths)

Rules:
- Prefer 4 to 8 files total
- Separate frontend, backend, config, docs, and styling when needed
- Include README.md
- Use realistic file paths and extensions
- Keep file responsibilities independent enough for parallel work
- Do not include test files unless the prompt explicitly asks for them
- Do not include markdown fences
`;
}

function normalizePlannerTasks(rawTasks = [], context = {}) {
  const seen = new Set();
  const tasks = [];
  for (const raw of Array.isArray(rawTasks) ? rawTasks : []) {
    const file = String(raw?.file || '').trim().replace(/^\/+/, '');
    if (!file || seen.has(file)) continue;
    seen.add(file);
    tasks.push({
      taskId: `task_${tasks.length + 1}_${randomId(4)}`,
      file,
      kind: 'codegen',
      description: String(raw?.description || `Build ${file}`).trim(),
      requirements: Array.isArray(raw?.requirements) && raw.requirements.length
        ? raw.requirements.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 8)
        : ['Return production-ready code'],
      expectedOutput: 'raw_code',
      dependsOn: Array.isArray(raw?.dependsOn) ? raw.dependsOn.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 6) : [],
      priority: Math.max(1, Math.min(3, Number(raw?.priority || 2))),
      retries: 0,
      maxRetries: 2,
      timeoutMs: 120000,
      status: 'queued',
      assignedTo: '',
      assignedLabel: '',
      progressMessage: '',
      code: '',
    });
  }
  if (!tasks.some((task) => /readme\.md$/i.test(task.file))) {
    tasks.push({
      taskId: `task_${tasks.length + 1}_${randomId(4)}`,
      file: 'README.md',
      kind: 'codegen',
      description: 'Document setup, architecture, and usage',
      requirements: ['Explain install, run, and project structure'],
      expectedOutput: 'raw_code',
      dependsOn: [],
      priority: 3,
      retries: 0,
      maxRetries: 2,
      timeoutMs: 120000,
      status: 'queued',
      assignedTo: '',
      assignedLabel: '',
      progressMessage: '',
      code: '',
    });
  }
  context.plannedFiles = tasks.map((task) => task.file);
  return tasks;
}

function parsePlannerResponse(raw = '') {
  let text = String(raw || '').trim();
  const block = text.match(/```(?:json)?\n?([\s\S]*?)```/i);
  if (block) text = block[1].trim();
  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');
  if (firstBracket >= 0 && lastBracket > firstBracket) text = text.slice(firstBracket, lastBracket + 1);
  return JSON.parse(text);
}

async function buildTaskPlan(prompt = '', context = {}) {
  if (state.ai.ready) {
    try {
      let reply = '';
      await streamModel([{ role: 'user', content: createPlannerPrompt(prompt, context) }], (chunk) => { reply += chunk; });
      const parsed = parsePlannerResponse(reply);
      const normalized = normalizePlannerTasks(parsed, context);
      if (normalized.length) {
        terminalLine(`Planner agent produced ${normalized.length} subtasks.`, 'success');
        return normalized;
      }
    } catch (error) {
      terminalLine(`Planner agent fallback: ${error?.message || 'Could not parse planner output'}`, 'warn');
    }
  }
  return decomposePrompt(prompt, context);
}

function decomposePrompt(prompt = '', context = {}) {
  const lower = prompt.toLowerCase();
  const tasks = [];
  const pushTask = (task) => tasks.push({
    taskId: task.taskId || `task_${tasks.length + 1}_${randomId(4)}`,
    file: task.file,
    kind: task.kind || 'codegen',
    description: task.description || `Build ${task.file}`,
    requirements: task.requirements || ['Return production-ready code'],
    expectedOutput: task.expectedOutput || 'raw_code',
    dependsOn: task.dependsOn || [],
    priority: task.priority || 1,
    retries: 0,
    maxRetries: task.maxRetries || 2,
    timeoutMs: task.timeoutMs || 120000,
    status: 'queued',
    assignedTo: '',
    assignedLabel: '',
    progressMessage: '',
    code: '',
  });

  if (/chat|websocket/.test(lower)) {
    pushTask({ file: 'index.html', description: 'Create the main chat application HTML shell', requirements: ['Provide a message list, input field, and send button', 'Use semantic HTML', 'Reference client script and stylesheet'], priority: 1 });
    pushTask({ file: 'style.css', description: 'Create responsive styling for the chat interface', requirements: ['Use a modern responsive layout', 'Style message bubbles and form controls'], priority: 1 });
    pushTask({ file: 'client.js', description: 'Create the frontend chat logic', requirements: ['Connect to a WebSocket endpoint', 'Render incoming messages', 'Send new messages from the form'], priority: 2 });
    pushTask({ file: 'server.js', description: 'Create the backend WebSocket server', requirements: ['Use Node.js', 'Expose a health route', 'Broadcast messages to connected clients'], priority: 2 });
    pushTask({ file: 'README.md', description: 'Document setup and usage', requirements: ['Explain how to install, run, and test the project'], priority: 1 });
  } else if (/react|vite/.test(lower)) {
    pushTask({ file: 'package.json', description: 'Create package metadata and scripts', requirements: ['Include the required dependencies', 'Include run/build scripts'], priority: 1 });
    pushTask({ file: 'src/App.jsx', description: 'Create the main React app', requirements: ['Return a complete React component', 'Keep UI modular and readable'], priority: 2 });
    pushTask({ file: 'src/main.jsx', description: 'Create the React entry point', requirements: ['Render the root app', 'Import global styles'], priority: 1 });
    pushTask({ file: 'src/styles.css', description: 'Create app styling', requirements: ['Provide polished responsive CSS'], priority: 1 });
    pushTask({ file: 'README.md', description: 'Create setup instructions', requirements: ['Explain install, run, and project structure'], priority: 1 });
  } else {
    pushTask({ file: 'index.html', description: 'Create the main application HTML file', requirements: ['Use semantic HTML', 'Structure the layout clearly'], priority: 1 });
    pushTask({ file: 'style.css', description: 'Create the main stylesheet', requirements: ['Use responsive CSS', 'Keep the visual style clean and modern'], priority: 1 });
    pushTask({ file: 'app.js', description: 'Create the main frontend logic', requirements: ['Return production-ready JavaScript', 'Wire UI interactions clearly'], priority: 2 });
    if (/(api|backend|server|database|auth)/.test(lower)) {
      pushTask({ file: 'server.js', description: 'Create the backend server', requirements: ['Use Node.js and clean routes', 'Return complete runnable code'], priority: 2 });
    }
    pushTask({ file: 'README.md', description: 'Create the project README', requirements: ['Explain setup, run, and file structure'], priority: 1 });
  }

  context.plannedFiles = tasks.map((task) => task.file);
  return tasks;
}

function createProjectContext(prompt = '') {
  const stack = inferStack(prompt);
  return {
    goal: prompt,
    stack,
    architecture: inferArchitecture(prompt, stack),
    apiContracts: inferApiContracts(prompt),
    sharedRules: [
      'Return only the final code for the assigned file',
      'Do not include markdown fences',
      'Keep naming consistent with the global context',
      'Assume sibling files will be generated by other agents',
    ],
    plannedFiles: [],
  };
}

function resetOrchestration() {
  for (const taskId of state.orchestration.taskOrder) clearTaskTimer(taskId);
  state.orchestration.projectId = '';
  state.orchestration.context = null;
  state.orchestration.tasks = {};
  state.orchestration.taskOrder = [];
  state.orchestration.workerLoads = {};
}

async function startDistributedBuild() {
  if (!isHostController()) {
    alert('Only the current host can start a distributed build.');
    return;
  }
  const prompt = String(el.projectPrompt.value || '').trim();
  if (!prompt) {
    alert('Write a project prompt first.');
    return;
  }
  resetOrchestration();
  state.orchestration.projectId = `proj_${Date.now()}`;
  state.orchestration.prompt = prompt;
  const context = createProjectContext(prompt);
  const tasks = await buildTaskPlan(prompt, context);
  state.orchestration.context = context;
  state.orchestration.taskOrder = tasks.map((task) => task.taskId);
  state.orchestration.tasks = Object.fromEntries(tasks.map((task) => [task.taskId, task]));
  renderContextPreview();
  renderDashboard();
  terminalLine(`Created task plan with ${tasks.length} file-level subtasks.`, 'success');
  sendMessage({ type: 'project_context', projectId: state.orchestration.projectId, context });
  scheduleTasks();
}

function getAvailableWorkers() {
  const loads = state.orchestration.workerLoads;
  const workers = [];
  if (state.ai.ready) {
    workers.push({ clientId: state.clientId || 'local-host', nickname: `${state.nickname || 'Host'} (host)`, roleMode: 'host', aiReady: true, busy: state.peerExecution.busy || Number(loads[state.clientId] || 0) > 0, currentLoad: Number(loads[state.clientId] || 0), isSelf: true });
  }
  state.members.filter((member) => member.clientId !== state.clientId && member.roleMode === 'peer' && member.aiReady).forEach((member) => {
    workers.push({ clientId: member.clientId, nickname: member.nickname || member.clientId, roleMode: 'peer', aiReady: true, busy: !!member.busy, currentLoad: Number(loads[member.clientId] || 0), isSelf: false });
  });
  return workers;
}

function chooseWorkerForTask(task) {
  const workers = getAvailableWorkers();
  if (!workers.length) return null;
  const idleWorkers = workers.filter((worker) => Number(worker.currentLoad || 0) <= 0 && !worker.busy);
  const pool = idleWorkers.length ? idleWorkers : [];
  if (!pool.length) return null;
  const prefersHost = /package\.json|server\.js|README\.md/i.test(task.file);
  const sorted = [...pool].sort((left, right) => {
    if (prefersHost && left.roleMode !== right.roleMode) {
      if (left.roleMode === 'host') return -1;
      if (right.roleMode === 'host') return 1;
    }
    return (left.currentLoad - right.currentLoad) || left.nickname.localeCompare(right.nickname);
  });
  return sorted[0] || null;
}

function clearScheduleRetryTimer() {
  if (state.orchestration._scheduleRetryTimer) {
    clearTimeout(state.orchestration._scheduleRetryTimer);
    state.orchestration._scheduleRetryTimer = null;
  }
}

function ensureScheduleRetryTimer(delayMs = 5000) {
  if (state.orchestration._scheduleRetryTimer) return;
  state.orchestration._scheduleRetryTimer = setTimeout(() => {
    state.orchestration._scheduleRetryTimer = null;
    scheduleTasks();
  }, delayMs);
}

function scheduleTasks() {
  if (!isHostController()) return;
  const queuedTasks = state.orchestration.taskOrder.map((id) => state.orchestration.tasks[id]).filter((task) => task && task.status === 'queued').sort((a, b) => a.priority - b.priority);
  if (!queuedTasks.length) {
    clearScheduleRetryTimer();
    renderDashboard();
    if (state.orchestration.taskOrder.length && state.orchestration.taskOrder.every((id) => state.orchestration.tasks[id]?.status === 'completed')) {
      terminalLine('All tasks completed. Final project merged into the file explorer.', 'success');
    }
    return;
  }
  let assignedAny = false;
  for (const task of queuedTasks) {
    const worker = chooseWorkerForTask(task);
    if (!worker) break;
    assignedAny = true;
    assignTask(task, worker);
  }
  if (!assignedAny) ensureScheduleRetryTimer(5000);
  else clearScheduleRetryTimer();
  renderDashboard();
}

function assignTask(task, worker) {
  task.status = 'assigned';
  task.assignedTo = worker.clientId;
  task.assignedLabel = worker.nickname;
  task.progressMessage = worker.isSelf ? 'Host agent starting generation…' : 'Assigned to peer worker';
  state.orchestration.workerLoads[worker.clientId] = Number(state.orchestration.workerLoads[worker.clientId] || 0) + 1;
  renderDashboard();
  if (worker.isSelf) runTaskLocally(task);
  else sendMessage({ type: 'task_assign', targetClientId: worker.clientId, projectId: state.orchestration.projectId, context: state.orchestration.context, task });
  setTaskTimer(task.taskId);
}

function setTaskTimer(taskId) {
  clearTaskTimer(taskId);
  const task = state.orchestration.tasks[taskId];
  if (!task) return;
  task._timer = setTimeout(() => {
    if (!task || task.status === 'completed') return;
    terminalLine(`Task ${task.file} timed out on ${task.assignedLabel || task.assignedTo}. Reassigning…`, 'warn');
    requeueTask(task, 'Timed out');
  }, task.timeoutMs || 120000);
}

function clearTaskTimer(taskId) {
  const task = state.orchestration.tasks[taskId];
  if (task && task._timer) {
    clearTimeout(task._timer);
    task._timer = null;
  }
}

function requeueTask(task, reason = '') {
  clearTaskTimer(task.taskId);
  const assignedTo = task.assignedTo;
  if (assignedTo) state.orchestration.workerLoads[assignedTo] = Math.max(0, Number(state.orchestration.workerLoads[assignedTo] || 0) - 1);
  task.assignedTo = '';
  task.assignedLabel = '';
  task.progressMessage = reason || '';
  task.retries = Number(task.retries || 0) + 1;
  if (task.retries > Number(task.maxRetries || 2)) {
    task.status = 'failed';
    terminalLine(`Task ${task.file} failed permanently after retries.`, 'error');
  } else task.status = 'queued';
  renderDashboard();
  scheduleTasks();
}

function handleHostTaskProgress(message) {
  const task = state.orchestration.tasks[message.taskId];
  if (!task) return;
  task.status = message.status || task.status;
  task.progressMessage = message.message || task.progressMessage;
  renderDashboard();
}

function handleHostTaskResult(message) {
  const task = state.orchestration.tasks[message.taskId];
  if (!task) return;
  clearTaskTimer(task.taskId);
  if (task.assignedTo) state.orchestration.workerLoads[task.assignedTo] = Math.max(0, Number(state.orchestration.workerLoads[task.assignedTo] || 0) - 1);
  task.status = 'completed';
  task.progressMessage = message.summary || 'Completed';
  task.code = message.code || '';
  if (message.file) {
    state.vfs[message.file] = message.code || '';
    if (!state.activeFile || !state.vfs[state.activeFile]) state.activeFile = message.file;
    persistState();
    renderFiles();
    if (message.file === state.activeFile) switchFile(state.activeFile);
    scheduleSnapshotPush();
  }
  terminalLine(`Completed ${task.file} from ${task.assignedLabel || task.assignedTo || 'worker'}.`, 'success');
  renderDashboard();
  scheduleTasks();
}

function handleHostTaskFailed(message) {
  const task = state.orchestration.tasks[message.taskId];
  if (!task) return;
  terminalLine(`Task ${task.file} failed on ${task.assignedLabel || task.assignedTo}: ${message.error || 'Unknown error'}`, 'warn');
  requeueTask(task, message.error || 'Worker failed');
}

function reconcileTasksWithMembership() {
  if (!isHostController()) return;
  const activeClientIds = new Set(state.members.map((member) => member.clientId));
  for (const taskId of state.orchestration.taskOrder) {
    const task = state.orchestration.tasks[taskId];
    if (!task || task.status === 'completed' || task.status === 'failed' || !task.assignedTo) continue;
    if (task.assignedTo === state.clientId) continue;
    if (!activeClientIds.has(task.assignedTo)) {
      terminalLine(`Worker for ${task.file} left the room. Reassigning…`, 'warn');
      requeueTask(task, 'Assigned worker disconnected');
    }
  }
}

async function probeWebGpuAvailability() {
  if ((!('gpu' in navigator) || !navigator.gpu) && !window.isSecureContext) {
    const secureUrl = state.lanInfo?.peerHttpsUrls?.[0] || state.lanInfo?.localHttps || '';
    return { available: false, reason: secureUrl ? `This browser does not expose WebGPU on the current origin. Open the secure LAN URL instead: ${secureUrl}` : 'This browser does not expose WebGPU on the current origin. Use the HTTPS LAN URL and accept the certificate once.' };
  }
  if (!('gpu' in navigator) || !navigator.gpu) return { available: false, reason: 'This browser does not expose WebGPU.' };
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return { available: false, reason: 'No GPU adapter available.' };
    return { available: true };
  } catch (error) {
    return { available: false, reason: error?.message || 'WebGPU adapter request failed.' };
  }
}

function setModelProgress(text, progress = 0, show = true) {
  el.modelProgressWrap.classList.toggle('hidden', !show);
  el.modelProgressText.textContent = text;
  el.modelProgressFill.style.width = `${Math.max(0, Math.min(100, progress * 100))}%`;
}

async function ensureModelLoaded(options = {}) {
  const forceReload = !!options.forceReload;
  if (state.ai.loading && state.ai.loadPromise) return state.ai.loadPromise;
  if (state.ai.ready && state.ai.engine && !forceReload) return state.ai.engine;

  const requestId = state.ai.loadRequestId + 1;
  state.ai.loadRequestId = requestId;
  state.ai.loading = true;
  state.ai.ready = false;
  state.ai.lastError = '';
  state.ai.lastProgressAt = Date.now();
  updateStatusPills();
  setModelProgress('Loading local WebLLM model…', 0.01, true);
  terminalSection(`Model load • ${state.ai.selectedModel}`, 'accent');
  setModelHelp('Starting local model load. Keep this tab open and wait for the first download to finish.', 'info');

  const watchdog = setInterval(() => {
    if (!state.ai.loading || requestId !== state.ai.loadRequestId) {
      clearInterval(watchdog);
      return;
    }
    if (Date.now() - state.ai.lastProgressAt > 20000) {
      setModelHelp('Still working… if this is the first run, keep internet on. Use Diagnostics to check endpoint reachability or Cancel → Retry.', 'info');
      state.ai.lastProgressAt = Date.now();
    }
  }, 5000);

  const coreLoad = (async () => {
    const webGpu = await probeWebGpuAvailability();
    if (!webGpu.available) throw new Error(webGpu.reason || 'WebGPU unavailable.');
    const preflightPromise = fetchModelPreflight({ background: true }).then((preflight) => {
      const failedChecks = Array.isArray(preflight?.checks) ? preflight.checks.filter((item) => !item.ok) : [];
      if (failedChecks.length) {
        terminalLine(`Model asset reachability warning: ${failedChecks.map((item) => item.name).join(', ')}`, 'warn');
        setModelHelp('Model download endpoints look slow or blocked. Keep internet on for first-time load, then try Retry if it stalls.', 'error');
      }
      return preflight;
    }).catch(() => ({ ok: false }));
    await ensureWebLLMModuleLoaded();

    if (forceReload) resetAiRuntime('Reload requested.');
    if (!state.ai.engine) {
      state.ai.worker = new Worker('/webllm-worker.js', { type: 'module' });
      state.ai.engine = await CreateWebWorkerMLCEngine(state.ai.worker, state.ai.selectedModel, {
        appConfig: prebuiltAppConfig,
        initProgressCallback(progress) {
          if (requestId !== state.ai.loadRequestId) return;
          const pct = progress.progress ?? 0;
          const text = progress.text || 'Loading model…';
          state.ai.lastProgressAt = Date.now();
          setModelProgress(text, pct, true);
          if (/download|fetch|cache/i.test(text)) {
            setModelHelp('Downloading model files. First-time loads can take several minutes on every laptop.', 'info');
          } else if (/compile|warm|init/i.test(text)) {
            setModelHelp('Preparing the model on the GPU. The first load can look slow during shader compile and warmup.', 'info');
          }
        },
      });
    } else {
      await state.ai.engine.reload(state.ai.selectedModel);
    }
    return state.ai.engine;
  })();

  state.ai.loadPromise = Promise.race([
    coreLoad,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`Model load timed out after ${Math.round(MODEL_LOAD_TIMEOUT_MS / 60000)} minutes. Use Diagnostics, then Cancel → Retry.`)), MODEL_LOAD_TIMEOUT_MS)),
  ]).then((engine) => {
    if (requestId !== state.ai.loadRequestId) throw new Error('Model load superseded by a newer request.');
    state.ai.ready = true;
    state.ai.lastError = '';
    terminalLine(`Model ready: ${state.ai.selectedModel}`, 'success');
    setModelProgress(`Loaded ${state.ai.selectedModel}`, 1, true);
    setModelHelp(`Loaded ${state.ai.selectedModel}. You can now chat, debug, and generate code locally.`, 'success');
    return engine;
  }).catch((error) => {
    const message = error?.message || 'Model load failed.';
    if (/superseded by a newer request/i.test(message)) return Promise.reject(error);
    resetAiRuntime(message);
    state.ai.lastError = message;
    setModelProgress(message, 0, true);
    setModelHelp(message, 'error');
    throw error;
  }).finally(() => {
    clearInterval(watchdog);
    if (requestId === state.ai.loadRequestId) {
      state.ai.loading = false;
      state.ai.loadPromise = null;
      updateStatusPills();
      updateProfile();
    }
  });

  return state.ai.loadPromise;
}

function sanitizeGeneratedCode(raw = '', task = {}) {
  let text = String(raw || '').trim();
  const blockMatch = text.match(/```[\w-]*\n([\s\S]*?)```/);
  if (blockMatch) text = blockMatch[1].trim();
  text = text.replace(/^```[\w-]*\n?/, '').replace(/```$/, '').trim();
  if (!text) return fallbackContentForTask(task, state.orchestration.context || {});
  return text;
}

function buildPeerPrompt(task, context = {}) {
  const fileList = Array.isArray(context.plannedFiles) ? context.plannedFiles.join(', ') : '';
  const knownFiles = Object.keys(state.vfs).slice(0, 8).map((name) => `${name}:\n${String(state.vfs[name] || '').slice(0, 280)}`).join('\n\n');
  return `
You are a peer coding agent inside a distributed coding swarm.

GLOBAL PROJECT GOAL:
${context.goal || ''}

STACK:
${(context.stack || []).join(', ')}

ARCHITECTURE:
${context.architecture || ''}

API CONTRACTS:
${JSON.stringify(context.apiContracts || {}, null, 2)}

PLANNED FILES:
${fileList}

TASK FILE:
${task.file}

TASK DESCRIPTION:
${task.description}

TASK REQUIREMENTS:
${(task.requirements || []).map((item) => `- ${item}`).join('\n')}

EXISTING FILE CONTEXT:
${knownFiles || 'No files yet.'}

STRICT OUTPUT RULES:
- Return only the final contents for ${task.file}
- Do not include markdown fences
- Do not explain your answer
- Keep names consistent with the global context
- Produce complete code, not partial snippets
`.trim();
}

async function streamModel(messages, onChunk) {
  await ensureModelLoaded();
  const completion = await state.ai.engine.chat.completions.create({ messages, stream: true, temperature: 0.2 });
  for await (const chunk of completion) {
    const text = chunk.choices?.[0]?.delta?.content || '';
    if (text) onChunk(text);
  }
}

async function generateCodeForTask(task) {
  const prompt = buildPeerPrompt(task, state.orchestration.context || {});
  let generated = '';
  await streamModel([{ role: 'user', content: prompt }], (chunk) => { generated += chunk; });
  return sanitizeGeneratedCode(generated, task);
}

function fallbackContentForTask(task, context = {}) {
  const lower = String(task.file || '').toLowerCase();
  const goal = context.goal || 'project';
  if (lower === 'readme.md') {
    return `# ${toTitle(goal)}\n\n## Setup\n\n1. Install dependencies\n2. Start the application\n3. Open the app in the browser\n\n## Files\n\n- ${context.plannedFiles?.join('\n- ') || 'Project files'}\n`;
  }
  if (lower === 'package.json') {
    return `{
  "name": "generated-project",
  "version": "1.0.0",
  "scripts": {
    "start": "node server.js"
  }
}\n`;
  }
  if (lower.endsWith('.html')) {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${toTitle(goal)}</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="app">
    <h1>${toTitle(goal)}</h1>
  </main>
  <script src="app.js"></script>
</body>
</html>
`;
  }
  if (lower.endsWith('.css')) {
    return `body {
  margin: 0;
  font-family: system-ui, sans-serif;
  background: #101218;
  color: #e8ebf5;
}

.app {
  max-width: 960px;
  margin: 0 auto;
  padding: 2rem;
}
`;
  }
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return `console.log('Generated file for ${task.file}');\n`;
  if (lower.endsWith('.md')) return `# ${toTitle(goal)}\n`;
  return starterForFile(task.file || 'main.js');
}

async function runTaskLocally(task) {
  state.peerExecution.busy = true;
  state.peerExecution.currentTaskId = task.taskId;
  updateProfile();
  handleHostTaskProgress({ taskId: task.taskId, status: 'generating', message: 'Host agent is generating…' });
  try {
    const code = await generateCodeForTask(task);
    handleHostTaskResult({ taskId: task.taskId, file: task.file, code, summary: 'Host completed task' });
  } catch (error) {
    handleHostTaskFailed({ taskId: task.taskId, error: error?.message || 'Local host generation failed' });
  } finally {
    state.peerExecution.busy = false;
    state.peerExecution.currentTaskId = '';
    updateProfile();
  }
}

async function executePeerTask(task, hostClientId) {
  if (!task || !hostClientId) return;
  if (!state.ai.ready) {
    sendMessage({ type: 'task_failed', targetClientId: hostClientId, taskId: task.taskId, error: 'Peer model is not loaded.' });
    return;
  }
  if (state.peerExecution.busy) {
    sendMessage({ type: 'task_failed', targetClientId: hostClientId, taskId: task.taskId, error: 'Peer is already busy.' });
    return;
  }
  state.peerExecution.busy = true;
  state.peerExecution.currentTaskId = task.taskId;
  updateProfile();
  sendMessage({ type: 'task_progress', targetClientId: hostClientId, taskId: task.taskId, status: 'generating', message: 'Peer agent is thinking…' });
  try {
    const code = await generateCodeForTask(task);
    sendMessage({ type: 'task_result', targetClientId: hostClientId, taskId: task.taskId, file: task.file, code, summary: `${state.nickname} completed ${task.file}` });
    terminalLine(`Completed assigned task ${task.file}`, 'success');
  } catch (error) {
    sendMessage({ type: 'task_failed', targetClientId: hostClientId, taskId: task.taskId, error: error?.message || 'Peer generation failed' });
    terminalLine(`Failed assigned task ${task.file}: ${error?.message || 'unknown error'}`, 'error');
  } finally {
    state.peerExecution.busy = false;
    state.peerExecution.currentTaskId = '';
    updateProfile();
  }
}

async function ensurePyodideLoaded() {
  if (state.pyodide) return state.pyodide;
  if (state.pyodidePromise) return state.pyodidePromise;
  state.pyodidePromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-pyodide="1"]');
    const cleanupFailure = (error) => {
      state.pyodidePromise = null;
      reject(error);
    };
    const load = async () => {
      try {
        const instance = await window.loadPyodide({ indexURL: `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/` });
        state.pyodide = instance;
        resolve(instance);
      } catch (error) {
        cleanupFailure(error);
      }
    };
    if (existing && window.loadPyodide) { load(); return; }
    const script = document.createElement('script');
    script.dataset.pyodide = '1';
    script.src = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/pyodide.js`;
    script.onload = () => load();
    script.onerror = () => {
      script.remove();
      cleanupFailure(new Error('Pyodide failed to load.'));
    };
    document.head.appendChild(script);
  });
  return state.pyodidePromise;
}

function normalizeExecutionUrl(value = '') {
  return String(value || '').trim().replace(/\/$/, '');
}

function getFileExtension(filename = '') {
  const parts = String(filename || '').toLowerCase().split('.');
  return parts.length > 1 ? `.${parts.pop()}` : '';
}

function shouldRunLocally(filename = '') {
  const ext = getFileExtension(filename);
  return ext === '.js' || ext === '.mjs' || ext === '.html' || ext === '.htm' || ext === '.py';
}

async function runThroughServer(filename, content) {
  const response = await fetch('/api/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename,
      content,
      runnerUrl: normalizeExecutionUrl(state.settings.runnerUrl),
      localCompilerUrl: normalizeExecutionUrl(state.settings.localCompilerUrl),
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.error || payload.message || 'Remote execution failed.');
  }
  return payload;
}

async function runCurrentFile() {
  if (state.ui.runBusy) return;
  state.ui.runBusy = true;
  setRunButtonState();
  const file = state.activeFile;
  const content = state.vfs[file] || '';
  const lang = getLanguageFromFilename(file);
  const ext = getFileExtension(file);
  terminalSection(`Run • ${file}`, 'accent');
  terminalLine(`Running ${file}…`, 'accent');
  showToast(`Running ${file}…`, 'info', 1400);
  try {
    if ((lang === 'javascript' && ext !== '.jsx') || ext === '.mjs') {
      const payload = JSON.stringify(String(content || ''));
      const workerCode = `
        const code = ${payload};
        const send = (kind, value) => postMessage({ kind, value });
        console.log = (...args) => send('log', args.join(' '));
        console.error = (...args) => send('error', args.join(' '));
        try {
          new Function(code)();
        } catch (error) {
          send('error', error && error.stack ? error.stack : String(error && error.message ? error.message : error));
        }
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      const logs = [];
      const errors = [];
      let hardTimer = null;
      let settleTimer = null;
      let finished = false;
      const finalize = (timedOut = false) => {
        if (finished) return;
        finished = true;
        if (settleTimer) clearTimeout(settleTimer);
        if (hardTimer) clearTimeout(hardTimer);
        worker.terminate();
        URL.revokeObjectURL(url);
        const stderr = errors.join('\n').trim();
        const stdout = logs.join('\n').trim();
        if (timedOut && !stderr) errors.push('Execution timed out.');
        rememberExecution({
          file,
          stdout,
          stderr: errors.join('\n').trim(),
          compileStderr: '',
          source: 'browser-js',
          ok: errors.length === 0,
        });
        showToast(errors.length ? `Run finished with errors in ${file}.` : `${file} ran successfully.`, errors.length ? 'warn' : 'success', 1700);
      };
      const queueFinalize = () => {
        if (settleTimer) clearTimeout(settleTimer);
        settleTimer = setTimeout(() => finalize(false), 180);
      };
      hardTimer = setTimeout(() => {
        errors.push('Execution timed out.');
        terminalLine('Execution timed out.', 'error');
        finalize(true);
      }, 10000);
      worker.onmessage = (event) => {
        const value = String(event.data.value || '');
        if (event.data.kind === 'error') {
          errors.push(value);
          terminalLine(value, 'error', { label: 'stderr' });
        } else {
          logs.push(value);
          terminalLine(value, 'info', { label: 'stdout' });
        }
        queueFinalize();
      };
      worker.onerror = (error) => {
        const message = error.message || 'Worker error';
        errors.push(message);
        terminalLine(message, 'error', { label: 'worker' });
        finalize(false);
      };
      queueFinalize();
      return;
    }

    if (lang === 'html') {
      const blob = new Blob([content], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      terminalLine('Opened HTML preview in a new tab.', 'success', { label: 'html' });
      rememberExecution({ file, stdout: 'Opened HTML preview in a new tab.', stderr: '', compileStderr: '', source: 'html-preview', ok: true });
      showToast('Opened HTML preview.', 'success', 1600);
      return;
    }

    if (lang === 'python') {
      try {
        const logs = [];
        const errors = [];
        const pyodide = await ensurePyodideLoaded();
        pyodide.setStdout({ batched: (text) => { logs.push(text); terminalLine(text, 'info', { label: 'stdout' }); } });
        pyodide.setStderr({ batched: (text) => { errors.push(text); terminalLine(text, 'error', { label: 'stderr' }); } });
        pyodide.runPython(content);
        rememberExecution({ file, stdout: logs.join('\n').trim(), stderr: errors.join('\n').trim(), compileStderr: '', source: 'pyodide', ok: errors.length === 0 });
        showToast(errors.length ? `Python finished with errors in ${file}.` : `${file} ran successfully.`, errors.length ? 'warn' : 'success', 1700);
      } catch (error) {
        terminalLine(error.message || 'Python execution failed.', 'error', { label: 'python' });
        rememberExecution({ file, stdout: '', stderr: error.message || 'Python execution failed.', compileStderr: '', source: 'pyodide', ok: false });
        showToast(error.message || 'Python execution failed.', 'error', 2200);
      }
      return;
    }

    try {
      const result = await runThroughServer(file, content);
      if (result.stdout) terminalLine(result.stdout, 'info', { label: 'stdout' });
      if (result.stderr) terminalLine(result.stderr, 'error', { label: 'stderr' });
      if (result.compile_stderr) terminalLine(result.compile_stderr, 'error', { label: 'compile' });
      if (!result.stdout && !result.stderr && !result.compile_stderr) terminalLine(`Execution finished via ${result.source || 'runner'} with no output.`, 'success');
      else terminalLine(`Execution source: ${result.source || 'runner'}`, 'success');
      rememberExecution({
        file,
        stdout: result.stdout || '',
        stderr: result.stderr || '',
        compileStderr: result.compile_stderr || '',
        source: result.source || 'runner',
        ok: !result.stderr && !result.compile_stderr,
      });
      showToast((!result.stderr && !result.compile_stderr) ? `${file} ran successfully.` : `Run finished with errors in ${file}.`, (!result.stderr && !result.compile_stderr) ? 'success' : 'warn', 1700);
    } catch (error) {
      const message = error.message || 'Execution failed.';
      terminalLine(message, 'error');
      rememberExecution({ file, stdout: '', stderr: message, compileStderr: '', source: 'runner', ok: false });
      showToast(message, 'error', 2200);
    }
  } finally {
    state.ui.runBusy = false;
    setRunButtonState();
  }
}

function downloadActiveFile() {
  const file = state.activeFile;
  if (!file || !state.vfs[file]) return;
  downloadBlob(file.split('/').pop(), new Blob([state.vfs[file]], { type: 'text/plain;charset=utf-8' }));
  terminalLine(`Downloaded ${file}.`, 'success');
  showToast(`Downloaded ${file}.`, 'success', 1500);
}

function leaveRoom() {
  if (!state.roomCode || state.ui.roomBusy) return;
  state.ui.roomBusy = true;
  setRoomButtonsState();
  sendMessage({ type: 'leave_room' });
  terminalLine('Leaving current room…', 'warn');
}

function askAgentToDebugActiveFile() {
  const issue = getLatestExecutionIssue();
  const prompt = issue
    ? `Debug the active file using this latest run issue and return the full corrected file in a fenced code block.

${issue}`
    : 'Review the active file for bugs and return the full corrected file in a fenced code block.';
  if (el.chatInput) el.chatInput.value = prompt;
  persistState();
  sendChatMessage();
}

async function exportZip() {
  if (!window.JSZip) {
    terminalLine('ZIP export is not ready yet. Reload once and try again.', 'error');
    showToast('ZIP export is not ready yet.', 'error', 1800);
    return;
  }
  const zip = new window.JSZip();
  Object.entries(state.vfs).forEach(([filename, content]) => zip.file(filename, content));
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'southstack-generated-project.zip'; a.click();
  URL.revokeObjectURL(url);
  terminalLine('Exported project ZIP.', 'success');
  showToast('Project ZIP exported.', 'success', 1800);
}

function copyRoomLink() {
  if (!state.roomCode) { alert('Create or join a room first.'); return; }
  const url = `${location.origin}${location.pathname}?room=${state.roomCode}`;
  navigator.clipboard.writeText(url).then(() => { terminalLine('Room link copied.', 'success'); showToast('Room link copied.', 'success', 1500); });
}

function bindEvents() {
  el.nicknameInput.value = state.nickname;
  el.roleSelect.value = state.roleMode;
  el.joinRoomInput.addEventListener('input', () => { el.joinRoomInput.value = normalizeRoomCode(el.joinRoomInput.value); });
  el.createRoomBtn.onclick = () => createRoom();
  el.joinRoomBtn.onclick = () => joinRoom();
  el.copyRoomLinkBtn.onclick = () => copyRoomLink();
  if (el.leaveRoomBtn) el.leaveRoomBtn.onclick = () => leaveRoom();
  el.roleSelect.onchange = () => { state.roleMode = el.roleSelect.value === 'peer' ? 'peer' : 'host'; persistState(); updateRoleUI(); updateProfile(); };
  el.nicknameInput.onchange = () => { state.nickname = String(el.nicknameInput.value || '').trim() || 'Agent'; persistState(); updateProfile(); };
  el.modelSelect.onchange = () => {
    state.ai.selectedModel = String(el.modelSelect.value || DEFAULT_MODEL_ID);
    state.ai.ready = false;
    state.ai.lastError = '';
    setModelHelp('Model selection changed. Load the model on each laptop before chatting or distributed execution.', 'info');
    persistState();
    updateStatusPills();
  };
  el.loadModelBtn.onclick = async () => {
    try { await ensureModelLoaded(); }
    catch (error) { const message = error?.message || 'Model load failed.'; terminalLine(message, 'error'); showToast(message, 'error', 2800); }
  };
  if (el.retryModelBtn) el.retryModelBtn.onclick = async () => {
    try { resetAiRuntime('Retry requested.'); await ensureModelLoaded({ forceReload: true }); }
    catch (error) { const message = error?.message || 'Retry failed.'; terminalLine(message, 'error'); showToast(message, 'error', 2800); }
  };
  if (el.cancelModelBtn) el.cancelModelBtn.onclick = () => cancelModelLoad();
  if (el.modelDiagnosticsBtn) el.modelDiagnosticsBtn.onclick = () => runModelDiagnostics();
  el.newFileBtn.onclick = () => { const name = el.newFileInput.value; createFile(name); if (name) showToast(`Created ${name}.`, 'success', 1500); el.newFileInput.value = ''; };
  if (el.newFolderBtn) el.newFolderBtn.onclick = () => { const name = window.prompt('Folder name', state.selectedEntry?.type === 'folder' ? '' : 'src'); if (name) { createFolder(name); showToast(`Created folder ${name}.`, 'success', 1500); } };
  if (el.renameEntryBtn) el.renameEntryBtn.onclick = () => renameSelectedEntry();
  el.newFileInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') { const name = el.newFileInput.value; createFile(name); if (name) showToast(`Created ${name}.`, 'success', 1500); el.newFileInput.value = ''; } });
  el.deleteFileBtn.onclick = () => deleteSelectedEntry();
  if (el.downloadFileBtn) el.downloadFileBtn.onclick = () => downloadActiveFile();
  el.exportZipBtn.onclick = () => exportZip();
  el.pushSnapshotBtn.onclick = () => {
    if (!isHostController()) { alert('Only the current host can push the authoritative snapshot.'); return; }
    sendMessage({ type: 'snapshot_update', snapshot: getSnapshot() });
    terminalLine('Snapshot pushed to peers.', 'success');
  };
  el.runFileBtn.onclick = () => runCurrentFile();
  if (el.autoDebugBtn) el.autoDebugBtn.onclick = () => autoDebugCurrentFile();
  if (el.workspaceCodeBtn) el.workspaceCodeBtn.onclick = () => setWorkspaceMode('code');
  if (el.workspaceBuilderBtn) el.workspaceBuilderBtn.onclick = () => setWorkspaceMode('builder');
  if (el.builderToggleLeftBtn) el.builderToggleLeftBtn.onclick = () => {
    state.ui.builderLeftPanelOpen = !state.ui.builderLeftPanelOpen;
    if (state.ui.builderLeftPanelOpen) state.ui.builderFocusMode = false;
    renderBuilderPanelLayout();
    requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
  };
  if (el.builderToggleRightBtn) el.builderToggleRightBtn.onclick = () => {
    state.ui.builderRightPanelOpen = !state.ui.builderRightPanelOpen;
    if (state.ui.builderRightPanelOpen) state.ui.builderFocusMode = false;
    renderBuilderPanelLayout();
    requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
  };
  if (el.builderFocusBtn) el.builderFocusBtn.onclick = () => toggleBuilderFocusMode();
  if (el.builderPresetDesktopBtn) el.builderPresetDesktopBtn.onclick = () => setBuilderCanvasPreset('desktop');
  if (el.builderPresetTabletBtn) el.builderPresetTabletBtn.onclick = () => setBuilderCanvasPreset('tablet');
  if (el.builderPresetMobileBtn) el.builderPresetMobileBtn.onclick = () => setBuilderCanvasPreset('mobile');
  if (el.builderTemplateLandingBtn) el.builderTemplateLandingBtn.onclick = () => applyBuilderTemplate('landing');
  if (el.builderTemplateDashboardBtn) el.builderTemplateDashboardBtn.onclick = () => applyBuilderTemplate('dashboard');
  if (el.builderTemplateMobileBtn) el.builderTemplateMobileBtn.onclick = () => applyBuilderTemplate('mobile');
  if (el.builderZoomOutBtn) el.builderZoomOutBtn.onclick = () => setBuilderZoom(getBuilderZoom() - 0.1);
  if (el.builderZoomInBtn) el.builderZoomInBtn.onclick = () => setBuilderZoom(getBuilderZoom() + 0.1);
  if (el.builderZoomFitBtn) el.builderZoomFitBtn.onclick = () => fitBuilderCanvasToViewport({ persist: true });
  if (el.builderPushBtn) el.builderPushBtn.onclick = () => { if (state.roomCode && !isHostController()) { sendMessage({ type: 'builder_action', targetClientId: state.hostClientId, action: { kind: 'sync_request' } }); showToast('Requested a fresh builder sync from the host.', 'info', 1700); return; } sendMessage({ type: 'snapshot_update', snapshot: getSnapshot() }); terminalLine('Builder snapshot pushed.', 'success'); };
  if (el.builderSaveHtmlBtn) el.builderSaveHtmlBtn.onclick = () => saveBuilderAsProjectFile('html');
  if (el.builderSaveJsonBtn) el.builderSaveJsonBtn.onclick = () => saveBuilderAsProjectFile('json');
  if (el.builderSaveAgentFileBtn) el.builderSaveAgentFileBtn.onclick = () => saveBuilderAsProjectFile('html', { switchToCode: true });
  if (el.builderClearBtn) el.builderClearBtn.onclick = () => { if (!window.confirm('Clear every component from the shared builder canvas?')) return; requestBuilderAction({ kind: 'replace_all', builder: { ...defaultBuilderState(), prompt: state.builder.prompt, referenceImage: state.builder.referenceImage } }); requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true })); };
  if (el.builderGenerateBtn) el.builderGenerateBtn.onclick = () => generateBuilderWithAgent();
  if (el.builderReferenceUploadBtn) el.builderReferenceUploadBtn.onclick = () => el.builderReferenceInput?.click();
  if (el.builderCaptureReferenceBtn) el.builderCaptureReferenceBtn.onclick = () => el.builderReferenceInput?.click();
  if (el.builderGenerateFromReferenceBtn) el.builderGenerateFromReferenceBtn.onclick = () => generateBuilderFromReference();
  if (el.builderToggleReferenceBtn) el.builderToggleReferenceBtn.onclick = () => toggleBuilderReferenceVisible();
  if (el.builderReferenceToolbarUploadBtn) el.builderReferenceToolbarUploadBtn.onclick = () => el.builderReferenceInput?.click();
  if (el.builderReferenceToolbarGenerateBtn) el.builderReferenceToolbarGenerateBtn.onclick = () => generateBuilderFromReference();
  if (el.builderReferenceToolbarToggleBtn) el.builderReferenceToolbarToggleBtn.onclick = () => toggleBuilderReferenceVisible();
  if (el.builderReferenceExpandBtn) el.builderReferenceExpandBtn.onclick = () => toggleBuilderReferenceExpanded();
  if (el.builderReferenceMinimizeBtn) el.builderReferenceMinimizeBtn.onclick = () => toggleBuilderReferenceVisible(false);
  if (el.builderReferenceDockPreview) el.builderReferenceDockPreview.onclick = () => toggleBuilderReferenceExpanded();
  if (el.builderAddReferenceImageBtn) el.builderAddReferenceImageBtn.onclick = () => addReferenceImageToCanvas();
  if (el.builderClearReferenceBtn) el.builderClearReferenceBtn.onclick = () => requestBuilderAction({ kind: 'clear_reference' });
  if (el.builderReferenceInput) el.builderReferenceInput.addEventListener('change', (event) => importBuilderReferenceImage(event.target.files?.[0]));
  bindBuilderInspectorEvents();
  bindBuilderCanvasEvents();
  if (el.copyTerminalBtn) el.copyTerminalBtn.onclick = () => {
    const lines = [...el.terminalOutput.querySelectorAll('.terminal-entry')].map((node) => {
      const badge = node.querySelector('.terminal-kind-badge')?.textContent || 'log';
      const time = node.querySelector('.terminal-time')?.textContent || '';
      const repeat = node.querySelector('.terminal-repeat-badge:not(.hidden)')?.textContent || '';
      const body = node.querySelector('.terminal-entry-message')?.textContent || '';
      return `[${time}] ${badge}${repeat ? ` ${repeat}` : ''}\n${body}`.trim();
    }).join('\n\n');
    navigator.clipboard.writeText(lines).then(() => { terminalLine('Terminal log copied.', 'success', { label: 'copy' }); showToast('Terminal copied.', 'success', 1500); });
  };
  el.clearTerminalBtn.onclick = () => {
    el.terminalOutput.innerHTML = '';
    resetTerminalRepeatState();
    state.terminal.sectionCount = 0;
    updateTerminalMeta('Idle', 'No run yet');
  };
  el.startBuildBtn.onclick = () => startDistributedBuild();
  el.voicePromptBtn.onclick = () => toggleVoiceInput('prompt');
  if (el.builderVoicePromptBtn) el.builderVoicePromptBtn.onclick = () => toggleVoiceInput('builder');
  if (el.builderVoiceToolbarBtn) el.builderVoiceToolbarBtn.onclick = () => toggleVoiceInput('builder');
  if (el.builderClearPromptBtn) el.builderClearPromptBtn.onclick = () => {
    if (state.voice.listening && state.voice.target === 'builder') {
      try { state.voice.recognition?.stop(); } catch {}
    }
    if (el.builderPrompt) el.builderPrompt.value = '';
    state.builder.prompt = '';
    setVoiceStatus('Builder prompt cleared. You can type or speak a new prompt.', 'ready', 'builder');
    persistState();
  };
  el.chatMicBtn.onclick = () => toggleVoiceInput('chat');
  el.sendChatBtn.onclick = () => sendChatMessage();
  if (el.chatDebugBtn) el.chatDebugBtn.onclick = () => askAgentToDebugActiveFile();
  if (el.newChatBtn) el.newChatBtn.onclick = () => resetChatForFreshStart();
  if (el.clearChatBtn) el.clearChatBtn.onclick = () => clearChatHistory();
  if (el.renameChatBtn) el.renameChatBtn.onclick = () => renameChatSession();
  if (el.deleteChatBtn) el.deleteChatBtn.onclick = () => deleteChatSession();
  if (el.forceFileContextToggle) el.forceFileContextToggle.onchange = () => { state.chat.forceFileContext = !!el.forceFileContextToggle.checked; updateChatContextHint(); updateFreshChatNote(); persistState(); showToast(state.chat.forceFileContext ? 'Active file context forced for chat.' : 'Chat back to automatic context mode.', 'info', 1700); };
  if (el.chatModeSelect) el.chatModeSelect.onchange = () => { state.chat.mode = String(el.chatModeSelect.value || 'auto'); updateChatContextHint(); updateFreshChatNote(); persistState(); showToast(`Chat mode: ${state.chat.mode}.`, 'info', 1500); };
  if (el.chatSelfCheckToggle) el.chatSelfCheckToggle.onchange = () => { state.chat.selfCheck = !!el.chatSelfCheckToggle.checked; persistState(); showToast(state.chat.selfCheck ? 'Reply polishing enabled.' : 'Reply polishing disabled.', 'info', 1400); };
  document.querySelectorAll('[data-chat-preset]').forEach((btn) => btn.addEventListener('click', () => applyChatPreset(btn.getAttribute('data-chat-preset') || '')));
  el.aiVoiceToggleBtn.onclick = () => {
    state.voice.aiVoiceEnabled = !state.voice.aiVoiceEnabled;
    refreshAiVoiceToggle();
    persistState();
    showToast(state.voice.aiVoiceEnabled ? 'AI voice enabled.' : 'AI voice disabled.', 'info', 1500);
    if (!state.voice.aiVoiceEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  };
  el.projectPrompt.addEventListener('input', debounce(persistState, 120));
  if (el.builderPrompt) el.builderPrompt.addEventListener('input', debounce(() => { state.builder.prompt = String(el.builderPrompt.value || ''); persistState(); }, 120));
  el.chatInput.addEventListener('input', debounce(persistState, 120));
  el.chatInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendChatMessage();
    }
  });
  el.runnerUrlInput.addEventListener('input', debounce(() => {
    state.settings.runnerUrl = normalizeExecutionUrl(el.runnerUrlInput.value);
    persistState();
  }, 120));
  el.localCompilerUrlInput.addEventListener('input', debounce(() => {
    state.settings.localCompilerUrl = normalizeExecutionUrl(el.localCompilerUrlInput.value);
    persistState();
  }, 120));
  if (el.fileList) {
    el.fileList.addEventListener('click', (event) => {
      const actionBtn = event.target.closest('[data-entry-action]');
      if (actionBtn) {
        const type = actionBtn.getAttribute('data-entry-type') || 'file';
        const path = actionBtn.getAttribute('data-entry-path') || '';
        state.selectedEntry = { type, path };
        if (actionBtn.dataset.entryAction === 'rename') renameSelectedEntry();
        if (actionBtn.dataset.entryAction === 'delete') deleteSelectedEntry();
        return;
      }
      const row = event.target.closest('[data-entry-type]');
      if (!row) return;
      const type = row.getAttribute('data-entry-type') || 'file';
      const path = row.getAttribute('data-entry-path') || '';
      state.selectedEntry = { type, path };
      if (type === 'file') switchFile(path);
      else { renderFiles(); persistState(); }
    });
  }

  if (el.chatSessionList) {
    el.chatSessionList.addEventListener('click', (event) => {
      const actionBtn = event.target.closest('[data-session-action]');
      if (actionBtn) {
        event.stopPropagation();
        const sessionId = actionBtn.getAttribute('data-session-id') || '';
        if (actionBtn.dataset.sessionAction === 'rename') renameChatSession(sessionId);
        if (actionBtn.dataset.sessionAction === 'delete') deleteChatSession(sessionId);
        return;
      }
      const row = event.target.closest('[data-session-id]');
      if (!row) return;
      const sessionId = row.getAttribute('data-session-id') || '';
      switchChatSession(sessionId);
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.chat.preview) {
      closeDraftPreview();
    }
    const meta = event.ctrlKey || event.metaKey;
    if (!meta) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      runCurrentFile();
    }
    if (event.key === 'Enter' && event.shiftKey) {
      event.preventDefault();
      autoDebugCurrentFile();
    }
  });

  if (el.chatMessages) {
    el.chatMessages.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-chat-action]');
      if (!btn) return;
      const index = Number(btn.getAttribute('data-chat-index'));
      const action = btn.getAttribute('data-chat-action');
      if (action === 'apply') applyChatDraft(index);
      if (action === 'new-file') applyDraftAsNewFile(index);
      if (action === 'preview') openDraftPreview(index);
      if (action === 'insert') insertDraftAtCursor(index);
      if (action === 'replace-selection') replaceSelectionWithDraft(index);
      if (action === 'copy') copyChatDraft(index, 'draft');
      if (action === 'copy-text') copyChatDraft(index, 'text');
    });
  }
  if (el.diffCloseBtn) el.diffCloseBtn.onclick = () => closeDraftPreview();
  if (el.diffApplyBtn) el.diffApplyBtn.onclick = () => { if (state.chat.preview) applyChatDraft(state.chat.preview.index); closeDraftPreview(); };
  if (el.diffNewFileBtn) el.diffNewFileBtn.onclick = () => { if (state.chat.preview) applyDraftAsNewFile(state.chat.preview.index); closeDraftPreview(); };
  if (el.diffInsertBtn) el.diffInsertBtn.onclick = () => { if (state.chat.preview) insertDraftAtCursor(state.chat.preview.index); closeDraftPreview(); };
  if (el.diffReplaceSelectionBtn) el.diffReplaceSelectionBtn.onclick = () => { if (state.chat.preview) replaceSelectionWithDraft(state.chat.preview.index); closeDraftPreview(); };
  if (el.diffModal) {
    el.diffModal.addEventListener('click', (event) => {
      if (event.target === el.diffModal) closeDraftPreview();
    });
  }
}


function getBuilderZoom() {
  return clampNumber(state.ui.builderZoom, 0.35, 1.6, 0.82);
}

function inferBuilderCanvasPreset(width = state.builder.canvas.width) {
  if (width <= 520) return 'mobile';
  if (width <= 1100) return 'tablet';
  return 'desktop';
}

function applyBuilderViewport() {
  if (!el.builderCanvasShell || !el.builderCanvasViewport || !el.builderCanvasFrame || !el.builderCanvas) return;
  const zoom = getBuilderZoom();
  const scaledWidth = Math.round(state.builder.canvas.width * zoom);
  const scaledHeight = Math.round(state.builder.canvas.minHeight * zoom);
  const previousScrollLeft = el.builderCanvasShell.scrollLeft;
  const previousScrollTop = el.builderCanvasShell.scrollTop;
  const shellWidth = Math.max(0, el.builderCanvasShell.clientWidth || 0);
  const shellHeight = Math.max(0, el.builderCanvasShell.clientHeight || 0);
  const viewportWidth = Math.max(scaledWidth + 48, shellWidth - 4, 420);
  const viewportHeight = Math.max(scaledHeight + 48, shellHeight - 4, 420);
  el.builderCanvasFrame.style.width = `${scaledWidth}px`;
  el.builderCanvasFrame.style.minHeight = `${scaledHeight}px`;
  el.builderCanvas.style.width = `${state.builder.canvas.width}px`;
  el.builderCanvas.style.minHeight = `${state.builder.canvas.minHeight}px`;
  el.builderCanvas.style.transform = `scale(${zoom})`;
  if (el.builderReferenceOverlay) {
    el.builderReferenceOverlay.style.width = `${state.builder.canvas.width}px`;
    el.builderReferenceOverlay.style.minHeight = `${state.builder.canvas.minHeight}px`;
    el.builderReferenceOverlay.style.transform = `scale(${zoom})`;
  }
  el.builderCanvasViewport.style.width = `${viewportWidth}px`;
  el.builderCanvasViewport.style.minHeight = `${viewportHeight}px`;
  el.builderCanvasViewport.style.minWidth = '100%';
  el.builderCanvasShell.style.setProperty('--builder-viewport-width', `${viewportWidth}px`);
  el.builderCanvasShell.style.setProperty('--builder-viewport-height', `${viewportHeight}px`);
  el.builderCanvasShell.style.setProperty('--builder-frame-scaled-height', `${Math.max(scaledHeight + 32, 420)}px`);
  el.builderCanvasShell.style.setProperty('--builder-frame-scaled-width', `${Math.max(scaledWidth + 32, 420)}px`);
  el.builderCanvasShell.scrollLeft = Math.min(previousScrollLeft, Math.max(0, el.builderCanvasShell.scrollWidth - el.builderCanvasShell.clientWidth));
  el.builderCanvasShell.scrollTop = Math.min(previousScrollTop, Math.max(0, el.builderCanvasShell.scrollHeight - el.builderCanvasShell.clientHeight));
  if (el.builderZoomValue) el.builderZoomValue.textContent = `${Math.round(zoom * 100)}%`;
  if (el.builderCanvasMeta) el.builderCanvasMeta.textContent = `Canvas ${state.builder.canvas.width} × ${state.builder.canvas.minHeight}`;
}

function fitBuilderCanvasToViewport(options = {}) {
  if (!el.builderCanvasShell) return;
  const availableWidth = Math.max(320, el.builderCanvasShell.clientWidth - 88);
  const availableHeight = Math.max(300, el.builderCanvasShell.clientHeight - 88);
  const nextZoom = clampNumber(Math.min(availableWidth / Math.max(1, state.builder.canvas.width), availableHeight / Math.max(1, state.builder.canvas.minHeight), 1), 0.35, 1.6, 0.82);
  state.ui.builderZoom = nextZoom;
  applyBuilderViewport();
  if (options.persist !== false) persistState();
}

function setBuilderZoom(nextZoom, options = {}) {
  state.ui.builderZoom = clampNumber(nextZoom, 0.35, 1.6, getBuilderZoom());
  applyBuilderViewport();
  if (options.persist !== false) persistState();
}

function updateBuilderCanvasPresetLabel() {
  const preset = inferBuilderCanvasPreset(state.builder.canvas.width);
  if (!['desktop','tablet','mobile'].includes(state.ui.builderCanvasPreset)) state.ui.builderCanvasPreset = preset;
  const active = state.ui.builderCanvasPreset || preset;
  [
    [el.builderPresetDesktopBtn, 'desktop'],
    [el.builderPresetTabletBtn, 'tablet'],
    [el.builderPresetMobileBtn, 'mobile'],
  ].forEach(([node, value]) => { if (node) node.classList.toggle('active', active === value); });
}

function setBuilderCanvasPreset(preset = 'desktop') {
  const next = BUILDER_PRESET_SIZES[preset] || BUILDER_PRESET_SIZES.desktop;
  requestBuilderAction({ kind: 'update_canvas', patch: { width: next.width, minHeight: next.minHeight } });
  state.ui.builderCanvasPreset = preset;
  requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
}

function toggleBuilderFocusMode(force) {
  const nextFocus = typeof force === 'boolean' ? force : !state.ui.builderFocusMode;
  state.ui.builderFocusMode = nextFocus;
  if (state.ui.builderFocusMode) {
    state.ui.builderLeftPanelOpen = false;
    state.ui.builderRightPanelOpen = false;
  } else if (!state.ui.builderLeftPanelOpen && !state.ui.builderRightPanelOpen) {
    state.ui.builderLeftPanelOpen = true;
    state.ui.builderRightPanelOpen = true;
  }
  renderBuilderPanelLayout();
  requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
}

function createBuilderTemplateState(template = 'landing') {
  const canvas = cloneJson(BUILDER_PRESET_SIZES[template === 'mobile' ? 'mobile' : 'desktop']) || cloneJson(BUILDER_PRESET_SIZES.desktop);
  const refPalette = state.builder.referenceImage?.palette || [];
  const accent = refPalette[0] || '#2563eb';
  const accent2 = refPalette[1] || '#8b5cf6';
  const soft = refPalette[2] || '#111827';
  const make = (type, patch = {}) => sanitizeBuilderComponent({ ...builderComponentDefaults(type), ...patch, style: { ...builderComponentDefaults(type).style, ...(patch.style || {}) } });
  const templates = {
    landing: {
      canvas,
      components: [
        make('navbar', { x: 36, y: 24, w: canvas.width - 72, h: 76, text: 'SouthStack Studio', style: { background: '#050816', borderRadius: 26, borderColor: '#1f2a44' } }),
        make('badge', { x: 72, y: 150, w: 150, h: 42, text: 'Launch faster', style: { background: accent2, borderColor: accent2 } }),
        make('heading', { x: 72, y: 210, w: 660, h: 170, text: 'Design collaborative products with an AI-powered builder', style: { background: accent, borderRadius: 34, fontSize: 42, borderColor: accent } }),
        make('text', { x: 72, y: 404, w: 560, h: 124, text: 'Prompt a layout, drag blocks with peers in real time, and export production-ready HTML files from one shared canvas.', style: { background: '#0f172a', color: '#dbeafe', borderColor: '#243043' } }),
        make('button', { x: 72, y: 560, w: 190, h: 58, text: 'Start Building', style: { background: accent, borderColor: accent } }),
        make('button', { x: 278, y: 560, w: 184, h: 58, text: 'Live Demo', style: { background: '#111827', borderColor: '#334155' } }),
        make('card', { x: canvas.width - 470, y: 164, w: 390, h: 240, text: 'Realtime Builder', style: { background: '#0b1020', borderColor: '#27324d' } }),
        make('card', { x: canvas.width - 470, y: 430, w: 180, h: 156, text: '40+ Components', style: { background: soft, borderColor: '#334155' } }),
        make('card', { x: canvas.width - 270, y: 430, w: 180, h: 156, text: 'Conflict-safe sync', style: { background: '#111827', borderColor: '#334155' } }),
      ],
    },
    dashboard: {
      canvas,
      components: [
        make('navbar', { x: 28, y: 20, w: canvas.width - 56, h: 72, text: 'Operations Dashboard', style: { background: '#050816', borderRadius: 24 } }),
        make('heading', { x: 36, y: 120, w: 420, h: 92, text: 'Team Performance', style: { background: accent, borderRadius: 28, fontSize: 34, borderColor: accent } }),
        make('text', { x: 36, y: 228, w: 420, h: 90, text: 'Monitor KPIs, stream activity, and coordinate decisions in one shared view.', style: { background: '#0f172a', borderColor: '#23314c' } }),
        make('card', { x: 36, y: 346, w: 220, h: 150, text: '$128K MRR', style: { background: '#0b1221', borderColor: '#22314d' } }),
        make('card', { x: 274, y: 346, w: 220, h: 150, text: '98.2% Uptime', style: { background: '#0b1221', borderColor: '#22314d' } }),
        make('card', { x: 512, y: 346, w: 220, h: 150, text: '1.4s Avg Latency', style: { background: '#0b1221', borderColor: '#22314d' } }),
        make('card', { x: 36, y: 526, w: 696, h: 260, text: 'Revenue Chart Card', style: { background: '#09111f', borderColor: '#24324f' } }),
        make('card', { x: 770, y: 120, w: canvas.width - 806, h: 320, text: 'Activity Feed', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('card', { x: 770, y: 466, w: canvas.width - 806, h: 320, text: 'Tasks & Alerts', style: { background: '#0b1221', borderColor: '#24324f' } }),
      ],
    },
    mobile: {
      canvas: cloneJson(BUILDER_PRESET_SIZES.mobile),
      components: [
        make('badge', { x: 24, y: 30, w: 128, h: 40, text: 'Mobile UI', style: { background: accent2, borderColor: accent2 } }),
        make('heading', { x: 24, y: 86, w: 382, h: 138, text: 'Build premium mobile flows together', style: { background: accent, borderRadius: 28, fontSize: 30, borderColor: accent } }),
        make('text', { x: 24, y: 244, w: 382, h: 110, text: 'Collaborative builder, realtime sync, and prompt-to-layout generation on a mobile-sized canvas.', style: { background: '#0f172a', borderColor: '#22314d' } }),
        make('button', { x: 24, y: 376, w: 382, h: 58, text: 'Continue', style: { background: accent, borderColor: accent } }),
        make('card', { x: 24, y: 462, w: 382, h: 170, text: 'Stats Card', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('input', { x: 24, y: 658, w: 382, h: 56, text: 'Search components', style: { background: '#ffffff', color: '#111827', borderColor: '#cbd5e1' } }),
        make('card', { x: 24, y: 746, w: 382, h: 224, text: 'Feed Card', style: { background: '#0b1221', borderColor: '#24324f' } }),
      ],
    },
    register: {
      canvas,
      components: [
        make('navbar', { x: 36, y: 24, w: canvas.width - 72, h: 72, text: 'SouthStack Accounts', style: { background: '#050816', borderRadius: 24, borderColor: '#1f2a44' } }),
        make('badge', { x: 96, y: 156, w: 166, h: 42, text: 'Create account', style: { background: accent2, borderColor: accent2 } }),
        make('heading', { x: 96, y: 218, w: 540, h: 142, text: 'Start building with your team today', style: { background: accent, borderRadius: 32, fontSize: 38, borderColor: accent } }),
        make('text', { x: 96, y: 388, w: 500, h: 118, text: 'Create a workspace, invite collaborators, and turn prompts into editable UI layouts.', style: { background: '#0f172a', borderColor: '#243043' } }),
        make('card', { x: canvas.width - 530, y: 150, w: 430, h: 560, text: 'Register Panel', style: { background: '#f8fafc', color: '#0f172a', borderRadius: 30, borderColor: '#cbd5e1' } }),
        make('heading', { x: canvas.width - 482, y: 192, w: 334, h: 72, text: 'Create your account', style: { background: '#ffffff', color: '#0f172a', borderRadius: 20, fontSize: 28, borderColor: '#e2e8f0' } }),
        make('input', { x: canvas.width - 482, y: 292, w: 334, h: 56, text: 'Full name', style: { background: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1' } }),
        make('input', { x: canvas.width - 482, y: 366, w: 334, h: 56, text: 'Email address', style: { background: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1' } }),
        make('input', { x: canvas.width - 482, y: 440, w: 334, h: 56, text: 'Password', style: { background: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1' } }),
        make('button', { x: canvas.width - 482, y: 528, w: 334, h: 58, text: 'Create Account', style: { background: accent, borderColor: accent } }),
        make('text', { x: canvas.width - 482, y: 610, w: 334, h: 62, text: 'Already have an account? Sign in', style: { background: '#f8fafc', color: '#334155', borderColor: '#e2e8f0', fontSize: 14 } }),
      ],
    },
    login: {
      canvas,
      components: [
        make('navbar', { x: 36, y: 24, w: canvas.width - 72, h: 72, text: 'SouthStack Secure Login', style: { background: '#050816', borderRadius: 24, borderColor: '#1f2a44' } }),
        make('heading', { x: 92, y: 180, w: 520, h: 150, text: 'Welcome back to your collaborative studio', style: { background: accent, borderRadius: 32, fontSize: 38, borderColor: accent } }),
        make('text', { x: 92, y: 360, w: 480, h: 112, text: 'Sign in to continue editing shared code, builder screens, and exported project files.', style: { background: '#0f172a', borderColor: '#243043' } }),
        make('card', { x: canvas.width - 520, y: 178, w: 420, h: 430, text: 'Sign In Card', style: { background: '#f8fafc', color: '#0f172a', borderRadius: 30, borderColor: '#cbd5e1' } }),
        make('heading', { x: canvas.width - 472, y: 222, w: 324, h: 72, text: 'Sign in', style: { background: '#ffffff', color: '#0f172a', borderRadius: 20, fontSize: 30, borderColor: '#e2e8f0' } }),
        make('input', { x: canvas.width - 472, y: 320, w: 324, h: 56, text: 'Email address', style: { background: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1' } }),
        make('input', { x: canvas.width - 472, y: 394, w: 324, h: 56, text: 'Password', style: { background: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1' } }),
        make('button', { x: canvas.width - 472, y: 482, w: 324, h: 58, text: 'Continue', style: { background: accent, borderColor: accent } }),
      ],
    },
    pricing: {
      canvas,
      components: [
        make('navbar', { x: 36, y: 24, w: canvas.width - 72, h: 72, text: 'Pricing', style: { background: '#050816', borderRadius: 24, borderColor: '#1f2a44' } }),
        make('badge', { x: 610, y: 130, w: 220, h: 42, text: 'Transparent plans', style: { background: accent2, borderColor: accent2 } }),
        make('heading', { x: 352, y: 194, w: 736, h: 120, text: 'Choose the plan that fits your build team', style: { background: accent, borderRadius: 34, fontSize: 40, borderColor: accent } }),
        make('text', { x: 420, y: 338, w: 600, h: 90, text: 'Start with a focused builder workflow, then scale into shared rooms and local AI assistance.', style: { background: '#0f172a', borderColor: '#243043' } }),
        make('card', { x: 126, y: 486, w: 350, h: 310, text: 'Starter - $19/mo', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('card', { x: 545, y: 456, w: 350, h: 340, text: 'Studio - $49/mo', style: { background: '#111827', borderColor: accent } }),
        make('card', { x: 964, y: 486, w: 350, h: 310, text: 'Team - $99/mo', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('button', { x: 625, y: 706, w: 190, h: 58, text: 'Start Studio', style: { background: accent, borderColor: accent } }),
      ],
    },
    contact: {
      canvas,
      components: [
        make('navbar', { x: 36, y: 24, w: canvas.width - 72, h: 72, text: 'Contact', style: { background: '#050816', borderRadius: 24, borderColor: '#1f2a44' } }),
        make('heading', { x: 96, y: 174, w: 560, h: 138, text: 'Let us help shape your next product', style: { background: accent, borderRadius: 32, fontSize: 38, borderColor: accent } }),
        make('text', { x: 96, y: 340, w: 500, h: 116, text: 'Send a note and a product specialist will follow up with practical next steps.', style: { background: '#0f172a', borderColor: '#243043' } }),
        make('card', { x: canvas.width - 570, y: 150, w: 470, h: 520, text: 'Contact Form', style: { background: '#f8fafc', color: '#0f172a', borderRadius: 30, borderColor: '#cbd5e1' } }),
        make('input', { x: canvas.width - 518, y: 214, w: 366, h: 56, text: 'Name', style: { background: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1' } }),
        make('input', { x: canvas.width - 518, y: 294, w: 366, h: 56, text: 'Email', style: { background: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1' } }),
        make('input', { x: canvas.width - 518, y: 374, w: 366, h: 112, text: 'Project details', style: { background: '#ffffff', color: '#0f172a', borderColor: '#cbd5e1' } }),
        make('button', { x: canvas.width - 518, y: 524, w: 190, h: 58, text: 'Send Message', style: { background: accent, borderColor: accent } }),
      ],
    },
    settings: {
      canvas,
      components: [
        make('navbar', { x: 28, y: 20, w: canvas.width - 56, h: 72, text: 'Settings', style: { background: '#050816', borderRadius: 24 } }),
        make('card', { x: 36, y: 116, w: 300, h: 680, text: 'Settings Navigation', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('heading', { x: 380, y: 126, w: 520, h: 92, text: 'Workspace Settings', style: { background: accent, borderRadius: 28, fontSize: 34, borderColor: accent } }),
        make('text', { x: 380, y: 236, w: 560, h: 86, text: 'Manage profile details, collaboration defaults, model readiness, and export preferences.', style: { background: '#0f172a', borderColor: '#243043' } }),
        make('card', { x: 380, y: 354, w: 820, h: 168, text: 'Profile & Identity', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('card', { x: 380, y: 548, w: 820, h: 168, text: 'Collaboration Permissions', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('button', { x: 1010, y: 742, w: 190, h: 58, text: 'Save Changes', style: { background: accent, borderColor: accent } }),
      ],
    },
    ecommerce: {
      canvas,
      components: [
        make('navbar', { x: 36, y: 24, w: canvas.width - 72, h: 72, text: 'Northline Market', style: { background: '#050816', borderRadius: 24, borderColor: '#1f2a44' } }),
        make('badge', { x: 78, y: 148, w: 160, h: 42, text: 'New drop', style: { background: accent2, borderColor: accent2 } }),
        make('heading', { x: 78, y: 210, w: 620, h: 150, text: 'Curated products for modern teams', style: { background: accent, borderRadius: 34, fontSize: 40, borderColor: accent } }),
        make('text', { x: 78, y: 388, w: 540, h: 110, text: 'A storefront hero with featured products, trustworthy proof, and conversion-focused actions.', style: { background: '#0f172a', borderColor: '#243043' } }),
        make('button', { x: 78, y: 532, w: 180, h: 58, text: 'Shop Now', style: { background: accent, borderColor: accent } }),
        make('image', { x: canvas.width - 560, y: 150, w: 460, h: 300, text: 'Hero Product Image', style: { background: '#111827', borderColor: '#334155' } }),
        make('card', { x: 92, y: 650, w: 280, h: 180, text: 'Product Card', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('card', { x: 410, y: 650, w: 280, h: 180, text: 'Product Card', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('card', { x: 728, y: 650, w: 280, h: 180, text: 'Product Card', style: { background: '#0b1221', borderColor: '#24324f' } }),
      ],
    },
    product: {
      canvas,
      components: [
        make('navbar', { x: 36, y: 24, w: canvas.width - 72, h: 72, text: 'Product Detail', style: { background: '#050816', borderRadius: 24, borderColor: '#1f2a44' } }),
        make('image', { x: 92, y: 150, w: 540, h: 520, text: 'Product Gallery', style: { background: '#111827', borderColor: '#334155' } }),
        make('badge', { x: 700, y: 164, w: 140, h: 42, text: 'Best Seller', style: { background: accent2, borderColor: accent2 } }),
        make('heading', { x: 700, y: 228, w: 560, h: 126, text: 'Premium builder workspace kit', style: { background: accent, borderRadius: 32, fontSize: 38, borderColor: accent } }),
        make('text', { x: 700, y: 382, w: 520, h: 120, text: 'Everything teams need to prototype, collaborate, and export polished UI screens.', style: { background: '#0f172a', borderColor: '#243043' } }),
        make('card', { x: 700, y: 532, w: 250, h: 130, text: '$149', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('button', { x: 980, y: 566, w: 240, h: 58, text: 'Add to Cart', style: { background: accent, borderColor: accent } }),
      ],
    },
    portfolio: {
      canvas,
      components: [
        make('navbar', { x: 36, y: 24, w: canvas.width - 72, h: 72, text: 'Avery Studio', style: { background: '#050816', borderRadius: 24, borderColor: '#1f2a44' } }),
        make('badge', { x: 78, y: 150, w: 164, h: 42, text: 'Selected work', style: { background: accent2, borderColor: accent2 } }),
        make('heading', { x: 78, y: 212, w: 650, h: 152, text: 'Designing thoughtful digital products', style: { background: accent, borderRadius: 34, fontSize: 40, borderColor: accent } }),
        make('text', { x: 78, y: 394, w: 560, h: 116, text: 'A polished portfolio starter with case studies, services, proof, and a strong contact path.', style: { background: '#0f172a', borderColor: '#243043' } }),
        make('button', { x: 78, y: 546, w: 180, h: 58, text: 'View Work', style: { background: accent, borderColor: accent } }),
        make('card', { x: 782, y: 150, w: 270, h: 210, text: 'Case Study 01', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('card', { x: 1080, y: 150, w: 270, h: 210, text: 'Case Study 02', style: { background: '#0b1221', borderColor: '#24324f' } }),
        make('card', { x: 782, y: 390, w: 568, h: 220, text: 'Process + Results', style: { background: '#0b1221', borderColor: '#24324f' } }),
      ],
    },
  };
  const base = templates[template] || templates.landing;
  return sanitizeBuilderState({
    prompt: state.builder.prompt || '',
    canvas: base.canvas,
    components: base.components,
    referenceImage: state.builder.referenceImage,
    locks: {},
    lastSavedFile: state.builder.lastSavedFile,
    sharedVersion: state.builder.sharedVersion + 1,
  });
}

function applyBuilderTemplate(template = 'landing') {
  const builder = createBuilderTemplateState(template);
  state.ui.builderCanvasPreset = template === 'mobile' ? 'mobile' : 'desktop';
  requestBuilderAction({ kind: 'replace_all', builder });
  requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
  showToast(`${toTitle(template)} template applied.`, 'success', 1500);
}

function isBuilderHostWritable() {
  return isHostController() || !state.roomCode;
}

function cleanupBuilderLocks() {
  const now = Date.now();
  let changed = false;
  Object.entries(state.builder.locks || {}).forEach(([componentId, lock]) => {
    if (!lock || Number(lock.expiresAt || 0) <= now) {
      delete state.builder.locks[componentId];
      if (state.builder.selectedId === componentId) state.builder.selectedId = '';
      changed = true;
    }
  });
  return changed;
}

function getBuilderComponent(componentId = state.builder.selectedId) {
  return state.builder.components.find((item) => item.id === componentId) || null;
}

function getBuilderLock(componentId = '') {
  cleanupBuilderLocks();
  const lock = state.builder.locks?.[componentId];
  if (!lock) return null;
  if (Number(lock.expiresAt || 0) <= Date.now()) {
    delete state.builder.locks[componentId];
    return null;
  }
  return lock;
}

function builderLockOwnerLabel(componentId = '') {
  const lock = getBuilderLock(componentId);
  if (!lock) return '';
  return lock.clientId === state.clientId ? 'You' : (lock.nickname || 'Peer');
}

function canEditBuilderComponent(componentId = '', actorClientId = state.clientId) {
  const lock = getBuilderLock(componentId);
  return !lock || !lock.clientId || lock.clientId === actorClientId;
}

const builderPreviewQueue = new Map();

function getBuilderComponentNode(componentId = '') {
  if (!componentId || !el.builderCanvas) return null;
  if (window.CSS?.escape) {
    return el.builderCanvas.querySelector(`[data-builder-component-id="${CSS.escape(componentId)}"]`);
  }
  return [...el.builderCanvas.querySelectorAll('[data-builder-component-id]')]
    .find((node) => node.getAttribute('data-builder-component-id') === componentId) || null;
}

function applyBuilderNodePreview(componentId, patch = {}) {
  const node = getBuilderComponentNode(componentId);
  if (!node) return;
  if (typeof patch.x === 'number') node.style.left = `${Math.round(patch.x)}px`;
  if (typeof patch.y === 'number') node.style.top = `${Math.round(patch.y)}px`;
  if (typeof patch.w === 'number') node.style.width = `${Math.max(48, Math.round(patch.w))}px`;
  if (typeof patch.h === 'number') node.style.height = `${Math.max(40, Math.round(patch.h))}px`;
}

function queueBuilderNodePreview(componentId, patch = {}) {
  if (!componentId) return;
  const queued = builderPreviewQueue.get(componentId) || { patch: {}, frame: 0 };
  queued.patch = { ...queued.patch, ...patch };
  if (!queued.frame) {
    queued.frame = requestAnimationFrame(() => {
      const latest = builderPreviewQueue.get(componentId);
      builderPreviewQueue.delete(componentId);
      if (latest?.patch) applyBuilderNodePreview(componentId, latest.patch);
    });
  }
  builderPreviewQueue.set(componentId, queued);
}

function flushBuilderNodePreview(componentId = '') {
  const queued = builderPreviewQueue.get(componentId);
  if (!queued) return;
  if (queued.frame) cancelAnimationFrame(queued.frame);
  builderPreviewQueue.delete(componentId);
  applyBuilderNodePreview(componentId, queued.patch || {});
}

function updateBuilderSelectionUi() {
  if (!el.builderCanvas) return;
  const selectedId = state.builder.selectedId || '';
  el.builderCanvas.querySelectorAll('[data-builder-component-id]').forEach((node) => {
    node.classList.toggle('selected', node.getAttribute('data-builder-component-id') === selectedId);
  });
}

function updateBuilderLockUi() {
  if (!el.builderCanvas) return;
  el.builderCanvas.querySelectorAll('[data-builder-component-id]').forEach((node) => {
    const componentId = node.getAttribute('data-builder-component-id') || '';
    const component = getBuilderComponent(componentId);
    const label = builderLockOwnerLabel(componentId);
    node.classList.toggle('locked', !!getBuilderLock(componentId));
    const labelNode = node.querySelector('.builder-node-label');
    if (labelNode && component) labelNode.textContent = `${toTitle(component.type)}${label ? ` - ${label}` : ''}`;
  });
}

function refreshBuilderSelectionPanels() {
  updateBuilderSelectionUi();
  updateBuilderLockUi();
  renderBuilderInspector();
  renderBuilderLayers();
}

function selectBuilderComponent(componentId = '', options = {}) {
  cleanupBuilderLocks();
  state.builder.selectedId = componentId || '';
  if (options && options.live && el.builderCanvas) {
    persistState();
    updateBuilderSelectionUi();
    renderBuilderInspector();
    renderBuilderLayers();
    return;
  }
  renderBuilderWorkspace();
}

function setWorkspaceMode(mode = 'code', options = {}) {
  const wasBuilder = state.ui.workspaceMode === 'builder';
  state.ui.workspaceMode = mode === 'builder' ? 'builder' : 'code';
  const inBuilder = state.ui.workspaceMode === 'builder';
  if (inBuilder && window.innerWidth < 1450 && state.ui.builderRightPanelOpen && !options.preserveBuilderPanels && !state.ui.builderFocusMode) state.ui.builderRightPanelOpen = false;
  if (inBuilder && !wasBuilder && !options.preserveBuilderPanels) {
    state.ui.builderLeftPanelOpen = false;
    state.ui.builderRightPanelOpen = false;
    state.ui.builderFocusMode = true;
  }
  document.body.classList.toggle('builder-studio-active', inBuilder);
  if (el.workspaceCodeBtn) el.workspaceCodeBtn.classList.toggle('active', !inBuilder);
  if (el.workspaceBuilderBtn) el.workspaceBuilderBtn.classList.toggle('active', inBuilder);
  if (el.builderWorkspace) el.builderWorkspace.classList.toggle('hidden', !inBuilder);
  const monacoNode = document.getElementById('monaco-container');
  if (monacoNode) monacoNode.classList.toggle('hidden', inBuilder);
  const terminalPanel = document.getElementById('terminal-panel');
  if (terminalPanel) terminalPanel.classList.toggle('hidden', inBuilder);
  updateRoleUI();
  setRunButtonState();
  persistState();
  if (inBuilder) requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: false }));
  if (!options.silent) showToast(inBuilder ? 'UI Builder mode enabled.' : 'Code workspace enabled.', 'info', 1400);
}

function renderBuilderPalette() {
  if (!el.builderPalette) return;
  el.builderPalette.innerHTML = BUILDER_COMPONENT_LIBRARY.map((item) => `
    <div class="builder-palette-item" draggable="true" data-builder-palette="${escapeHtml(item.type)}">
      <strong>${escapeHtml(item.label)}</strong>
      <span>${escapeHtml(item.hint)}</span>
    </div>
  `).join('');
}

function getBuilderComponentStyles(component) {
  return [
    `left:${component.x}px`,
    `top:${component.y}px`,
    `width:${component.w}px`,
    `height:${component.h}px`,
    `background:${component.style.background}`,
    `color:${component.style.color}`,
    `border-radius:${component.style.borderRadius}px`,
    `border-color:${component.style.borderColor}`,
    `font-size:${component.style.fontSize}px`,
  ].join(';');
}

function renderBuilderComponentInner(component) {
  const text = escapeHtml(component.text || '');
  const tc = component.style.color;
  const bg = component.style.background;
  const r = component.style.borderRadius;
  const f = component.style.fontSize;
  switch (component.type) {
    case 'heading':
      return `<div class="builder-render-heading" style="background:${bg};color:${tc};border-radius:${r}px;font-size:${f}px;">${text}</div>`;
    case 'text':
      return `<div class="builder-render-text" style="background:${bg};color:${tc};border-radius:${r}px;font-size:${f}px;">${text}</div>`;
    case 'button':
      return `<div class="builder-render-button" style="background:${bg};color:${tc};border-radius:${r}px;font-size:${f}px;">${text}</div>`;
    case 'input':
      return `<div class="builder-render-input" style="background:${bg};color:${tc};border-radius:${r}px;font-size:${f}px;">${text || 'Input field'}</div>`;
    case 'navbar':
      return `<div class="builder-render-navbar" style="background:${bg};color:${tc};border-radius:${r}px;font-size:${f}px;"><strong>${text || 'SouthStack Studio'}</strong><nav><span>Home</span><span>Features</span><span>Docs</span></nav></div>`;
    case 'badge':
      return `<div class="builder-render-badge" style="background:${bg};color:${tc};border-radius:${r}px;font-size:${f}px;">${text || 'Badge'}</div>`;
    case 'image':
      if (component.src) return `<img class="builder-render-image" src="${component.src}" alt="${text || 'Builder image'}" style="border-radius:${r}px;">`;
      return `<div class="builder-render-card" style="background:${bg};color:${tc};border-radius:${r}px;font-size:${f}px;"><strong>${text || 'Image block'}</strong><small>Upload a reference or replace this with generated UI media.</small></div>`;
    default:
      return `<div class="builder-render-card" style="background:${bg};color:${tc};border-radius:${r}px;font-size:${f}px;"><strong>${text || 'Card'}</strong><small>Editable component • drag to reposition • save as HTML when ready.</small></div>`;
  }
}

function renderBuilderReferencePreview() {
  if (!el.builderReferencePreview || !el.builderReferenceMeta) return;
  const ref = state.builder.referenceImage;
  if (!ref?.dataUrl) {
    el.builderReferencePreview.innerHTML = 'No reference image uploaded.';
    el.builderReferenceMeta.textContent = 'Optional shared reference image. Use upload or mobile capture, then generate an editable scaffold from its palette/aspect.';
    if (el.builderToggleReferenceBtn) el.builderToggleReferenceBtn.disabled = true;
    if (el.builderGenerateFromReferenceBtn) el.builderGenerateFromReferenceBtn.disabled = true;
    if (el.builderAddReferenceImageBtn) el.builderAddReferenceImageBtn.disabled = true;
    if (el.builderClearReferenceBtn) el.builderClearReferenceBtn.disabled = true;
    if (el.builderReferenceToolbarGenerateBtn) el.builderReferenceToolbarGenerateBtn.disabled = true;
    if (el.builderReferenceToolbarToggleBtn) {
      el.builderReferenceToolbarToggleBtn.disabled = true;
      el.builderReferenceToolbarToggleBtn.textContent = 'Show Ref';
    }
    if (el.builderReferenceDock) el.builderReferenceDock.classList.add('hidden');
    if (el.builderReferenceOverlay) {
      el.builderReferenceOverlay.classList.add('hidden');
      el.builderReferenceOverlay.style.backgroundImage = '';
    }
    return;
  }
  const palette = Array.isArray(ref.palette) ? ref.palette.join(', ') : '';
  const analysis = ref.analysis || {};
  el.builderReferencePreview.innerHTML = `<img src="${ref.dataUrl}" alt="${escapeHtml(ref.name || 'Reference image')}">`;
  el.builderReferenceMeta.textContent = `${ref.name || 'Reference image'} - ${ref.width || 0}x${ref.height || 0}${analysis.orientation ? ` - ${analysis.orientation}` : ''}${analysis.tone ? ` - ${analysis.tone}` : ''}${palette ? ` - ${palette}` : ''}`;
  if (el.builderToggleReferenceBtn) {
    el.builderToggleReferenceBtn.disabled = false;
    el.builderToggleReferenceBtn.textContent = state.ui.builderReferenceVisible ? 'Hide Ref' : 'Show Ref';
  }
  if (el.builderReferenceToolbarGenerateBtn) el.builderReferenceToolbarGenerateBtn.disabled = false;
  if (el.builderReferenceToolbarToggleBtn) {
    el.builderReferenceToolbarToggleBtn.disabled = false;
    el.builderReferenceToolbarToggleBtn.textContent = state.ui.builderReferenceVisible ? 'Hide Ref' : 'Show Ref';
  }
  if (el.builderGenerateFromReferenceBtn) el.builderGenerateFromReferenceBtn.disabled = false;
  if (el.builderAddReferenceImageBtn) el.builderAddReferenceImageBtn.disabled = false;
  if (el.builderClearReferenceBtn) el.builderClearReferenceBtn.disabled = false;
  if (el.builderReferenceDock) {
    el.builderReferenceDock.classList.toggle('hidden', !state.ui.builderReferenceVisible);
    el.builderReferenceDock.classList.toggle('expanded', !!state.ui.builderReferenceExpanded);
  }
  if (el.builderReferenceDockImage) el.builderReferenceDockImage.src = ref.dataUrl;
  if (el.builderReferenceDockMeta) {
    const mode = analysis.layoutHint || analysis.orientation || 'reference';
    el.builderReferenceDockMeta.textContent = `${ref.name || 'Reference'} - ${mode}. Generate a similar editable scaffold, then refine with peers.`;
  }
  if (el.builderReferenceExpandBtn) el.builderReferenceExpandBtn.textContent = state.ui.builderReferenceExpanded ? 'Shrink' : 'Expand';
  if (el.builderReferenceOverlay) {
    el.builderReferenceOverlay.classList.toggle('hidden', !state.ui.builderReferenceVisible);
    el.builderReferenceOverlay.style.backgroundImage = `url("${ref.dataUrl}")`;
  }
}

function toggleBuilderReferenceVisible(force) {
  const ref = state.builder.referenceImage;
  if (!ref?.dataUrl) {
    showToast('Upload or capture a shared reference image first.', 'warn', 1600);
    return;
  }
  state.ui.builderReferenceVisible = typeof force === 'boolean' ? force : !state.ui.builderReferenceVisible;
  if (!state.ui.builderReferenceVisible) state.ui.builderReferenceExpanded = false;
  persistState();
  renderBuilderReferencePreview();
}

function toggleBuilderReferenceExpanded(force) {
  const ref = state.builder.referenceImage;
  if (!ref?.dataUrl) return;
  state.ui.builderReferenceVisible = true;
  state.ui.builderReferenceExpanded = typeof force === 'boolean' ? force : !state.ui.builderReferenceExpanded;
  renderBuilderReferencePreview();
}

function renderBuilderPanelLayout() {
  if (el.builderShell) {
    el.builderShell.classList.toggle('builder-left-collapsed', !state.ui.builderLeftPanelOpen);
    el.builderShell.classList.toggle('builder-right-collapsed', !state.ui.builderRightPanelOpen);
    el.builderShell.classList.toggle('builder-focus-mode', !!state.ui.builderFocusMode);
  }
  if (el.builderToggleLeftBtn) {
    el.builderToggleLeftBtn.textContent = 'Assets';
    el.builderToggleLeftBtn.classList.toggle('active', !!state.ui.builderLeftPanelOpen && !state.ui.builderFocusMode);
  }
  if (el.builderToggleRightBtn) {
    el.builderToggleRightBtn.textContent = 'Inspector';
    el.builderToggleRightBtn.classList.toggle('active', !!state.ui.builderRightPanelOpen && !state.ui.builderFocusMode);
  }
  if (el.builderFocusBtn) {
    el.builderFocusBtn.textContent = state.ui.builderFocusMode ? 'Panels' : 'Focus';
    el.builderFocusBtn.classList.toggle('active', !!state.ui.builderFocusMode);
  }
  updateBuilderCanvasPresetLabel();
}

function renderBuilderLayers() {
  if (!el.builderLayerList) return;
  const items = [...state.builder.components].reverse();
  if (!items.length) {
    el.builderLayerList.innerHTML = '<div class=\"helper-note tiny-note\">No layers yet. Drop a block or ask the agent to scaffold a screen.</div>';
    return;
  }
  el.builderLayerList.innerHTML = items.map((component, index) => {
    const selected = component.id === state.builder.selectedId;
    const lock = getBuilderLock(component.id);
    return `
      <button type=\"button\" class=\"builder-layer-item ${selected ? 'active' : ''}\" data-builder-layer-id=\"${escapeHtml(component.id)}\">
        <span><strong>${escapeHtml(toTitle(component.type))}</strong><small>Layer ${items.length - index}</small></span>
        <span class=\"lock-tag\">${lock ? escapeHtml(lock.nickname || 'Locked') : ''}</span>
      </button>
    `;
  }).join('');
}

function renderBuilderInspector() {
  const component = getBuilderComponent();
  const lockedBy = component ? builderLockOwnerLabel(component.id) : '';
  const lockedByOther = component ? (!!getBuilderLock(component.id) && !canEditBuilderComponent(component.id)) : false;
  if (el.builderLockPill) {
    el.builderLockPill.textContent = component ? (lockedBy ? `Locked: ${lockedBy}` : 'Unlocked') : 'No selection';
    el.builderLockPill.className = `status-pill small-pill ${lockedByOther ? 'warning' : component ? 'success' : 'neutral'}`;
  }
  const fields = [el.builderPropText, el.builderPropX, el.builderPropY, el.builderPropW, el.builderPropH, el.builderPropBg, el.builderPropColor, el.builderPropRadius, el.builderPropFont, el.builderDuplicateBtn, el.builderDeleteBtn];
  fields.forEach((field) => { if (field) field.disabled = !component || lockedByOther; });
  if (!component) {
    if (el.builderPropText) el.builderPropText.value = '';
    if (el.builderPropX) el.builderPropX.value = '';
    if (el.builderPropY) el.builderPropY.value = '';
    if (el.builderPropW) el.builderPropW.value = '';
    if (el.builderPropH) el.builderPropH.value = '';
    if (el.builderPropBg) el.builderPropBg.value = '#111827';
    if (el.builderPropColor) el.builderPropColor.value = '#f8fafc';
    if (el.builderPropRadius) el.builderPropRadius.value = '18';
    if (el.builderPropFont) el.builderPropFont.value = '18';
    return;
  }
  if (el.builderPropText) el.builderPropText.value = component.text || '';
  if (el.builderPropX) el.builderPropX.value = String(component.x);
  if (el.builderPropY) el.builderPropY.value = String(component.y);
  if (el.builderPropW) el.builderPropW.value = String(component.w);
  if (el.builderPropH) el.builderPropH.value = String(component.h);
  if (el.builderPropBg) el.builderPropBg.value = component.style.background;
  if (el.builderPropColor) el.builderPropColor.value = component.style.color;
  if (el.builderPropRadius) el.builderPropRadius.value = String(component.style.borderRadius);
  if (el.builderPropFont) el.builderPropFont.value = String(component.style.fontSize);
}

function renderBuilderWorkspace() {
  renderBuilderPalette();
  renderBuilderReferencePreview();
  renderBuilderPanelLayout();
  renderBuilderLayers();
  cleanupBuilderLocks();
  if (el.builderSyncPill) {
    const tone = state.roomCode ? (isBuilderHostWritable() ? 'success' : 'neutral') : 'neutral';
    el.builderSyncPill.textContent = state.roomCode ? (isBuilderHostWritable() ? 'Host Sync' : 'Peer Sync') : 'Local';
    el.builderSyncPill.className = `status-pill small-pill ${tone}`;
  }
  if (el.builderSyncNote) {
    const ref = state.builder.referenceImage;
    const collaborators = state.roomCode ? `${Math.max(1, state.members.length || 1)} collaborator${Math.max(1, state.members.length || 1) > 1 ? 's' : ''}` : 'local builder';
    el.builderSyncNote.textContent = ref?.palette?.length
      ? `Shared builder ready for ${collaborators}. Reference palette: ${ref.palette.join(', ')}.`
      : `Shared builder ready for ${collaborators}. Host-authoritative sync keeps edits conflict-safe.`;
  }
  if (el.builderPrompt && el.builderPrompt.value !== (state.builder.prompt || '')) el.builderPrompt.value = state.builder.prompt || '';
  if (!el.builderCanvas) return;
  el.builderCanvas.style.width = `${state.builder.canvas.width}px`;
  el.builderCanvas.style.minHeight = `${state.builder.canvas.minHeight}px`;
  el.builderCanvas.style.background = state.builder.canvas.background;
  if (el.builderCanvasWidthInput) el.builderCanvasWidthInput.value = String(state.builder.canvas.width);
  if (el.builderCanvasHeightInput) el.builderCanvasHeightInput.value = String(state.builder.canvas.minHeight);
  if (el.builderCanvasBgInput) el.builderCanvasBgInput.value = state.builder.canvas.background;
  if (!state.builder.components.length) {
    el.builderCanvas.innerHTML = `<div class="builder-empty">Drop components here, ask the agent to scaffold a UI, or upload a reference image for collaborative tracing.</div>`;
  } else {
    el.builderCanvas.innerHTML = state.builder.components.map((component) => {
      const selected = component.id === state.builder.selectedId;
      const locked = !!getBuilderLock(component.id);
      const label = builderLockOwnerLabel(component.id);
      return `
        <div class="builder-node ${selected ? 'selected' : ''} ${locked ? 'locked' : ''}" data-builder-component-id="${escapeHtml(component.id)}" style="${getBuilderComponentStyles(component)}">
          <div class="builder-node-label">${escapeHtml(toTitle(component.type))}${label ? ` • ${escapeHtml(label)}` : ''}</div>
          <div class="builder-node-inner">${renderBuilderComponentInner(component)}</div>
          <div class="builder-node-resize" data-builder-resize="${escapeHtml(component.id)}" title="Resize"></div>
        </div>
      `;
    }).join('');
  }
  renderBuilderInspector();
  applyBuilderViewport();
}

function nextBuilderAuthoritativeSeq() {
  state.builder.actionSeq = clampNumber(Number(state.builder.actionSeq || 0) + 1, 1, 999999999, 1);
  return state.builder.actionSeq;
}

function getBuilderActionComponentId(action = {}) {
  return String(action.componentId || action.id || '').trim();
}

function isBuilderLivePreviewAction(action = {}) {
  return String(action.kind || '') === 'preview_component';
}

function isBuilderLockAction(actionKind = '') {
  return actionKind === 'lock_component' || actionKind === 'unlock_component';
}

function isBuilderGeometryAction(action = {}) {
  const kind = String(action.kind || '');
  if (kind === 'move_component') return true;
  if (kind !== 'update_component') return false;
  const patch = action.patch || {};
  const keys = Object.keys(patch).filter((key) => key !== 'style');
  return keys.length > 0 && keys.every((key) => ['x', 'y', 'w', 'h'].includes(key));
}

function applyBuilderActionDomPatch(action = {}) {
  const componentId = getBuilderActionComponentId(action);
  if (!componentId) return;
  if (action.kind === 'move_component') {
    applyBuilderNodePreview(componentId, { x: Number(action.x), y: Number(action.y) });
    return;
  }
  if (action.kind === 'update_component') {
    applyBuilderNodePreview(componentId, action.patch || {});
  }
}

function cleanupBuilderCommitGuards() {
  const now = Date.now();
  Object.entries(state.ui.builderCommittedDragSessions || {}).forEach(([sessionId, expiresAt]) => {
    if (Number(expiresAt || 0) <= now) delete state.ui.builderCommittedDragSessions[sessionId];
  });
}

function rememberCommittedBuilderSession(action = {}) {
  const sessionId = String(action.dragSessionId || '').trim();
  const componentId = getBuilderActionComponentId(action);
  if (componentId) delete state.ui.builderRemotePreviews[componentId];
  if (!sessionId) return;
  cleanupBuilderCommitGuards();
  state.ui.builderCommittedDragSessions[sessionId] = Date.now() + BUILDER_STALE_GUARD_MS;
}

function wasBuilderSessionCommitted(action = {}) {
  const sessionId = String(action.dragSessionId || '').trim();
  if (!sessionId) return false;
  cleanupBuilderCommitGuards();
  return !!state.ui.builderCommittedDragSessions[sessionId];
}

function isStaleAuthoritativeBuilderMessage(message = {}) {
  const seq = Number(message.builderSeq || 0);
  const version = Number(message.builderVersion || 0);
  if (!seq) {
    return !!(version && Number(state.ui.builderAuthoritativeVersion || 0) && version < Number(state.ui.builderAuthoritativeVersion || 0));
  }
  if (seq <= Number(state.ui.builderLastAuthoritativeSeq || 0)) return true;
  state.ui.builderLastAuthoritativeSeq = seq;
  return false;
}

function updateAuthoritativeBuilderVersion(message = {}) {
  const version = Number(message.builderVersion || 0);
  if (version > Number(state.ui.builderAuthoritativeVersion || 0)) {
    state.ui.builderAuthoritativeVersion = version;
  }
  if (!isHostController() && version > Number(state.builder.sharedVersion || 0)) {
    state.builder.sharedVersion = version;
  }
}

function sendAuthoritativeBuilderAction(action = {}, actor = {}, options = {}) {
  if (!state.roomCode || !action?.kind) return false;
  const seq = nextBuilderAuthoritativeSeq();
  return sendMessage({
    type: 'builder_action',
    builderAuthoritative: true,
    builderSeq: seq,
    builderVersion: state.builder.sharedVersion,
    builderActorClientId: actor.clientId || state.clientId || 'local',
    builderActorNickname: actor.nickname || state.nickname || 'Host',
    targetClientId: options.targetClientId || undefined,
    action,
  });
}

function applyBuilderLivePreview(action = {}, actor = {}) {
  if (!isBuilderLivePreviewAction(action)) return false;
  if (wasBuilderSessionCommitted(action)) return false;
  const componentId = getBuilderActionComponentId(action);
  if (!componentId || !canEditBuilderComponent(componentId, actor.clientId || state.clientId)) return false;
  if (state.ui.builderActiveDrag?.componentId === componentId && actor.clientId !== state.clientId) return false;
  const patch = action.patch && typeof action.patch === 'object' ? action.patch : {};
  const safePatch = {
    x: typeof patch.x === 'number' ? patch.x : undefined,
    y: typeof patch.y === 'number' ? patch.y : undefined,
    w: typeof patch.w === 'number' ? patch.w : undefined,
    h: typeof patch.h === 'number' ? patch.h : undefined,
  };
  queueBuilderNodePreview(componentId, safePatch);
  if (actor.clientId && actor.clientId !== state.clientId) {
    state.ui.builderRemotePreviews[componentId] = {
      patch: safePatch,
      actorClientId: actor.clientId,
      until: Date.now() + 1200,
    };
  }
  return true;
}

function applyBuilderAction(action = {}, meta = {}, options = {}) {
  const kind = String(action.kind || '').trim();
  if (!kind) return false;
  const actorClientId = String(meta.clientId || state.clientId || 'local');
  const actorNickname = String(meta.nickname || state.nickname || 'Agent');
  cleanupBuilderLocks();
  let changed = false;
  if (kind === 'preview_component') {
    return applyBuilderLivePreview(action, { clientId: actorClientId, nickname: actorNickname });
  }
  if (kind === 'sync_request') {
    sendMessage({ type: 'snapshot_update', snapshot: getSnapshot() });
    return false;
  }
  if (kind === 'replace_all') {
    const previousActionSeq = Number(state.builder.actionSeq || 0);
    state.builder = sanitizeBuilderState({ ...action.builder, sharedVersion: state.builder.sharedVersion + 1 });
    state.builder.actionSeq = previousActionSeq;
    state.ui.builderCanvasPreset = inferBuilderCanvasPreset(state.builder.canvas.width);
    changed = true;
  }
  if (kind === 'update_canvas') {
    state.builder.canvas = {
      width: clampNumber(action.patch?.width, 360, 2200, state.builder.canvas.width),
      minHeight: clampNumber(action.patch?.minHeight, 420, 2400, state.builder.canvas.minHeight),
      background: normalizeHexColor(action.patch?.background, state.builder.canvas.background),
    };
    state.builder.sharedVersion += 1;
    state.ui.builderCanvasPreset = inferBuilderCanvasPreset(state.builder.canvas.width);
    changed = true;
  }
  if (kind === 'add_component') {
    const component = sanitizeBuilderComponent(action.component || builderComponentDefaults(action.component?.type || action.type || 'card'), state.builder.components.length);
    state.builder.components.push(component);
    state.builder.sharedVersion += 1;
    state.builder.selectedId = component.id;
    changed = true;
  }
  if (kind === 'update_component' || kind === 'move_component') {
    const index = state.builder.components.findIndex((item) => item.id === action.componentId);
    if (index >= 0 && canEditBuilderComponent(action.componentId, actorClientId)) {
      const current = state.builder.components[index];
      const merged = {
        ...current,
        ...(kind === 'move_component' ? { x: action.x, y: action.y } : action.patch || {}),
        style: { ...current.style, ...((action.patch && action.patch.style) || {}) },
      };
      const nextComponent = sanitizeBuilderComponent(merged, index);
      if (JSON.stringify(nextComponent) !== JSON.stringify(current)) {
        state.builder.components[index] = nextComponent;
        state.builder.sharedVersion += 1;
        changed = true;
      }
    }
  }
  if (kind === 'delete_component') {
    if (canEditBuilderComponent(action.componentId, actorClientId)) {
      const next = state.builder.components.filter((item) => item.id !== action.componentId);
      if (next.length !== state.builder.components.length) {
        state.builder.components = next;
        delete state.builder.locks[action.componentId];
        if (state.builder.selectedId === action.componentId) state.builder.selectedId = '';
        state.builder.sharedVersion += 1;
        changed = true;
      }
    }
  }
  if (kind === 'duplicate_component') {
    const current = getBuilderComponent(action.componentId);
    if (current && canEditBuilderComponent(action.componentId, actorClientId)) {
      const clone = sanitizeBuilderComponent({ ...cloneJson(current), id: `cmp_${randomId(8)}`, x: current.x + 28, y: current.y + 28 }, state.builder.components.length);
      state.builder.components.push(clone);
      state.builder.selectedId = clone.id;
      state.builder.sharedVersion += 1;
      changed = true;
    }
  }
  if (kind === 'lock_component' && action.componentId) {
    const currentLock = getBuilderLock(action.componentId);
    if (!currentLock || currentLock.clientId === actorClientId) {
      state.builder.locks[action.componentId] = { clientId: actorClientId, nickname: actorNickname, expiresAt: Date.now() + BUILDER_LOCK_TTL_MS };
      changed = true;
    }
  }
  if (kind === 'unlock_component' && action.componentId) {
    const currentLock = getBuilderLock(action.componentId);
    if (currentLock && currentLock.clientId === actorClientId) {
      delete state.builder.locks[action.componentId];
      changed = true;
    }
  }
  if (kind === 'set_reference') {
    state.builder.referenceImage = action.referenceImage && typeof action.referenceImage === 'object'
      ? sanitizeBuilderState({ referenceImage: action.referenceImage }).referenceImage
      : null;
    state.ui.builderReferenceVisible = !!state.builder.referenceImage;
    state.ui.builderReferenceExpanded = false;
    state.builder.sharedVersion += 1;
    changed = true;
  }
  if (kind === 'clear_reference') {
    state.builder.referenceImage = null;
    state.ui.builderReferenceVisible = false;
    state.ui.builderReferenceExpanded = false;
    state.builder.sharedVersion += 1;
    changed = true;
  }
  if (kind === 'set_prompt') {
    state.builder.prompt = String(action.prompt || '').slice(0, 6000);
    state.builder.sharedVersion += 1;
    changed = true;
  }
  if (kind === 'save_html' || kind === 'save_json') {
    persistBuilderFileToProject(kind === 'save_json' ? 'json' : 'html', { switchToCode: false }, false);
    changed = true;
  }
  if (changed) {
    persistState();
    if (!options.skipRender) renderBuilderWorkspace();
    if (!options.skipFilesRender) renderFiles();
  }
  return changed;
}

function requestBuilderAction(action = {}, options = {}) {
  if (!action || typeof action !== 'object') return;
  const actionKind = String(action.kind || '').trim();
  const mergedOptions = { ...(options || {}) };
  if (actionKind === 'preview_component') {
    if (isBuilderHostWritable()) {
      const ok = applyBuilderLivePreview(action, { clientId: state.clientId || 'local', nickname: state.nickname });
      if (ok && state.roomCode) sendAuthoritativeBuilderAction(action, { clientId: state.clientId || 'local', nickname: state.nickname });
      return;
    }
    if (state.hostClientId) sendMessage({ type: 'builder_action', targetClientId: state.hostClientId, action });
    return;
  }
  if (isBuilderLockAction(actionKind)) {
    if (typeof mergedOptions.skipRender === 'undefined') mergedOptions.skipRender = true;
    if (typeof mergedOptions.skipFilesRender === 'undefined') mergedOptions.skipFilesRender = true;
  }
  if (action.dragSessionId && (actionKind === 'move_component' || actionKind === 'update_component')) {
    rememberCommittedBuilderSession(action);
  }
  if (isBuilderHostWritable()) {
    const changed = applyBuilderAction(action, { clientId: state.clientId || 'local', nickname: state.nickname }, mergedOptions);
    if (changed && state.roomCode) {
      if (isBuilderLockAction(actionKind) || shouldEchoAuthoritativeBuilderAction(actionKind)) {
        sendAuthoritativeBuilderAction(action, { clientId: state.clientId || 'local', nickname: state.nickname });
      }
      if (!isBuilderLockAction(actionKind)) scheduleSnapshotPush();
    }
    return;
  }
  if (!state.hostClientId) {
    showToast('No host is available for collaborative builder sync.', 'warn', 1800);
    return;
  }
  sendMessage({ type: 'builder_action', targetClientId: state.hostClientId, action });
}

function handleIncomingBuilderAction(message = {}) {
  if (!message?.action) return;
  const actionKind = String(message.action.kind || '');
  const ephemeral = isBuilderLockAction(actionKind);
  const actorClientId = message.sourceClientId || '';
  const actorNickname = state.members.find((item) => item.clientId === actorClientId)?.nickname || 'Peer';
  if (isBuilderLivePreviewAction(message.action)) {
    const ok = applyBuilderLivePreview(message.action, {
      clientId: actorClientId,
      nickname: actorNickname,
    });
    if (ok) sendAuthoritativeBuilderAction(message.action, { clientId: actorClientId, nickname: actorNickname });
    return;
  }
  if (message.action.dragSessionId && (actionKind === 'move_component' || actionKind === 'update_component')) {
    rememberCommittedBuilderSession(message.action);
  }
  const lightRender = ephemeral || isBuilderGeometryAction(message.action);
  const changed = applyBuilderAction(message.action, {
    clientId: actorClientId,
    nickname: actorNickname,
  }, { skipRender: lightRender, skipFilesRender: lightRender });
  if (!changed) {
    if (actionKind === 'lock_component') {
      const lock = getBuilderLock(message.action.componentId);
      if (lock?.clientId) {
        sendAuthoritativeBuilderAction(
          { kind: 'lock_component', componentId: message.action.componentId },
          { clientId: lock.clientId, nickname: lock.nickname || 'Peer' },
          { targetClientId: actorClientId },
        );
      }
    } else if (['move_component', 'update_component', 'delete_component', 'duplicate_component'].includes(actionKind)) {
      sendMessage({ type: 'snapshot_update', targetClientId: actorClientId, snapshot: getSnapshot() });
    }
    return;
  }
  if (isBuilderGeometryAction(message.action)) {
    delete state.ui.builderRemotePreviews[getBuilderActionComponentId(message.action)];
    flushBuilderNodePreview(getBuilderActionComponentId(message.action));
    applyBuilderActionDomPatch(message.action);
    refreshBuilderSelectionPanels();
  }
  if (ephemeral) {
    updateBuilderLockUi();
    renderBuilderLayers();
    renderBuilderInspector();
    sendAuthoritativeBuilderAction(message.action, { clientId: actorClientId, nickname: actorNickname });
    return;
  }
  if (shouldEchoAuthoritativeBuilderAction(actionKind)) {
    sendAuthoritativeBuilderAction(message.action, { clientId: actorClientId, nickname: actorNickname });
  }
  scheduleSnapshotPush();
}

function handleAuthoritativeBuilderAction(message = {}) {
  if (!message?.builderAuthoritative || !message?.action) return;
  if (isStaleAuthoritativeBuilderMessage(message)) return;
  const actorClientId = message.builderActorClientId || message.sourceClientId || '';
  const actorNickname = message.builderActorNickname || 'Peer';
  const actionKind = String(message.action.kind || '');
  const ephemeral = isBuilderLockAction(actionKind);
  if (isBuilderLivePreviewAction(message.action)) {
    updateAuthoritativeBuilderVersion(message);
    if (actorClientId !== state.clientId) {
      applyBuilderLivePreview(message.action, { clientId: actorClientId, nickname: actorNickname });
    }
    return;
  }
  if (message.action.dragSessionId && (actionKind === 'move_component' || actionKind === 'update_component')) {
    rememberCommittedBuilderSession(message.action);
  }
  const lightRender = ephemeral || isBuilderGeometryAction(message.action);
  const changed = applyBuilderAction(message.action, {
    clientId: actorClientId,
    nickname: actorNickname,
  }, { skipRender: lightRender, skipFilesRender: lightRender });
  updateAuthoritativeBuilderVersion(message);
  if (state.ui.builderOptimisticPatch?.componentId && state.ui.builderOptimisticPatch.componentId === getBuilderActionComponentId(message.action)) {
    state.ui.builderOptimisticPatch = null;
  }
  if (changed && isBuilderGeometryAction(message.action)) {
    delete state.ui.builderRemotePreviews[getBuilderActionComponentId(message.action)];
    flushBuilderNodePreview(getBuilderActionComponentId(message.action));
    applyBuilderActionDomPatch(message.action);
    refreshBuilderSelectionPanels();
  }
  if (changed && ephemeral) {
    updateBuilderLockUi();
    renderBuilderLayers();
    renderBuilderInspector();
  }
}

function shouldEchoAuthoritativeBuilderAction(actionKind = '') {
  return [
    'replace_all',
    'update_canvas',
    'add_component',
    'update_component',
    'move_component',
    'delete_component',
    'duplicate_component',
    'set_reference',
    'clear_reference',
    'set_prompt',
  ].includes(String(actionKind || ''));
}

function bindBuilderInspectorEvents() {
  const applyPatch = debounce(() => {
    const component = getBuilderComponent();
    if (!component) return;
    requestBuilderAction({
      kind: 'update_component',
      componentId: component.id,
      patch: {
        text: String(el.builderPropText?.value || ''),
        x: Number(el.builderPropX?.value || component.x),
        y: Number(el.builderPropY?.value || component.y),
        w: Number(el.builderPropW?.value || component.w),
        h: Number(el.builderPropH?.value || component.h),
        style: {
          background: el.builderPropBg?.value || component.style.background,
          color: el.builderPropColor?.value || component.style.color,
          borderRadius: Number(el.builderPropRadius?.value || component.style.borderRadius),
          fontSize: Number(el.builderPropFont?.value || component.style.fontSize),
        },
      },
    });
  }, 90);
  [el.builderPropText, el.builderPropX, el.builderPropY, el.builderPropW, el.builderPropH, el.builderPropBg, el.builderPropColor, el.builderPropRadius, el.builderPropFont].forEach((field) => {
    if (!field) return;
    field.addEventListener('input', applyPatch);
    field.addEventListener('change', applyPatch);
  });
  const applyCanvasPatch = debounce(() => {
    requestBuilderAction({
      kind: 'update_canvas',
      patch: {
        width: Number(el.builderCanvasWidthInput?.value || state.builder.canvas.width),
        minHeight: Number(el.builderCanvasHeightInput?.value || state.builder.canvas.minHeight),
        background: el.builderCanvasBgInput?.value || state.builder.canvas.background,
      },
    });
    state.ui.builderCanvasPreset = 'custom';
    requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
  }, 110);
  [el.builderCanvasWidthInput, el.builderCanvasHeightInput, el.builderCanvasBgInput].forEach((field) => {
    if (!field) return;
    field.addEventListener('input', applyCanvasPatch);
    field.addEventListener('change', applyCanvasPatch);
  });
  if (el.builderDuplicateBtn) el.builderDuplicateBtn.onclick = () => {
    const component = getBuilderComponent();
    if (!component) return;
    requestBuilderAction({ kind: 'duplicate_component', componentId: component.id });
  };
  if (el.builderDeleteBtn) el.builderDeleteBtn.onclick = () => {
    const component = getBuilderComponent();
    if (!component) return;
    requestBuilderAction({ kind: 'delete_component', componentId: component.id });
  };
}

function bindBuilderCanvasEvents() {
  if (!el.builderCanvas || !el.builderCanvasShell || !el.builderPalette || !el.builderCanvasFrame) return;
  el.builderPalette.addEventListener('dragstart', (event) => {
    const card = event.target.closest('[data-builder-palette]');
    if (!card) return;
    event.dataTransfer?.setData('text/plain', card.getAttribute('data-builder-palette') || 'card');
    event.dataTransfer.effectAllowed = 'copy';
  });
  if (el.builderLayerList) el.builderLayerList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-builder-layer-id]');
    if (!button) return;
    const componentId = button.getAttribute('data-builder-layer-id') || '';
    selectBuilderComponent(componentId, { live: true });
    if (!state.ui.builderRightPanelOpen || state.ui.builderFocusMode) {
      state.ui.builderRightPanelOpen = true;
      state.ui.builderFocusMode = false;
      renderBuilderPanelLayout();
      requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
    }
  });
  const updateDropState = (active) => el.builderCanvasShell.classList.toggle('builder-canvas-drop-active', !!active);
  el.builderCanvasShell.addEventListener('dragover', (event) => {
    event.preventDefault();
    updateDropState(true);
  });
  el.builderCanvasShell.addEventListener('dragleave', (event) => {
    if (event.target === el.builderCanvasShell) updateDropState(false);
  });
  el.builderCanvasShell.addEventListener('drop', (event) => {
    event.preventDefault();
    updateDropState(false);
    const type = event.dataTransfer?.getData('text/plain') || 'card';
    const rect = el.builderCanvas.getBoundingClientRect();
    const zoom = getBuilderZoom();
    const component = builderComponentDefaults(type);
    const clamped = clampBuilderPosition(
      component,
      (event.clientX - rect.left) / zoom - component.w / 2,
      (event.clientY - rect.top) / zoom - component.h / 2,
      component.w,
      component.h,
    );
    component.x = clamped.x;
    component.y = clamped.y;
    if (type === 'image' && state.builder.referenceImage?.dataUrl) component.src = state.builder.referenceImage.dataUrl;
    requestBuilderAction({ kind: 'add_component', component });
  });
  let dragState = null;
  let lastNodePointerDownAt = 0;
  const DRAG_START_THRESHOLD_PX = 3;
  const clampBuilderPosition = (component = {}, nextX = 0, nextY = 0, nextW = component.w, nextH = component.h) => {
    const width = Math.max(48, Math.round(Number(nextW || component.w || 120)));
    const height = Math.max(40, Math.round(Number(nextH || component.h || 80)));
    const canvasWidth = Math.max(240, Number(state.builder.canvas.width || 1440));
    const canvasHeight = Math.max(160, Number(state.builder.canvas.minHeight || 900));
    return {
      x: Math.max(0, Math.min(Math.round(Number(nextX || 0)), Math.max(0, canvasWidth - width))),
      y: Math.max(0, Math.min(Math.round(Number(nextY || 0)), Math.max(0, canvasHeight - height))),
      w: width,
      h: height,
    };
  };
  const getCanvasPointerPosition = (event, referenceState = null) => {
    const rect = referenceState?.canvasRect || el.builderCanvas?.getBoundingClientRect() || el.builderCanvasFrame?.getBoundingClientRect();
    const zoom = referenceState?.zoom || getBuilderZoom();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (event.clientX - rect.left) / zoom,
      y: (event.clientY - rect.top) / zoom,
    };
  };
  const sendLivePreviewForDrag = (active, options = {}) => {
    if (!active || !state.roomCode || !active.moved) return;
    const patch = active.mode === 'resize'
      ? { w: active.nextW, h: active.nextH }
      : { x: active.nextX, y: active.nextY };
    active.pendingPreviewAction = {
      kind: 'preview_component',
      componentId: active.componentId,
      dragSessionId: active.dragSessionId,
      patch,
    };
    const now = performance.now();
    const flush = () => {
      if (!active.pendingPreviewAction) return;
      const nextAction = active.pendingPreviewAction;
      active.pendingPreviewAction = null;
      active.previewSendTimer = 0;
      active.lastPreviewSentAt = performance.now();
      requestBuilderAction(nextAction, { skipRender: true, skipFilesRender: true });
    };
    const elapsed = now - Number(active.lastPreviewSentAt || 0);
    if (options.immediate || elapsed >= BUILDER_LIVE_PREVIEW_INTERVAL_MS) {
      if (active.previewSendTimer) {
        clearTimeout(active.previewSendTimer);
        active.previewSendTimer = 0;
      }
      flush();
    } else if (!active.previewSendTimer) {
      active.previewSendTimer = setTimeout(flush, Math.max(8, BUILDER_LIVE_PREVIEW_INTERVAL_MS - elapsed));
    }
  };
  const cleanupDragListeners = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('contextmenu', onContextMenu, true);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
  const finishDrag = ({ commit = false } = {}) => {
    if (!dragState) return;
    const active = dragState;
    dragState = null;
    cleanupDragListeners();
    state.ui.builderActiveDrag = null;
    if (active.previewSendTimer) {
      clearTimeout(active.previewSendTimer);
      active.previewSendTimer = 0;
    }
    active.pendingPreviewAction = null;
    flushBuilderNodePreview(active.componentId);
    if (el.builderCanvasShell) el.builderCanvasShell.classList.remove('builder-interacting');
    if (el.builderShell) el.builderShell.classList.remove('builder-dragging');
    if (active.captureNode && typeof active.captureNode.releasePointerCapture === 'function') {
      try { active.captureNode.releasePointerCapture(active.pointerId); } catch {}
    }
    if (commit && active.moved) {
      const localCommit = isBuilderHostWritable();
      const commitAction = active.mode === 'resize'
        ? { kind: 'update_component', componentId: active.componentId, patch: { w: active.nextW, h: active.nextH } }
        : { kind: 'move_component', componentId: active.componentId, x: active.nextX, y: active.nextY };
      commitAction.dragSessionId = active.dragSessionId;
      if (active.mode === 'resize') {
        requestBuilderAction(commitAction, { skipRender: true, skipFilesRender: true });
      } else {
        requestBuilderAction(commitAction, { skipRender: true, skipFilesRender: true });
      }
      if (localCommit) refreshBuilderSelectionPanels();
      else {
        state.ui.builderOptimisticPatch = {
          componentId: active.componentId,
          patch: active.mode === 'resize'
            ? { w: active.nextW, h: active.nextH }
            : { x: active.nextX, y: active.nextY },
          until: Date.now() + 2500,
        };
        applyBuilderAction(commitAction, { clientId: state.clientId || 'local', nickname: state.nickname }, { skipRender: true, skipFilesRender: true });
        refreshBuilderSelectionPanels();
      }
    } else {
      if (!commit && active.moved && state.roomCode) {
        requestBuilderAction({
          kind: 'preview_component',
          componentId: active.componentId,
          dragSessionId: active.dragSessionId,
          patch: active.mode === 'resize'
            ? { w: active.baseW, h: active.baseH }
            : { x: active.baseX, y: active.baseY },
        }, { skipRender: true, skipFilesRender: true });
      }
      applyBuilderNodePreview(active.componentId, active.mode === 'resize'
        ? { w: active.baseW, h: active.baseH }
        : { x: active.baseX, y: active.baseY });
      if (!active.moved && commit) {
        requestBuilderAction({ kind: 'lock_component', componentId: active.componentId }, { skipRender: true, skipFilesRender: true });
        refreshBuilderSelectionPanels();
      } else if (active.lockedForDrag && !active.hadOwnLock) {
        requestBuilderAction({ kind: 'unlock_component', componentId: active.componentId }, { skipRender: true, skipFilesRender: true });
        refreshBuilderSelectionPanels();
      }
    }
  };
  function onMove(event) {
    if (!dragState) return;
    event.preventDefault();
    const travelX = event.clientX - dragState.startClientX;
    const travelY = event.clientY - dragState.startClientY;
    if (!dragState.moved && Math.hypot(travelX, travelY) < DRAG_START_THRESHOLD_PX) return;
    if (!dragState.moved) {
      dragState.moved = true;
      dragState.lockedForDrag = true;
      if (el.builderCanvasShell) el.builderCanvasShell.classList.add('builder-interacting');
      if (el.builderShell) el.builderShell.classList.add('builder-dragging');
      requestBuilderAction({ kind: 'lock_component', componentId: dragState.componentId }, { skipRender: true, skipFilesRender: true });
    }
    const pointer = getCanvasPointerPosition(event, dragState);
    if (dragState.mode === 'resize') {
      const clamped = clampBuilderPosition(
        { w: dragState.baseW, h: dragState.baseH, x: dragState.baseX, y: dragState.baseY },
        dragState.baseX,
        dragState.baseY,
        pointer.x - dragState.baseX,
        pointer.y - dragState.baseY,
      );
      dragState.nextW = clamped.w;
      dragState.nextH = clamped.h;
      queueBuilderNodePreview(dragState.componentId, { w: dragState.nextW, h: dragState.nextH });
      sendLivePreviewForDrag(dragState);
      if (el.builderPropW && state.builder.selectedId === dragState.componentId) el.builderPropW.value = String(dragState.nextW);
      if (el.builderPropH && state.builder.selectedId === dragState.componentId) el.builderPropH.value = String(dragState.nextH);
      return;
    }
    const component = getBuilderComponent(dragState.componentId) || { w: dragState.baseW || 120, h: dragState.baseH || 80 };
    const clamped = clampBuilderPosition(
      component,
      pointer.x - dragState.grabOffsetX,
      pointer.y - dragState.grabOffsetY,
      component.w,
      component.h,
    );
    dragState.nextX = clamped.x;
    dragState.nextY = clamped.y;
    queueBuilderNodePreview(dragState.componentId, { x: dragState.nextX, y: dragState.nextY });
    sendLivePreviewForDrag(dragState);
    if (el.builderPropX && state.builder.selectedId === dragState.componentId) el.builderPropX.value = String(dragState.nextX);
    if (el.builderPropY && state.builder.selectedId === dragState.componentId) el.builderPropY.value = String(dragState.nextY);
  }
  function onUp(event) {
    if (!dragState) return;
    if (event) event.preventDefault();
    finishDrag({ commit: true });
  }
  function onCancel() {
    finishDrag({ commit: false });
  }
  function onWindowBlur() {
    finishDrag({ commit: false });
  }
  function onVisibilityChange() {
    if (document.hidden) finishDrag({ commit: false });
  }
  function onContextMenu(event) {
    if (!dragState) return;
    event.preventDefault();
    finishDrag({ commit: false });
  }
  el.builderCanvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (dragState) finishDrag({ commit: false });
  });
  el.builderCanvas.addEventListener('click', (event) => {
    if (event.button && event.button !== 0) return;
    const node = event.target.closest('[data-builder-component-id]');
    if (node && Date.now() - lastNodePointerDownAt < 400) {
      event.preventDefault();
      return;
    }
    if (!node) {
      selectBuilderComponent('', { live: true });
      return;
    }
    const componentId = node.getAttribute('data-builder-component-id') || '';
    selectBuilderComponent(componentId, { live: true });
    requestBuilderAction({ kind: 'lock_component', componentId }, { skipRender: true, skipFilesRender: true });
    refreshBuilderSelectionPanels();
  });
  el.builderCanvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const node = event.target.closest('[data-builder-component-id]');
    if (!node) return;
    const componentId = node.getAttribute('data-builder-component-id') || '';
    const component = getBuilderComponent(componentId) || state.builder.components.find((item) => item.id === componentId);
    if (!component) return;
    if (!canEditBuilderComponent(componentId)) {
      const owner = builderLockOwnerLabel(componentId) || 'another collaborator';
      selectBuilderComponent(componentId, { live: true });
      showToast(`Locked by ${owner}. Try again when they release it.`, 'warn', 1500);
      return;
    }
    event.preventDefault();
    lastNodePointerDownAt = Date.now();
    const canvasRect = el.builderCanvas.getBoundingClientRect();
    const pointer = getCanvasPointerPosition(event, { canvasRect, zoom: getBuilderZoom() });
    const resizeHandle = event.target.closest('[data-builder-resize]');
    const currentLock = getBuilderLock(componentId);
    const hadOwnLock = !!currentLock && currentLock.clientId === state.clientId;
    const dragSessionId = `${state.clientId || 'local'}_${Date.now().toString(36)}_${randomId(5)}`;
    dragState = resizeHandle
      ? { mode: 'resize', componentId, dragSessionId, baseX: component.x, baseY: component.y, baseW: component.w, baseH: component.h, nextW: component.w, nextH: component.h, startClientX: event.clientX, startClientY: event.clientY, moved: false, lockedForDrag: false, hadOwnLock, canvasRect, zoom: getBuilderZoom(), captureNode: node, pointerId: event.pointerId, lastPreviewSentAt: 0, previewSendTimer: 0, pendingPreviewAction: null }
      : {
          mode: 'drag',
          componentId,
          dragSessionId,
          baseX: component.x,
          baseY: component.y,
          baseW: component.w,
          baseH: component.h,
          nextX: component.x,
          nextY: component.y,
          grabOffsetX: Math.max(0, pointer.x - component.x),
          grabOffsetY: Math.max(0, pointer.y - component.y),
          startClientX: event.clientX,
          startClientY: event.clientY,
          moved: false,
          lockedForDrag: false,
          hadOwnLock,
          canvasRect,
          zoom: getBuilderZoom(),
          captureNode: node,
          pointerId: event.pointerId,
          lastPreviewSentAt: 0,
          previewSendTimer: 0,
          pendingPreviewAction: null,
        };
    state.ui.builderActiveDrag = { componentId, dragSessionId, startedAt: Date.now() };
    if (typeof node.setPointerCapture === 'function') {
      try { node.setPointerCapture(event.pointerId); } catch {}
    }
    selectBuilderComponent(componentId, { live: true });
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp, { passive: false });
    window.addEventListener('pointercancel', onCancel, { passive: false });
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('contextmenu', onContextMenu, { capture: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
  });
  el.builderCanvas.addEventListener('keydown', (event) => {
    if (state.ui.workspaceMode !== 'builder') return;
    const target = event.target;
    const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
    if (typing) return;
    const component = getBuilderComponent();
    if ((event.key === 'Delete' || event.key === 'Backspace') && component) {
      event.preventDefault();
      requestBuilderAction({ kind: 'delete_component', componentId: component.id });
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      selectBuilderComponent('');
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd' && component) {
      event.preventDefault();
      requestBuilderAction({ kind: 'duplicate_component', componentId: component.id });
    }
    if ((event.ctrlKey || event.metaKey) && (event.key === '+' || event.key === '=')) {
      event.preventDefault();
      setBuilderZoom(getBuilderZoom() + 0.1);
    }
    if ((event.ctrlKey || event.metaKey) && event.key === '-') {
      event.preventDefault();
      setBuilderZoom(getBuilderZoom() - 0.1);
    }
    if ((event.ctrlKey || event.metaKey) && event.key === '0') {
      event.preventDefault();
      fitBuilderCanvasToViewport({ persist: true });
    }
  });
}

function rgbToHex(r, g, b) {
  return `#${[r, g, b].map((value) => Number(value).toString(16).padStart(2, '0')).join('')}`;
}

function extractReferencePalette(imageData) {
  const buckets = new Map();
  for (let i = 0; i < imageData.data.length; i += 16) {
    const alpha = imageData.data[i + 3];
    if (alpha < 120) continue;
    const r = Math.round(imageData.data[i] / 32) * 32;
    const g = Math.round(imageData.data[i + 1] / 32) * 32;
    const b = Math.round(imageData.data[i + 2] / 32) * 32;
    const key = `${r},${g},${b}`;
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }
  return [...buckets.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([key]) => {
      const [r, g, b] = key.split(',').map(Number);
      return rgbToHex(r, g, b);
    });
}

function analyzeReferenceImageData(imageData, width = 0, height = 0, palette = []) {
  let luminanceTotal = 0;
  let samples = 0;
  for (let i = 0; i < imageData.data.length; i += 64) {
    const alpha = imageData.data[i + 3];
    if (alpha < 120) continue;
    luminanceTotal += (0.2126 * imageData.data[i]) + (0.7152 * imageData.data[i + 1]) + (0.0722 * imageData.data[i + 2]);
    samples += 1;
  }
  const luminance = samples ? Math.round(luminanceTotal / samples) : 128;
  const aspect = width && height ? Number((width / height).toFixed(2)) : 1;
  const orientation = aspect < 0.78 ? 'portrait' : (aspect > 1.22 ? 'landscape' : 'square');
  const tone = luminance < 92 ? 'dark' : (luminance > 174 ? 'light' : 'mixed');
  const cols = 12;
  const rows = 10;
  const cellWidth = Math.max(1, Math.floor(width / cols));
  const cellHeight = Math.max(1, Math.floor(height / rows));
  const grid = [];
  for (let row = 0; row < rows; row += 1) {
    const line = [];
    for (let col = 0; col < cols; col += 1) {
      let total = 0;
      let count = 0;
      const startX = col * cellWidth;
      const endX = col === cols - 1 ? width : Math.min(width, startX + cellWidth);
      const startY = row * cellHeight;
      const endY = row === rows - 1 ? height : Math.min(height, startY + cellHeight);
      for (let y = startY; y < endY; y += 3) {
        for (let x = startX; x < endX; x += 3) {
          const offset = ((y * width) + x) * 4;
          const alpha = imageData.data[offset + 3];
          if (alpha < 96) continue;
          total += (0.2126 * imageData.data[offset]) + (0.7152 * imageData.data[offset + 1]) + (0.0722 * imageData.data[offset + 2]);
          count += 1;
        }
      }
      line.push(count ? total / count : luminance);
    }
    grid.push(line);
  }
  const sliceMean = (rowStart, rowEnd, colStart, colEnd) => {
    let total = 0;
    let count = 0;
    for (let row = rowStart; row < rowEnd; row += 1) {
      for (let col = colStart; col < colEnd; col += 1) {
        total += grid[row]?.[col] || luminance;
        count += 1;
      }
    }
    return count ? total / count : luminance;
  };
  const sliceVariance = (rowStart, rowEnd, colStart, colEnd, mean) => {
    let total = 0;
    let count = 0;
    for (let row = rowStart; row < rowEnd; row += 1) {
      for (let col = colStart; col < colEnd; col += 1) {
        const value = grid[row]?.[col] || mean;
        total += Math.abs(value - mean);
        count += 1;
      }
    }
    return count ? total / count : 0;
  };
  const topMean = sliceMean(0, 2, 0, cols);
  const bottomMean = sliceMean(rows - 2, rows, 0, cols);
  const leftMean = sliceMean(0, rows, 0, 2);
  const rightMean = sliceMean(0, rows, cols - 2, cols);
  const centerMean = sliceMean(2, rows - 2, 3, cols - 3);
  const topVariance = sliceVariance(0, 2, 0, cols, topMean);
  const leftVariance = sliceVariance(0, rows, 0, 2, leftMean);
  const rightVariance = sliceVariance(0, rows, cols - 2, cols, rightMean);
  let transitionScore = 0;
  let bandCount = 0;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) {
      if (Math.abs((grid[row]?.[col] || luminance) - (grid[row]?.[col - 1] || luminance)) > 28) transitionScore += 1;
    }
  }
  for (let col = 0; col < cols; col += 1) {
    for (let row = 1; row < rows; row += 1) {
      if (Math.abs((grid[row]?.[col] || luminance) - (grid[row - 1]?.[col] || luminance)) > 28) transitionScore += 1;
    }
  }
  for (let row = 1; row < rows; row += 1) {
    const previous = sliceMean(row - 1, row, 0, cols);
    const current = sliceMean(row, row + 1, 0, cols);
    if (Math.abs(previous - current) > 18) bandCount += 1;
  }
  const hasTopBar = Math.abs(topMean - centerMean) > 12 && topVariance < 22;
  const hasSidebar = Math.abs(leftMean - centerMean) > 14 && leftVariance < 26;
  const hasRightRail = Math.abs(rightMean - centerMean) > 14 && rightVariance < 26;
  const density = transitionScore > 88 ? 'dense' : (transitionScore < 46 ? 'spacious' : 'balanced');
  let focusRegion = 'center-stage';
  if (hasSidebar && hasRightRail) focusRegion = 'workspace-shell';
  else if (hasSidebar) focusRegion = 'left-sidebar';
  else if (hasRightRail || Math.abs(rightMean - centerMean) > 18) focusRegion = 'right-panel';
  else if (Math.abs(centerMean - ((leftMean + rightMean) / 2)) > 14) focusRegion = 'center-card';
  else if (hasTopBar) focusRegion = 'top-hero';
  const layoutHint = orientation === 'portrait'
    ? 'mobile-style reference'
    : hasSidebar
      ? 'sidebar workspace reference'
      : focusRegion === 'right-panel'
        ? 'split-panel web reference'
        : aspect > 1.55
          ? 'wide web reference'
          : 'balanced page reference';
  return {
    orientation,
    tone,
    aspect,
    luminance,
    layoutHint,
    palette,
    focusRegion,
    density,
    hasTopBar,
    hasSidebar,
    hasRightRail,
    transitionScore,
    bandCount,
    topBandDelta: Math.round(topMean - centerMean),
    sideBandDelta: Math.round(leftMean - centerMean),
    rightBandDelta: Math.round(rightMean - centerMean),
    bottomBandDelta: Math.round(bottomMean - centerMean),
  };
}

async function importBuilderReferenceImage(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Please choose an image file for the builder reference.', 'warn', 1800);
    return;
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the reference image.'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the reference image.'));
    img.src = dataUrl;
  });
  const ratio = Math.min(1, BUILDER_REFERENCE_MAX_SIDE / Math.max(image.width, image.height, 1));
  const width = Math.max(1, Math.round(image.width * ratio));
  const height = Math.max(1, Math.round(image.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const palette = extractReferencePalette(imageData);
  const analysis = analyzeReferenceImageData(imageData, width, height, palette);
  const reducedDataUrl = canvas.toDataURL('image/jpeg', 0.84);
  requestBuilderAction({
    kind: 'set_reference',
    referenceImage: { name: file.name, dataUrl: reducedDataUrl, width, height, palette, analysis },
  });
  state.ui.builderReferenceVisible = true;
  state.ui.builderReferenceExpanded = false;
  if (el.builderReferenceInput) el.builderReferenceInput.value = '';
  terminalLine(`Reference image imported: ${file.name}`, 'success');
  showToast('Reference image synced to the builder.', 'success', 1700);
}

function addReferenceImageToCanvas() {
  const ref = state.builder.referenceImage;
  if (!ref?.dataUrl) {
    showToast('Upload a reference image first.', 'warn', 1600);
    return;
  }
  const component = builderComponentDefaults('image');
  component.src = ref.dataUrl;
  component.text = ref.name || 'Reference image';
  component.w = Math.min(420, Math.max(220, ref.width || 320));
  component.h = Math.min(320, Math.max(160, ref.height || 220));
  component.x = 80;
  component.y = 90;
  requestBuilderAction({ kind: 'add_component', component });
}

function buildBuilderExportModel() {
  return sanitizeBuilderState(state.builder);
}

function escapeAttr(value = '') {
  return String(value || '').replace(/&/g, '&amp;').replace(/\"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function builderComponentToHtml(component) {
  const style = [
    'position:absolute',
    `left:${component.x}px`,
    `top:${component.y}px`,
    `width:${component.w}px`,
    `height:${component.h}px`,
    `background:${component.style.background}`,
    `color:${component.style.color}`,
    `border-radius:${component.style.borderRadius}px`,
    `border:1px solid ${component.style.borderColor}`,
    'box-sizing:border-box',
    'overflow:hidden',
    'font-family:Inter,system-ui,sans-serif',
    `font-size:${component.style.fontSize}px`,
  ].join(';');
  const safeText = escapeHtml(component.text || '');
  if (component.type === 'navbar') return `<div style="${style};display:flex;align-items:center;justify-content:space-between;padding:16px 20px;"><strong>${safeText}</strong><nav style="display:flex;gap:14px;font-size:13px;opacity:0.84;"><span>Home</span><span>Features</span><span>Docs</span></nav></div>`;
  if (component.type === 'button') return `<button style="${style};cursor:pointer;font-weight:700;">${safeText}</button>`;
  if (component.type === 'input') return `<div style="${style};display:flex;align-items:center;padding:0 16px;">${safeText || 'Input field'}</div>`;
  if (component.type === 'heading') return `<div style="${style};display:flex;align-items:center;justify-content:center;padding:16px;font-weight:800;text-align:center;">${safeText}</div>`;
  if (component.type === 'text') return `<div style="${style};display:flex;align-items:center;justify-content:center;padding:16px;line-height:1.5;text-align:center;">${safeText}</div>`;
  if (component.type === 'badge') return `<div style="${style};display:flex;align-items:center;justify-content:center;padding:0 16px;font-weight:700;">${safeText}</div>`;
  if (component.type === 'image' && component.src) return `<img src="${escapeAttr(component.src)}" alt="${escapeAttr(component.text || 'Builder image')}" style="${style};object-fit:cover;display:block;">`;
  return `<div style="${style};display:flex;flex-direction:column;justify-content:center;padding:18px;gap:8px;"><strong>${safeText || 'Card'}</strong><small style="opacity:0.72;">Built in SouthStack UI Builder</small></div>`;
}

function createBuilderExportContent(format = 'html') {
  const snapshot = buildBuilderExportModel();
  if (format === 'json') return JSON.stringify(snapshot, null, 2);
  const body = snapshot.components.map((component) => builderComponentToHtml(component)).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SouthStack UI Builder Export</title>
  <style>
    body { margin: 0; min-height: 100vh; overflow: auto; background: #0b0d12; font-family: Inter, system-ui, sans-serif; }
    .builder-page { position: relative; width: ${snapshot.canvas.width}px; min-height: ${snapshot.canvas.minHeight}px; margin: 24px auto; background: ${snapshot.canvas.background}; overflow: hidden; box-shadow: 0 24px 80px rgba(0,0,0,0.28); }
    @media (max-width: ${snapshot.canvas.width + 60}px) { .builder-page { margin: 12px; } }
  </style>
</head>
<body>
  <main class="builder-page">
${body}
  </main>
</body>
</html>
`;
}

function persistBuilderFileToProject(format = 'html', options = {}, notify = true) {
  const ext = format === 'json' ? 'json' : 'html';
  const filename = `ui-${Date.now()}.${ext}`;
  const content = createBuilderExportContent(format);
  state.vfs[filename] = content;
  state.activeFile = filename;
  state.builder.lastSavedFile = filename;
  persistState();
  renderFiles();
  switchFile(filename);
  if (state.roomCode && isBuilderHostWritable()) scheduleSnapshotPush();
  if (options.switchToCode) setWorkspaceMode('code', { silent: true });
  if (notify) {
    terminalLine(`Builder saved to ${filename}.`, 'success');
    showToast(`Builder saved to ${filename}.`, 'success', 1700);
  }
  return { filename, content };
}

function saveBuilderAsProjectFile(format = 'html', options = {}) {
  if (isBuilderHostWritable()) return persistBuilderFileToProject(format, options);
  requestBuilderAction({ kind: format === 'json' ? 'save_json' : 'save_html', switchToCode: false });
  if (options.switchToCode) setWorkspaceMode('code', { silent: true });
  showToast('Sent save request to the host.', 'info', 1600);
  return null;
}

function parseJsonFromModel(raw = '') {
  let txt = String(raw || '').trim();
  const block = txt.match(/```(?:json)?\n?([\s\S]*?)```/i);
  if (block) txt = block[1].trim();
  const first = txt.indexOf('{');
  const last = txt.lastIndexOf('}');
  if (first >= 0 && last > first) txt = txt.slice(first, last + 1);
  return JSON.parse(txt);
}

function classifyBuilderPrompt(userPrompt = '') {
  const prompt = String(userPrompt || '').toLowerCase();
  const tests = [
    ['register', /\b(register|registration|sign\s*up|signup|create account|create an account|join page|onboarding)\b/],
    ['login', /\b(login|log in|sign\s*in|signin|auth|authentication|secure login)\b/],
    ['pricing', /\b(pricing|plans|subscription|tiers|packages|plan comparison)\b/],
    ['contact', /\b(contact|lead form|get in touch|support form|inquiry|contact us)\b/],
    ['settings', /\b(settings|preferences|account settings|profile settings|admin settings|workspace settings)\b/],
    ['ecommerce', /\b(ecommerce|e-commerce|store home|shop home|storefront|shop page|commerce home|catalog)\b/],
    ['product', /\b(product page|product detail|product landing|item detail|add to cart|product showcase)\b/],
    ['portfolio', /\b(portfolio|resume|personal site|case study|agency|designer|showcase)\b/],
    ['dashboard', /\b(dashboard|analytics|admin panel|admin dashboard|kpi|metrics|report|crm|ops|operations|backoffice)\b/],
    ['mobile', /\b(mobile|iphone|android|app screen|phone|mobile app)\b/],
    ['landing', /\b(landing|homepage|home page|hero page|saas|marketing site|startup page|campaign page)\b/],
  ];
  const match = tests.find(([, pattern]) => pattern.test(prompt));
  return {
    intent: match ? match[0] : 'custom',
    confidence: match ? 0.92 : 0.42,
    common: !!match,
  };
}

function tuneBuilderForPrompt(builder, userPrompt = '', intent = 'landing') {
  const promptText = String(userPrompt || '').replace(/\s+/g, ' ').trim();
  const topic = promptText.slice(0, 72) || toTitle(intent);
  const next = sanitizeBuilderState(builder);
  next.prompt = userPrompt;
  next.locks = {};
  next.selectedId = '';
  const lower = promptText.toLowerCase();
  const setFirst = (type, text) => {
    const component = next.components.find((item) => item.type === type);
    if (component && text) component.text = text;
  };
  if (intent === 'register') {
    if (/event|course|class|workshop/.test(lower)) {
      setFirst('heading', 'Reserve your spot in minutes');
      const panel = next.components.find((item) => item.text === 'Register Panel');
      if (panel) panel.text = 'Registration Form';
    }
  } else if (intent === 'login') {
    if (/admin/.test(lower)) setFirst('navbar', 'Admin Portal');
  } else if (intent === 'portfolio') {
    setFirst('heading', /photograph/.test(lower) ? 'Capturing editorial stories with clarity' : 'Showcase work with a premium visual system');
  } else if (intent === 'dashboard' || intent === 'landing') {
    setFirst('heading', topic);
  }
  next.sharedVersion = state.builder.sharedVersion + 1;
  next.lastSavedFile = state.builder.lastSavedFile;
  next.referenceImage = state.builder.referenceImage;
  return next;
}

function createFastBuilderFromPrompt(userPrompt = '') {
  const classification = classifyBuilderPrompt(userPrompt);
  if (!classification.common) return null;
  return {
    builder: tuneBuilderForPrompt(createBuilderTemplateState(classification.intent), userPrompt, classification.intent),
    classification,
  };
}

function extractBuilderFocusTerms(userPrompt = '') {
  const stopWords = new Set([
    'create', 'build', 'make', 'design', 'generate', 'page', 'screen', 'ui', 'app', 'for', 'with',
    'from', 'that', 'this', 'into', 'like', 'needs', 'need', 'should', 'have', 'using', 'modern',
    'premium', 'clean', 'polished', 'similar', 'editable', 'builder', 'agent', 'layout', 'website',
    'web', 'based', 'reference', 'image', 'photo', 'voice', 'prompt', 'please', 'hard', 'realistic',
    'dense', 'split', 'left', 'right', 'rail', 'sidebar', 'chart', 'table', 'kpi', 'strip', 'activity',
  ]);
  return String(userPrompt || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !stopWords.has(token) && !/^\d+$/.test(token))
    .slice(0, 8);
}

function inferBuilderDomain(lower = '', focusTerms = []) {
  const joined = `${lower} ${focusTerms.join(' ')}`;
  const tests = [
    ['commerce', /\b(shop|store|product|catalog|checkout|ecommerce|cart|pricing)\b/],
    ['operations', /\b(ops|operations|admin|dashboard|kpi|metrics|analytics|inventory|orders|crm|billing|report)\b/],
    ['identity', /\b(login|register|signup|signin|identity|account|workspace)\b/],
    ['portfolio', /\b(portfolio|designer|creative|agency|resume|showcase|case study)\b/],
    ['settings', /\b(settings|profile|preferences|security|permissions)\b/],
    ['support', /\b(contact|support|help|customer|success|service)\b/],
  ];
  const match = tests.find(([, pattern]) => pattern.test(joined));
  return match ? match[0] : 'product';
}

function inferReferenceIntent(analysis = {}, lower = '') {
  if (/\b(dashboard|admin|ops|operations|analytics|crm|inventory)\b/.test(lower)) return 'dashboard';
  if (/\b(login|signin|sign in|auth|authentication)\b/.test(lower)) return 'login';
  if (/\b(register|signup|sign up|onboarding)\b/.test(lower)) return 'register';
  if (/\b(pricing|plans|tiers|comparison)\b/.test(lower)) return 'pricing';
  if (/\b(portfolio|case study|showcase)\b/.test(lower)) return 'portfolio';
  if (/\b(store|shop|catalog|ecommerce|product)\b/.test(lower)) return 'product';
  if (!analysis || typeof analysis !== 'object') return '';
  if (analysis.hasSidebar && analysis.density === 'dense') return 'dashboard';
  if (analysis.orientation === 'portrait' && analysis.focusRegion === 'center-card') {
    return /\b(login|sign in|signin|auth|secure)\b/.test(lower) ? 'login' : 'register';
  }
  if (analysis.hasSidebar && analysis.hasRightRail) return 'dashboard';
  if (analysis.focusRegion === 'right-panel' && analysis.bandCount >= 4) return 'product';
  if (analysis.focusRegion === 'top-hero' && analysis.bandCount >= 3) return 'landing';
  if (!analysis.hasSidebar && analysis.bandCount >= 5 && analysis.transitionScore < 95) return 'pricing';
  if (analysis.orientation === 'portrait') return 'mobile';
  return '';
}

function extractLatestBuilderInstruction(prompt = '') {
  const source = String(prompt || '').replace(/\s+/g, ' ').trim();
  if (!source) return '';
  const segments = source
    .split(/(?<=[.!?])\s+|\s+(?=create\b|build\b|make\b|design\b|generate\b)/i)
    .map((item) => item.trim())
    .filter(Boolean);
  if (!segments.length) return source;
  const preferred = [...segments].reverse().find((segment) => /\b(create|build|make|design|generate)\b/i.test(segment));
  return preferred || segments[segments.length - 1] || source;
}

function inferRequestedSections(lower = '', referenceAnalysis = {}, intent = 'landing') {
  const sections = new Set();
  const add = (...items) => items.filter(Boolean).forEach((item) => sections.add(item));
  if (referenceAnalysis.hasTopBar) add('navbar');
  if (referenceAnalysis.hasSidebar) add('navigation');
  if (referenceAnalysis.hasRightRail) add('right-rail');
  if (referenceAnalysis.density === 'dense') add('stats', 'table');
  if (/\b(navbar|header|top nav|topbar|menu)\b/.test(lower)) add('navbar');
  if (/\b(hero|headline|banner|masthead)\b/.test(lower)) add('hero');
  if (/\b(form|register|signup|sign up|login|sign in|contact|checkout|settings|profile|security)\b/.test(lower)) add('form');
  if (/\b(card|cards|feature|features|grid|tiles|pricing)\b/.test(lower)) add('cards');
  if (/\b(chart|graph|trend|analytics|metrics|dashboard)\b/.test(lower)) add('chart');
  if (/\b(table|rows|list|inventory|orders|records|users|transactions|billing)\b/.test(lower)) add('table');
  if (/\b(sidebar|rail|navigation|admin|workspace|console|crm|ops)\b/.test(lower)) add('navigation');
  if (/\b(activity|timeline|assistant|details|right rail)\b/.test(lower)) add('right-rail');
  if (/\b(image|gallery|showcase|photo|preview|product)\b/.test(lower)) add('gallery');
  if (/\b(footer|faq|legal|contact details|trust)\b/.test(lower)) add('footer');
  if (/\b(testimonial|proof|customer|review|case study)\b/.test(lower)) add('proof');
  if (/\b(plan|pricing|comparison|tiers)\b/.test(lower)) add('plans', 'comparison');
  if (/\b(kpi|stats|summary|numbers)\b/.test(lower)) add('stats');
  if (!sections.size) {
    if (intent === 'dashboard') add('navigation', 'stats', 'chart', 'table');
    else if (intent === 'register' || intent === 'login') add('hero', 'form', 'proof');
    else if (intent === 'pricing') add('hero', 'plans', 'comparison');
    else if (intent === 'product') add('gallery', 'details', 'proof');
    else add('navbar', 'hero', 'cards');
  }
  return [...sections];
}

function inferLayoutVariant(intent, modules = {}, lower = '', referenceAnalysis = {}, requestedSections = []) {
  const has = (name) => requestedSections.includes(name);
  if (intent === 'register' || intent === 'login') {
    if (modules.mobile) return 'auth-mobile';
    if (/\b(minimal|centered|single card|dialog)\b/.test(lower) || modules.centered) return 'auth-centered';
    if (/\b(team|workspace|invite|onboarding|multi-step|multistep)\b/.test(lower)) return 'auth-onboarding';
    if (/\b(illustration left|visual left|media left)\b/.test(lower)) return 'auth-visual-left';
    if (modules.split || referenceAnalysis.focusRegion === 'right-panel') return 'auth-visual-right';
    return 'auth-split';
  }
  if (intent === 'dashboard' || intent === 'settings') {
    if (/\b(board|kanban|pipeline|stages)\b/.test(lower)) return 'workspace-board';
    if (modules.sidebar && modules.chart && modules.table && (modules.rightRail || has('right-rail'))) return 'workspace-ops-center';
    if (modules.table && !modules.chart) return 'workspace-table-first';
    if (!modules.sidebar && /\b(topbar|top nav|top bar)\b/.test(lower)) return 'workspace-topbar';
    if (intent === 'settings') return 'settings-shell';
    return modules.sidebar || referenceAnalysis.hasSidebar ? 'workspace-sidebar' : 'workspace-topbar';
  }
  if (intent === 'pricing') {
    if (/\b(compare|comparison|matrix|enterprise)\b/.test(lower) || has('comparison')) return 'pricing-comparison';
    if (/\b(two tier|two-tier|duo|two plans)\b/.test(lower)) return 'pricing-dual';
    return 'pricing-grid';
  }
  if (intent === 'portfolio') {
    if (/\b(editorial|magazine|story|case study heavy)\b/.test(lower)) return 'portfolio-editorial';
    return modules.mobile ? 'portfolio-stack' : 'portfolio-split';
  }
  if (intent === 'contact') {
    if (/\b(help center|support desk|support portal)\b/.test(lower)) return 'contact-support-center';
    return modules.mobile ? 'contact-stack' : 'contact-split';
  }
  if (intent === 'ecommerce') {
    if (/\b(catalog|grid|listing|collection)\b/.test(lower)) return 'catalog-grid';
    return modules.mobile ? 'commerce-stack' : 'commerce-hero';
  }
  if (intent === 'product') {
    if (/\b(review|spec|comparison|details-heavy)\b/.test(lower)) return 'product-review-heavy';
    return modules.mobile ? 'product-stack' : 'product-detail';
  }
  if (modules.mobile || intent === 'mobile') return 'mobile-stack';
  if (modules.centered) return 'center-card';
  if (/\b(editorial|storytelling|magazine|narrative)\b/.test(lower)) return 'marketing-editorial';
  if (/\b(lead form|contact form|signup form|waitlist|book demo)\b/.test(lower)) return 'marketing-form-split';
  if (/\b(centered hero|headline center|center hero)\b/.test(lower)) return 'marketing-centered';
  if (has('proof') && has('cards')) return 'marketing-proof-grid';
  if (referenceAnalysis.focusRegion === 'top-hero') return 'marketing-hero-stack';
  return modules.sidebar ? 'workspace-sidebar' : 'marketing-split';
}

function createBuilderSemanticDeck(ctx) {
  const lower = ctx.lower || '';
  if (/\b(warehouse|inventory|shipment|logistics|fulfillment|carrier|dock)\b/.test(lower)) {
    return {
      stats: ['Shipment velocity', 'Inventory at risk', 'Dock utilization'],
      chart: 'Shipment throughput',
      table: 'Fulfillment backlog',
      rail: 'Carrier exceptions',
      cards: ['Cross-dock status', 'Warehouse queue', 'Cycle count', 'Inbound alerts'],
    };
  }
  if (/\b(sales|crm|pipeline|opportunit|forecast|deal)\b/.test(lower)) {
    return {
      stats: ['Pipeline coverage', 'Win rate', 'Forecast risk'],
      chart: 'Pipeline movement',
      table: 'Open opportunities',
      rail: 'Rep activity',
      cards: ['Key accounts', 'Renewals', 'At-risk deals', 'Next actions'],
    };
  }
  if (/\b(finance|billing|revenue|invoice|margin|cash)\b/.test(lower)) {
    return {
      stats: ['Revenue run-rate', 'Margin health', 'Overdue invoices'],
      chart: 'Collections trend',
      table: 'Billing ledger',
      rail: 'Finance alerts',
      cards: ['Cash forecast', 'Expense review', 'Approvals', 'Renewal timing'],
    };
  }
  if (/\b(security|access|incident|risk|policy|audit)\b/.test(lower)) {
    return {
      stats: ['Threat posture', 'Access drift', 'Open incidents'],
      chart: 'Incident trend',
      table: 'Policy exceptions',
      rail: 'Investigation queue',
      cards: ['Identity hygiene', 'Endpoint health', 'Critical alerts', 'Approvals'],
    };
  }
  if (ctx.intent === 'pricing') {
    return {
      cards: [`${ctx.subjectLabel} Starter`, `${ctx.subjectLabel} Studio`, `${ctx.subjectLabel} Team`],
      comparison: `${ctx.subjectLabel} comparison`,
    };
  }
  if (ctx.intent === 'product' || ctx.intent === 'ecommerce') {
    return {
      cards: [`${ctx.subjectLabel} hero`, `${ctx.subjectLabel} proof`, `${ctx.subjectLabel} trust`, `${ctx.subjectLabel} add-ons`],
      chart: `${ctx.subjectLabel} comparison`,
      table: `${ctx.subjectLabel} specs`,
      rail: `${ctx.subjectLabel} reviews`,
    };
  }
  return {
    stats: [`${ctx.subjectLabel} health`, `${ctx.subjectLabel} momentum`, `${ctx.subjectLabel} blockers`],
    chart: `${ctx.subjectLabel} trend`,
    table: `${ctx.subjectLabel} table`,
    rail: `${ctx.subjectLabel} activity`,
    cards: [`${ctx.subjectLabel} overview`, `${ctx.subjectLabel} collaboration`, `${ctx.subjectLabel} rollout`, `${ctx.subjectLabel} proof`],
  };
}

function createBuilderGenerationContext(userPrompt = '', options = {}) {
  const prompt = String(userPrompt || '').replace(/\s+/g, ' ').trim();
  const analysisPrompt = extractLatestBuilderInstruction(prompt) || prompt;
  const reference = Object.prototype.hasOwnProperty.call(options, 'reference')
    ? options.reference
    : (state.builder.referenceImage || null);
  const lower = `${analysisPrompt} ${reference?.name || ''}`.toLowerCase();
  const referenceAnalysis = reference?.analysis || {};
  const classification = classifyBuilderPrompt(analysisPrompt);
  const referenceTerms = extractBuilderFocusTerms(reference?.name || '');
  const focusTerms = [...new Set([...extractBuilderFocusTerms(analysisPrompt), ...referenceTerms])].slice(0, 8);
  const subjectLabel = toTitle(focusTerms.slice(0, 2).join(' ')) || toTitle(classification.intent === 'custom' ? 'product' : classification.intent);
  const domain = inferBuilderDomain(lower, focusTerms);
  const modules = {
    mobile: classification.intent === 'mobile' || /mobile|iphone|android|phone|app screen/.test(lower) || referenceAnalysis.orientation === 'portrait',
    sidebar: /sidebar|left rail|navigation rail|admin|workspace|backoffice|console|crm|inventory|settings/.test(lower) || !!referenceAnalysis.hasSidebar,
    rightRail: /right rail|activity rail|assistant rail|details rail/.test(lower) || !!referenceAnalysis.hasRightRail,
    table: /table|grid|rows|list|inventory|orders|users|transactions|logs|records|billing/.test(lower),
    chart: /chart|graph|trend|analytics|metrics|kpi|usage|revenue|performance/.test(lower),
    stats: /stats|metrics|kpi|numbers|score|revenue|summary/.test(lower),
    form: /form|register|signup|sign up|login|sign in|contact|checkout|settings|profile|security/.test(lower),
    gallery: /gallery|portfolio|showcase|product|photo|image/.test(lower),
    footer: /footer|faq|contact|legal|support/.test(lower),
    dense: /dense|admin|dashboard|analytics|table|crm|ops|settings|inventory|billing|audit/.test(lower) || referenceAnalysis.density === 'dense',
    split: /split|two column|two-column|left and right|side by side/.test(lower) || referenceAnalysis.focusRegion === 'right-panel',
    centered: /centered|single card|modal|dialog|minimal auth/.test(lower) || referenceAnalysis.focusRegion === 'center-card',
    hero: /landing|homepage|home page|hero|marketing|launch|portfolio|pricing|product/.test(lower),
  };
  let intent = classification.intent;
  const genericPrompt = !prompt || /^(generate|create|build|make)?\s*(ui|layout|screen|builder)?\s*(from)?\s*(reference|image|photo)?\s*$/i.test(prompt);
  if (intent === 'custom') {
    if (modules.mobile) intent = 'mobile';
    else if (/register|sign up|signup|onboard/.test(lower)) intent = 'register';
    else if (/login|sign in|signin|auth/.test(lower)) intent = 'login';
    else if (/settings|preferences|security/.test(lower)) intent = 'settings';
    else if (/pricing|plan|tier|subscription/.test(lower)) intent = 'pricing';
    else if (/contact|support/.test(lower)) intent = 'contact';
    else if (/portfolio|showcase|agency|resume/.test(lower)) intent = 'portfolio';
    else if (/product detail|product page|item detail|add to cart/.test(lower)) intent = 'product';
    else if (/store|shop|catalog|checkout|ecommerce/.test(lower)) intent = 'ecommerce';
    else if (modules.sidebar || modules.chart || modules.table || modules.dense) intent = 'dashboard';
    else intent = 'landing';
  }
  const referenceIntent = inferReferenceIntent(referenceAnalysis, lower);
  if (options.preferReferenceIntent && referenceIntent) intent = referenceIntent;
  if ((genericPrompt || classification.confidence < 0.58) && referenceIntent) intent = referenceIntent;
  const requestedSections = inferRequestedSections(lower, referenceAnalysis, intent);
  const layoutVariant = inferLayoutVariant(intent, modules, lower, referenceAnalysis, requestedSections);
  const tone = /light|clean white|bright/.test(lower)
    ? 'light'
    : /dark|night|midnight/.test(lower)
      ? 'dark'
      : (referenceAnalysis.tone || (intent === 'pricing' || intent === 'portfolio' ? 'dark' : 'mixed'));
  const complexityScore = [
    modules.sidebar, modules.rightRail, modules.table, modules.chart, modules.stats, modules.form,
    modules.gallery, modules.footer, modules.dense, modules.split, modules.centered,
  ].filter(Boolean).length + Math.min(4, Math.floor((prompt.split(/\s+/).filter(Boolean).length || 0) / 6));
  const fastEligible = !reference
    && classification.common
    && (prompt.split(/\s+/).filter(Boolean).length <= 4)
    && complexityScore <= 2
    && !/with|including|featuring|sidebar|table|chart|dense|reference|image|photo|dark|light|split/.test(lower);
  const semantic = createBuilderSemanticDeck({
    lower,
    intent,
    subjectLabel,
    domain,
  });
  return {
    prompt,
    analysisPrompt,
    lower,
    classification,
    reference,
    referenceAnalysis,
    focusTerms,
    subjectLabel,
    domain,
    intent,
    referenceIntent,
    tone,
    modules,
    requestedSections,
    layoutVariant,
    semantic,
    complexityScore,
    fastEligible: false,
    mode: reference ? 'Reference-Guided' : 'Structured Builder',
  };
}

function createBuilderThemeFromContext(ctx) {
  const preset = {
    commerce: { accent: '#f97316', accent2: '#14b8a6', canvasDark: '#0c101c', canvasLight: '#fff7ed' },
    operations: { accent: '#0ea5e9', accent2: '#22c55e', canvasDark: '#09111f', canvasLight: '#eff6ff' },
    identity: { accent: '#2563eb', accent2: '#8b5cf6', canvasDark: '#0b1020', canvasLight: '#eef2ff' },
    portfolio: { accent: '#8b5cf6', accent2: '#14b8a6', canvasDark: '#0b1020', canvasLight: '#f5f3ff' },
    settings: { accent: '#3b82f6', accent2: '#64748b', canvasDark: '#0b1221', canvasLight: '#eff6ff' },
    support: { accent: '#2563eb', accent2: '#06b6d4', canvasDark: '#0c1322', canvasLight: '#f8fafc' },
    product: { accent: '#2563eb', accent2: '#7c3aed', canvasDark: '#0b1020', canvasLight: '#f8fafc' },
  }[ctx.domain] || { accent: '#2563eb', accent2: '#7c3aed', canvasDark: '#0b1020', canvasLight: '#eef2ff' };
  const referencePalette = ctx.reference?.palette || [];
  const accent = normalizeHexColor(referencePalette[0], preset.accent);
  const accent2 = normalizeHexColor(referencePalette[1] || referencePalette[0], preset.accent2);
  const surface = ctx.tone === 'light'
    ? normalizeHexColor(referencePalette[2], '#ffffff')
    : normalizeHexColor(referencePalette[2], '#111827');
  const shell = ctx.tone === 'light'
    ? normalizeHexColor(referencePalette[3], '#f8fafc')
    : normalizeHexColor(referencePalette[3], '#050816');
  return {
    accent,
    accent2,
    canvas: ctx.tone === 'light' ? preset.canvasLight : preset.canvasDark,
    shell,
    surface,
    surfaceAlt: ctx.tone === 'light' ? '#e2e8f0' : '#0f172a',
    border: ctx.tone === 'light' ? '#cbd5e1' : '#334155',
    text: ctx.tone === 'light' ? '#0f172a' : '#f8fafc',
    muted: ctx.tone === 'light' ? '#334155' : '#cbd5e1',
    inverted: ctx.tone === 'light' ? '#ffffff' : '#0f172a',
    input: ctx.tone === 'light' ? '#ffffff' : '#f8fafc',
  };
}

function createStructuredCanvas(ctx) {
  if (ctx.modules.mobile || ctx.intent === 'mobile') return { width: 430, minHeight: 1500, background: createBuilderThemeFromContext(ctx).canvas };
  if (ctx.intent === 'dashboard' || ctx.intent === 'settings') return { width: 1480, minHeight: ctx.modules.dense ? 1080 : 980, background: createBuilderThemeFromContext(ctx).canvas };
  if (ctx.intent === 'pricing') return { width: 1440, minHeight: 1040, background: createBuilderThemeFromContext(ctx).canvas };
  if (ctx.intent === 'contact') return { width: 1440, minHeight: 940, background: createBuilderThemeFromContext(ctx).canvas };
  if (ctx.intent === 'product') return { width: 1440, minHeight: 980, background: createBuilderThemeFromContext(ctx).canvas };
  return { width: 1440, minHeight: ctx.modules.footer ? 1080 : 940, background: createBuilderThemeFromContext(ctx).canvas };
}

function createBuilderCopyDeck(ctx) {
  const semantic = ctx.semantic || createBuilderSemanticDeck(ctx);
  const subject = ctx.subjectLabel || 'Product';
  const subjectLower = subject.toLowerCase();
  switch (ctx.intent) {
    case 'register':
      return {
        nav: `${subject} Studio`,
        badge: /event|course|cohort/.test(ctx.lower) ? 'Registration' : 'Create account',
        heading: /event|course|cohort/.test(ctx.lower) ? `Join ${subject} in minutes` : `Create your ${subjectLower === 'register' ? 'account' : `${subjectLower} account`}`,
        body: `Invite collaborators, capture structured requirements, and launch a polished ${subjectLower} experience from one shared builder.`,
        primary: /reserve|event|course/.test(ctx.lower) ? 'Reserve Seat' : 'Create Account',
        helper: 'Already have an account? Sign in',
      };
    case 'login':
      return {
        nav: `${subject} Secure Login`,
        badge: /admin|security/.test(ctx.lower) ? 'Secure access' : 'Welcome back',
        heading: `Welcome back to ${subjectLower === 'login' ? 'your workspace' : subject}`,
        body: `Sign in to continue editing shared code, refining builder screens, and exporting ${subjectLower} flows with your team.`,
        primary: /admin|security/.test(ctx.lower) ? 'Verify & Continue' : 'Continue',
        helper: 'Need help? Contact support',
      };
    case 'dashboard':
      return {
        nav: `${subject} Ops`,
        badge: ctx.modules.dense ? 'Dense workspace' : 'Realtime overview',
        heading: `${subject} command center`,
        body: `Monitor the signals that matter most for ${subjectLower}, keep collaborators aligned, and resolve issues before they turn into noise.`,
        chart: semantic.chart,
        table: semantic.table,
        rail: semantic.rail,
        stats: semantic.stats,
      };
    case 'settings':
      return {
        nav: `${subject} Settings`,
        badge: 'Workspace controls',
        heading: `${subject} workspace settings`,
        body: `Manage identity, permissions, defaults, and operational safeguards for the ${subjectLower} environment without leaving the shared builder.`,
        primary: 'Save Changes',
      };
    case 'pricing':
      return {
        nav: `${subject} Pricing`,
        badge: 'Transparent plans',
        heading: `Choose a plan for ${subjectLower}`,
        body: `Compare the capabilities, collaboration depth, and rollout readiness you need before moving from prototype to production.`,
        primary: 'Start Plan',
      };
    case 'contact':
      return {
        nav: `${subject} Contact`,
        badge: 'Let us help',
        heading: `Talk to the ${subjectLower} team`,
        body: `Share goals, deadlines, and constraints so the team can shape a practical rollout plan around ${subjectLower}.`,
        primary: 'Send Message',
      };
    case 'portfolio':
      return {
        nav: `${subject} Studio`,
        badge: 'Selected work',
        heading: `${subject} case studies`,
        body: `A curated portfolio scaffold for storytelling, proof, results, and a sharper handoff into collaborative refinement.`,
        primary: 'View Work',
        cards: semantic.cards,
      };
    case 'ecommerce':
      return {
        nav: `${subject} Store`,
        badge: 'Featured drop',
        heading: `${subject} storefront`,
        body: `A commerce-ready landing scaffold with merchandising, proof, and clear calls to action shaped around the prompt instead of a generic hero.`,
        primary: 'Shop Now',
        cards: semantic.cards,
      };
    case 'product':
      return {
        nav: `${subject} Product`,
        badge: 'Product detail',
        heading: `${subject} detail page`,
        body: `Present the product, supporting proof, pricing, and next steps in a layout that feels intentional and ready for refinement.`,
        primary: 'Add to Cart',
        cards: semantic.cards,
        chart: semantic.chart,
        table: semantic.table,
        rail: semantic.rail,
      };
    default:
      return {
        nav: `${subject} Studio`,
        badge: ctx.reference ? 'Reference-guided' : 'Structured builder',
        heading: `${subject} experience`,
        body: `A prompt-shaped scaffold for ${subjectLower} with cleaner hierarchy, realistic grouping, and editable components instead of random placeholder blocks.`,
        primary: 'Start Building',
        secondary: 'Explore Layout',
        cards: semantic.cards,
        chart: semantic.chart,
        table: semantic.table,
        rail: semantic.rail,
        stats: semantic.stats,
      };
  }
}

function createBuilderComponentFactory(theme) {
  return (type = 'card', patch = {}) => {
    const defaults = builderComponentDefaults(type);
    const stylePresets = {
      heading: { background: theme.accent, color: '#ffffff', borderRadius: 30, borderColor: theme.accent, fontSize: 38 },
      text: { background: theme.surfaceAlt, color: theme.muted, borderRadius: 20, borderColor: theme.border, fontSize: 16 },
      button: { background: theme.accent, color: '#ffffff', borderRadius: 18, borderColor: theme.accent, fontSize: 18 },
      input: { background: theme.input, color: '#0f172a', borderRadius: 18, borderColor: '#cbd5e1', fontSize: 15 },
      card: { background: theme.surface, color: theme.text, borderRadius: 24, borderColor: theme.border, fontSize: 18 },
      navbar: { background: theme.shell, color: theme.text, borderRadius: 24, borderColor: theme.border, fontSize: 18 },
      badge: { background: theme.accent2, color: '#ffffff', borderRadius: 999, borderColor: theme.accent2, fontSize: 13 },
      image: { background: theme.surfaceAlt, color: theme.text, borderRadius: 24, borderColor: theme.border, fontSize: 16 },
    };
    return sanitizeBuilderComponent({
      ...defaults,
      ...patch,
      style: {
        ...defaults.style,
        ...(stylePresets[type] || stylePresets.card),
        ...(patch.style || {}),
      },
    });
  };
}

function normalizeGeneratedBuilder(builder, ctx) {
  const next = sanitizeBuilderState({
    ...builder,
    prompt: ctx.prompt,
    referenceImage: ctx.reference,
    locks: {},
    selectedId: '',
    lastSavedFile: state.builder.lastSavedFile,
    sharedVersion: state.builder.sharedVersion + 1,
  });
  next.components = next.components.map((component, index) => {
    const width = Math.min(component.w, Math.max(120, next.canvas.width - 24));
    const height = Math.min(component.h, Math.max(48, next.canvas.minHeight - 24));
    return sanitizeBuilderComponent({
      ...component,
      w: width,
      h: height,
      x: Math.max(0, Math.min(component.x, Math.max(0, next.canvas.width - width))),
      y: Math.max(0, Math.min(component.y, Math.max(0, next.canvas.minHeight - height))),
    }, index);
  });
  return next;
}

function createStructuredSectionPlan(ctx) {
  const canvas = createStructuredCanvas(ctx);
  const sections = [...ctx.requestedSections];
  let layout = ctx.layoutVariant || 'marketing-split';
  if (ctx.intent === 'register' || ctx.intent === 'login') {
    if (!sections.length) sections.push('navbar', 'hero', 'form');
    if (ctx.intent === 'register' && !sections.includes('proof')) sections.push('proof');
  } else if (ctx.intent === 'dashboard') {
    if (!sections.length) sections.push('navigation', 'summary', 'stats');
    if ((ctx.modules.chart || ctx.modules.stats || ctx.modules.dense) && !sections.includes('chart')) sections.push('chart');
    if ((ctx.modules.table || ctx.modules.dense) && !sections.includes('table')) sections.push('table');
    if (!sections.includes(ctx.modules.rightRail ? 'right-rail' : 'activity')) sections.push(ctx.modules.rightRail ? 'right-rail' : 'activity');
  } else if (ctx.intent === 'settings') {
    if (!sections.length) sections.push('navigation', 'header', 'profile', 'preferences', 'security', 'actions');
  } else if (ctx.intent === 'pricing') {
    if (!sections.length) sections.push('navbar', 'hero', 'plans', 'comparison', 'cta');
  } else if (ctx.intent === 'contact') {
    if (!sections.length) sections.push('navbar', 'hero', 'form', 'support');
  } else if (ctx.intent === 'portfolio') {
    if (!sections.length) sections.push('navbar', 'hero', 'case-grid', 'proof');
  } else if (ctx.intent === 'ecommerce') {
    if (!sections.length) sections.push('navbar', 'hero', 'merch-grid', 'trust');
  } else if (ctx.intent === 'product') {
    if (!sections.length) sections.push('navbar', 'gallery', 'details', 'support');
  } else if (ctx.modules.mobile || ctx.intent === 'mobile') {
    if (!sections.length) sections.push('badge', 'hero', 'actions', 'cards');
  } else {
    if (!sections.length) sections.push('navbar', 'hero');
    if (ctx.modules.stats && !sections.includes('stats')) sections.push('stats');
    if (ctx.modules.chart && !sections.includes('chart')) sections.push('chart');
    if (ctx.modules.table && !sections.includes('table')) sections.push('table');
    if (!ctx.modules.chart && !ctx.modules.table && !sections.includes('feature-cards')) sections.push('feature-cards');
    if (ctx.modules.footer && !sections.includes('footer')) sections.push('footer');
  }
  return { mode: ctx.reference ? 'Reference-Guided' : 'Structured Builder', intent: ctx.intent, layout, canvas, sections };
}

function buildAuthStructuredBuilder(plan, ctx, theme, copy, make) {
  const { width, minHeight } = plan.canvas;
  const components = [];
  const add = (type, patch) => { const component = make(type, patch); components.push(component); return component; };
  add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Home  Features  Docs` });
  if (plan.layout === 'auth-onboarding') {
    add('badge', { x: 78, y: 146, w: 180, h: 42, text: copy.badge });
    add('heading', { x: 78, y: 210, w: 520, h: 144, text: copy.heading, style: { fontSize: 38 } });
    add('text', { x: 78, y: 378, w: 500, h: 122, text: copy.body });
    add('card', { x: 78, y: 534, w: 470, h: 214, text: `1. Create workspace\n2. Invite team\n3. Set roles`, style: { background: theme.shell, borderColor: theme.border } });
    add('card', { x: width - 560, y: 144, w: 456, h: 612, text: 'Guided onboarding', style: { background: '#f8fafc', color: '#0f172a', borderColor: '#cbd5e1' } });
    add('input', { x: width - 512, y: 236, w: 360, h: 56, text: 'Full name' });
    add('input', { x: width - 512, y: 312, w: 360, h: 56, text: 'Work email' });
    add('input', { x: width - 512, y: 388, w: 360, h: 56, text: 'Workspace name' });
    add('input', { x: width - 512, y: 464, w: 360, h: 56, text: 'Team size' });
    add('button', { x: width - 512, y: 550, w: 220, h: 58, text: copy.primary });
    add('text', { x: width - 512, y: 628, w: 360, h: 56, text: copy.helper, style: { background: '#f8fafc', color: '#334155', borderColor: '#e2e8f0', fontSize: 14 } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'auth-visual-left') {
    add('image', { x: 72, y: 156, w: 548, h: 560, text: `${ctx.subjectLabel} visual`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('badge', { x: width - 480, y: 154, w: 168, h: 42, text: copy.badge });
    add('heading', { x: width - 480, y: 218, w: 360, h: 132, text: copy.heading, style: { fontSize: 34 } });
    add('text', { x: width - 480, y: 370, w: 360, h: 108, text: copy.body });
    add('card', { x: width - 500, y: 500, w: 390, h: 308, text: ctx.intent === 'register' ? 'Create account panel' : 'Secure sign-in panel', style: { background: '#f8fafc', color: '#0f172a', borderColor: '#cbd5e1' } });
    add('input', { x: width - 460, y: 560, w: 310, h: 56, text: ctx.intent === 'register' ? 'Full name' : 'Email address' });
    add('input', { x: width - 460, y: 634, w: 310, h: 56, text: ctx.intent === 'register' ? 'Work email' : 'Password' });
    add('button', { x: width - 460, y: 718, w: 310, h: 58, text: copy.primary });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'auth-mobile' || plan.layout === 'auth-centered') {
    const cardWidth = Math.min(430, width - 48);
    const cardX = Math.round((width - cardWidth) / 2);
    add('badge', { x: cardX, y: 132, w: 168, h: 40, text: copy.badge });
    add('heading', { x: cardX, y: 188, w: cardWidth, h: 132, text: copy.heading, style: { fontSize: 34 } });
    add('text', { x: cardX, y: 338, w: cardWidth, h: 102, text: copy.body });
    add('card', { x: cardX, y: 472, w: cardWidth, h: ctx.intent === 'register' ? 430 : 356, text: ctx.intent === 'register' ? 'Create account flow' : 'Sign in flow' });
    add('input', { x: cardX + 24, y: 540, w: cardWidth - 48, h: 56, text: ctx.intent === 'register' ? 'Full name' : 'Email address' });
    add('input', { x: cardX + 24, y: 614, w: cardWidth - 48, h: 56, text: ctx.intent === 'register' ? 'Work email' : 'Password' });
    if (ctx.intent === 'register') add('input', { x: cardX + 24, y: 688, w: cardWidth - 48, h: 56, text: /workspace|team/.test(ctx.lower) ? 'Workspace name' : 'Password' });
    add('button', { x: cardX + 24, y: ctx.intent === 'register' ? 774 : 688, w: cardWidth - 48, h: 58, text: copy.primary });
    add('text', { x: cardX + 24, y: ctx.intent === 'register' ? 852 : 764, w: cardWidth - 48, h: 54, text: copy.helper, style: { background: theme.canvas, color: theme.muted, borderColor: theme.canvas, fontSize: 14 } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'auth-visual-right') {
    add('badge', { x: 92, y: 150, w: 170, h: 42, text: copy.badge });
    add('heading', { x: 92, y: 214, w: 520, h: 150, text: copy.heading });
    add('text', { x: 92, y: 386, w: 500, h: 120, text: copy.body });
    add('card', { x: 92, y: 540, w: 280, h: 160, text: `${ctx.subjectLabel} proof`, style: { background: theme.shell, borderColor: theme.border } });
    add('image', { x: width - 590, y: 150, w: 490, h: 252, text: `${ctx.subjectLabel} hero visual`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: width - 560, y: 430, w: 430, h: ctx.intent === 'register' ? 388 : 314, text: ctx.intent === 'register' ? 'Create account panel' : 'Sign in panel', style: { background: '#f8fafc', color: '#0f172a', borderColor: '#cbd5e1' } });
    add('input', { x: width - 512, y: 494, w: 334, h: 56, text: ctx.intent === 'register' ? 'Full name' : 'Email address' });
    add('input', { x: width - 512, y: 568, w: 334, h: 56, text: ctx.intent === 'register' ? 'Work email' : 'Password' });
    if (ctx.intent === 'register') add('input', { x: width - 512, y: 642, w: 334, h: 56, text: /workspace|team/.test(ctx.lower) ? 'Workspace name' : 'Password' });
    add('button', { x: width - 512, y: ctx.intent === 'register' ? 726 : 642, w: 334, h: 58, text: copy.primary });
    return { canvas: plan.canvas, components };
  }
  add('badge', { x: 92, y: 150, w: 170, h: 42, text: copy.badge });
  add('heading', { x: 92, y: 214, w: 560, h: 150, text: copy.heading });
  add('text', { x: 92, y: 386, w: 500, h: 120, text: copy.body });
  add('card', { x: 92, y: 540, w: 270, h: 150, text: `${ctx.subjectLabel} ready`, style: { background: theme.shell, borderColor: theme.border } });
  add('card', { x: width - 520, y: 156, w: 420, h: ctx.intent === 'register' ? 540 : 458, text: ctx.intent === 'register' ? 'Account setup panel' : 'Sign in panel', style: { background: '#f8fafc', color: '#0f172a', borderColor: '#cbd5e1' } });
  add('heading', { x: width - 472, y: 198, w: 324, h: 72, text: ctx.intent === 'register' ? 'Create account' : 'Sign in', style: { background: '#ffffff', color: '#0f172a', borderColor: '#e2e8f0', fontSize: 28 } });
  add('input', { x: width - 472, y: 296, w: 324, h: 56, text: ctx.intent === 'register' ? 'Full name' : 'Email address' });
  add('input', { x: width - 472, y: 370, w: 324, h: 56, text: ctx.intent === 'register' ? 'Work email' : 'Password' });
  if (ctx.intent === 'register') add('input', { x: width - 472, y: 444, w: 324, h: 56, text: /workspace|team/.test(ctx.lower) ? 'Workspace name' : 'Password' });
  add('button', { x: width - 472, y: ctx.intent === 'register' ? 528 : 456, w: 324, h: 58, text: copy.primary });
  add('text', { x: width - 472, y: ctx.intent === 'register' ? 614 : 540, w: 324, h: 60, text: copy.helper, style: { background: '#f8fafc', color: '#334155', borderColor: '#e2e8f0', fontSize: 14 } });
  return { canvas: plan.canvas, components };
}

function buildWorkspaceStructuredBuilder(plan, ctx, theme, copy, make) {
  const { width, minHeight } = plan.canvas;
  const components = [];
  const semantic = ctx.semantic || createBuilderSemanticDeck(ctx);
  const add = (type, patch) => { const component = make(type, patch); components.push(component); return component; };
  if (plan.layout === 'settings-shell') {
    add('navbar', { x: 28, y: 20, w: width - 56, h: 72, text: `${copy.nav}  Profile  Security  Billing` });
    add('card', { x: 36, y: 116, w: 290, h: minHeight - 152, text: `Navigation\nProfile\nWorkspace\nPermissions\nNotifications\nBilling`, style: { background: theme.shell, borderColor: theme.border } });
    add('heading', { x: 370, y: 128, w: 520, h: 96, text: copy.heading, style: { fontSize: 34 } });
    add('text', { x: 370, y: 246, w: 560, h: 92, text: copy.body });
    add('card', { x: 370, y: 368, w: 820, h: 176, text: `${ctx.subjectLabel} profile`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 370, y: 566, w: 820, h: 176, text: `Security and access`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 370, y: 764, w: 380, h: 176, text: 'Notifications', style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 810, y: 764, w: 380, h: 176, text: 'Advanced defaults', style: { background: theme.surface, borderColor: theme.border } });
    add('button', { x: 1000, y: 956, w: 190, h: 58, text: copy.primary });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'workspace-board') {
    add('navbar', { x: 28, y: 20, w: width - 56, h: 72, text: `${copy.nav}  Pipeline  Forecast  Accounts  Activity` });
    add('heading', { x: 36, y: 126, w: 560, h: 92, text: copy.heading, style: { fontSize: 34 } });
    add('text', { x: 36, y: 236, w: 520, h: 90, text: copy.body });
    add('card', { x: 36, y: 356, w: 320, h: 560, text: `${semantic.cards?.[0] || 'Backlog'}\n• Discovery\n• Qualification\n• Review`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 378, y: 356, w: 320, h: 560, text: `${semantic.cards?.[1] || 'In Progress'}\n• Owner assigned\n• Waiting on input`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 720, y: 356, w: 320, h: 560, text: `${semantic.cards?.[2] || 'Review'}\n• QA\n• Approval`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 1062, y: 356, w: 320, h: 560, text: `${semantic.cards?.[3] || 'Done'}\n• Ready to ship\n• Recently closed`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'workspace-ops-center') {
    const sidebarW = 228;
    const railW = 278;
    const mainX = 32 + sidebarW + 18;
    const mainW = width - mainX - railW - 42;
    add('card', { x: 28, y: 24, w: sidebarW, h: minHeight - 48, text: `${copy.nav}\nOverview\nCommand\nSignals\nBacklog\nExports`, style: { background: theme.shell, borderColor: theme.border } });
    add('heading', { x: mainX, y: 36, w: 560, h: 90, text: copy.heading, style: { fontSize: 32 } });
    add('badge', { x: mainX, y: 138, w: 176, h: 40, text: copy.badge });
    add('text', { x: mainX, y: 192, w: Math.min(560, mainW - 12), h: 84, text: copy.body });
    const statW = Math.floor((mainW - 28) / 3);
    const statY = 306;
    add('card', { x: mainX, y: statY, w: statW, h: 132, text: semantic.stats?.[0] || `${ctx.subjectLabel} health`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: mainX + statW + 14, y: statY, w: statW, h: 132, text: semantic.stats?.[1] || `${ctx.subjectLabel} velocity`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: mainX + ((statW + 14) * 2), y: statY, w: statW, h: 132, text: semantic.stats?.[2] || `${ctx.subjectLabel} blockers`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: mainX, y: 462, w: Math.floor((mainW - 14) / 2), h: 236, text: semantic.chart || copy.chart, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: mainX + Math.floor((mainW - 14) / 2) + 14, y: 462, w: Math.floor((mainW - 14) / 2), h: 236, text: semantic.cards?.[0] || `${ctx.subjectLabel} detail`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: mainX, y: 720, w: mainW, h: 250, text: semantic.table || copy.table, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: width - railW - 26, y: 126, w: railW, h: 844, text: semantic.rail || copy.rail, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'workspace-table-first') {
    add('navbar', { x: 28, y: 20, w: width - 56, h: 72, text: `${copy.nav}  Records  Filters  Activity` });
    add('heading', { x: 38, y: 128, w: 520, h: 92, text: copy.heading, style: { fontSize: 34 } });
    add('text', { x: 38, y: 238, w: 520, h: 90, text: copy.body });
    add('card', { x: 38, y: 356, w: 980, h: 470, text: semantic.table || copy.table, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 1042, y: 356, w: 340, h: 470, text: semantic.rail || copy.rail, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 38, y: 852, w: 320, h: 130, text: semantic.stats?.[0] || `${ctx.subjectLabel} queue`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 378, y: 852, w: 320, h: 130, text: semantic.stats?.[1] || `${ctx.subjectLabel} review`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 718, y: 852, w: 320, h: 130, text: semantic.stats?.[2] || `${ctx.subjectLabel} SLA`, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'workspace-sidebar') {
    const sidebarW = 236;
    const railW = ctx.modules.rightRail ? 284 : 0;
    const mainX = 32 + sidebarW + 20;
    const mainW = width - mainX - railW - 48;
    add('card', { x: 28, y: 24, w: sidebarW, h: minHeight - 48, text: `${copy.nav}\nOverview\nSignals\nRecords\nAutomations\nExports`, style: { background: theme.shell, borderColor: theme.border } });
    add('heading', { x: mainX, y: 34, w: Math.min(520, mainW - 24), h: 92, text: copy.heading, style: { fontSize: 32 } });
    add('badge', { x: mainX, y: 142, w: 164, h: 40, text: copy.badge });
    add('text', { x: mainX, y: 198, w: Math.min(540, mainW - 20), h: 90, text: copy.body });
    const statY = 316;
    const statW = Math.floor((mainW - 28) / 3);
    add('card', { x: mainX, y: statY, w: statW, h: 138, text: semantic.stats?.[0] || `${ctx.subjectLabel} health`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: mainX + statW + 14, y: statY, w: statW, h: 138, text: semantic.stats?.[1] || `${ctx.subjectLabel} velocity`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: mainX + ((statW + 14) * 2), y: statY, w: statW, h: 138, text: semantic.stats?.[2] || `${ctx.subjectLabel} blockers`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: mainX, y: 478, w: Math.max(420, mainW - (railW ? 0 : 0)), h: 248, text: semantic.chart || copy.chart, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: mainX, y: 748, w: Math.max(420, mainW), h: 236, text: semantic.table || copy.table, style: { background: theme.surface, borderColor: theme.border } });
    if (ctx.modules.rightRail) add('card', { x: width - railW - 28, y: 124, w: railW, h: 860, text: semantic.rail || copy.rail, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  add('navbar', { x: 28, y: 20, w: width - 56, h: 72, text: `${copy.nav}  Overview  Charts  Records  Activity` });
  add('heading', { x: 36, y: 126, w: 460, h: 92, text: copy.heading, style: { fontSize: 34 } });
  add('text', { x: 36, y: 236, w: 460, h: 90, text: copy.body });
  add('card', { x: 36, y: 352, w: 220, h: 140, text: semantic.stats?.[0] || `${ctx.subjectLabel} health`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 274, y: 352, w: 220, h: 140, text: semantic.stats?.[1] || `${ctx.subjectLabel} velocity`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 512, y: 352, w: 220, h: 140, text: semantic.stats?.[2] || `${ctx.subjectLabel} alerts`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 36, y: 522, w: 760, h: 260, text: semantic.chart || copy.chart, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  add('card', { x: 36, y: 806, w: 760, h: 190, text: semantic.table || copy.table, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 826, y: 126, w: width - 862, h: 400, text: semantic.rail || copy.rail, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 826, y: 550, w: width - 862, h: 446, text: 'Tasks and exceptions', style: { background: theme.surface, borderColor: theme.border } });
  return { canvas: plan.canvas, components };
}

function buildPricingStructuredBuilder(plan, ctx, theme, copy, make) {
  const { width } = plan.canvas;
  const components = [];
  const semantic = ctx.semantic || createBuilderSemanticDeck(ctx);
  const add = (type, patch) => { const component = make(type, patch); components.push(component); return component; };
  if (plan.layout === 'pricing-dual') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Plans  FAQ  Contact` });
    add('badge', { x: 596, y: 132, w: 220, h: 42, text: copy.badge });
    add('heading', { x: 338, y: 194, w: 764, h: 122, text: copy.heading, style: { fontSize: 40 } });
    add('text', { x: 420, y: 338, w: 600, h: 90, text: copy.body });
    add('card', { x: 232, y: 492, w: 420, h: 360, text: semantic.cards?.[0] || `${ctx.subjectLabel} Starter`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 788, y: 492, w: 420, h: 360, text: semantic.cards?.[1] || `${ctx.subjectLabel} Studio`, style: { background: theme.shell, borderColor: theme.accent } });
    add('card', { x: 232, y: 876, w: 976, h: 118, text: semantic.comparison || `${ctx.subjectLabel} comparison`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'pricing-comparison') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Overview  Compare  FAQ` });
    add('badge', { x: 92, y: 142, w: 220, h: 42, text: copy.badge });
    add('heading', { x: 92, y: 204, w: 620, h: 122, text: copy.heading, style: { fontSize: 40 } });
    add('text', { x: 92, y: 348, w: 560, h: 90, text: copy.body });
    add('card', { x: 92, y: 484, w: 1240, h: 286, text: semantic.comparison || `${ctx.subjectLabel} feature matrix`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 92, y: 804, w: 380, h: 188, text: semantic.cards?.[0] || `${ctx.subjectLabel} Starter`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 522, y: 804, w: 380, h: 188, text: semantic.cards?.[1] || `${ctx.subjectLabel} Studio`, style: { background: theme.shell, borderColor: theme.accent } });
    add('card', { x: 952, y: 804, w: 380, h: 188, text: semantic.cards?.[2] || `${ctx.subjectLabel} Team`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Overview  Plans  FAQ` });
  add('badge', { x: 596, y: 132, w: 220, h: 42, text: copy.badge });
  add('heading', { x: 332, y: 194, w: 776, h: 122, text: copy.heading, style: { fontSize: 40 } });
  add('text', { x: 420, y: 338, w: 600, h: 90, text: copy.body });
  add('card', { x: 112, y: 480, w: 350, h: 332, text: semantic.cards?.[0] || `${ctx.subjectLabel} Starter`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 545, y: 452, w: 350, h: 360, text: semantic.cards?.[1] || `${ctx.subjectLabel} Studio`, style: { background: theme.shell, borderColor: theme.accent } });
  add('card', { x: 978, y: 480, w: 350, h: 332, text: semantic.cards?.[2] || `${ctx.subjectLabel} Team`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 184, y: 848, w: 1070, h: 142, text: semantic.comparison || `${ctx.subjectLabel} comparison and rollout notes`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  add('button', { x: 620, y: 924, w: 200, h: 58, text: copy.primary });
  return { canvas: plan.canvas, components };
}

function buildPortfolioStructuredBuilder(plan, ctx, theme, copy, make) {
  const { width } = plan.canvas;
  const components = [];
  const semantic = ctx.semantic || createBuilderSemanticDeck(ctx);
  const add = (type, patch) => { const component = make(type, patch); components.push(component); return component; };
  if (plan.layout === 'portfolio-editorial') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Stories  Work  Contact` });
    add('badge', { x: 78, y: 150, w: 164, h: 42, text: copy.badge });
    add('heading', { x: 78, y: 212, w: 560, h: 152, text: copy.heading, style: { fontSize: 40 } });
    add('text', { x: 78, y: 394, w: 500, h: 116, text: copy.body });
    add('card', { x: width - 622, y: 150, w: 520, h: 500, text: semantic.cards?.[0] || `${ctx.subjectLabel} feature story`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 78, y: 690, w: 396, h: 210, text: semantic.cards?.[1] || `${ctx.subjectLabel} process`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 510, y: 690, w: 396, h: 210, text: semantic.cards?.[2] || `${ctx.subjectLabel} outcomes`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 942, y: 690, w: 396, h: 210, text: semantic.cards?.[3] || `${ctx.subjectLabel} contact`, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Case Studies  Services  Contact` });
  add('badge', { x: 78, y: 150, w: 164, h: 42, text: copy.badge });
  add('heading', { x: 78, y: 212, w: 610, h: 152, text: copy.heading, style: { fontSize: 40 } });
  add('text', { x: 78, y: 394, w: 540, h: 116, text: copy.body });
  add('button', { x: 78, y: 546, w: 184, h: 58, text: copy.primary });
  add('card', { x: 760, y: 150, w: 270, h: 210, text: semantic.cards?.[0] || `${ctx.subjectLabel} Case Study 01`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 1060, y: 150, w: 270, h: 210, text: semantic.cards?.[1] || `${ctx.subjectLabel} Case Study 02`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 760, y: 390, w: 570, h: 222, text: semantic.cards?.[2] || `${ctx.subjectLabel} process and outcomes`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  add('card', { x: 78, y: 674, w: 570, h: 220, text: semantic.cards?.[3] || `${ctx.subjectLabel} capabilities`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 688, y: 674, w: 642, h: 220, text: `${ctx.subjectLabel} proof and contact`, style: { background: theme.surface, borderColor: theme.border } });
  return { canvas: plan.canvas, components };
}

function buildCommerceStructuredBuilder(plan, ctx, theme, copy, make) {
  const { width } = plan.canvas;
  const components = [];
  const semantic = ctx.semantic || createBuilderSemanticDeck(ctx);
  const add = (type, patch) => { const component = make(type, patch); components.push(component); return component; };
  if (plan.layout === 'catalog-grid') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  New  Categories  Cart` });
    add('heading', { x: 72, y: 146, w: 620, h: 122, text: copy.heading, style: { fontSize: 40 } });
    add('text', { x: 72, y: 294, w: 520, h: 98, text: copy.body });
    add('card', { x: 72, y: 438, w: 286, h: 212, text: semantic.cards?.[0] || `${ctx.subjectLabel} collection`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 390, y: 438, w: 286, h: 212, text: semantic.cards?.[1] || `${ctx.subjectLabel} category`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 708, y: 438, w: 286, h: 212, text: semantic.cards?.[2] || `${ctx.subjectLabel} drop`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 1026, y: 438, w: 286, h: 212, text: semantic.cards?.[3] || `${ctx.subjectLabel} proof`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 72, y: 684, w: 1240, h: 220, text: semantic.chart || `${ctx.subjectLabel} merchandising strip`, style: { background: theme.shell, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  New  Collections  Cart` });
  add('badge', { x: 72, y: 148, w: 170, h: 42, text: copy.badge });
  add('heading', { x: 72, y: 212, w: 612, h: 152, text: copy.heading, style: { fontSize: 40 } });
  add('text', { x: 72, y: 392, w: 530, h: 112, text: copy.body });
  add('button', { x: 72, y: 530, w: 184, h: 58, text: copy.primary });
  add('image', { x: width - 560, y: 152, w: 460, h: 300, text: `${ctx.subjectLabel} hero image`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  add('card', { x: 92, y: 646, w: 286, h: 182, text: semantic.cards?.[0] || `${ctx.subjectLabel} product card`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 410, y: 646, w: 286, h: 182, text: semantic.cards?.[1] || `${ctx.subjectLabel} bundle card`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 728, y: 646, w: 286, h: 182, text: semantic.cards?.[2] || `${ctx.subjectLabel} bestseller`, style: { background: theme.surface, borderColor: theme.border } });
  add('card', { x: 1046, y: 646, w: 286, h: 182, text: semantic.cards?.[3] || `${ctx.subjectLabel} shipping and trust`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  return { canvas: plan.canvas, components };
}

function buildProductStructuredBuilder(plan, ctx, theme, copy, make) {
  const { width } = plan.canvas;
  const components = [];
  const semantic = ctx.semantic || createBuilderSemanticDeck(ctx);
  const add = (type, patch) => { const component = make(type, patch); components.push(component); return component; };
  if (plan.layout === 'product-review-heavy') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Details  Specs  Reviews` });
    add('image', { x: 92, y: 154, w: 460, h: 420, text: `${ctx.subjectLabel} gallery`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('heading', { x: 602, y: 172, w: 620, h: 118, text: copy.heading, style: { fontSize: 38 } });
    add('text', { x: 602, y: 316, w: 520, h: 110, text: copy.body });
    add('button', { x: 602, y: 454, w: 240, h: 58, text: copy.primary });
    add('card', { x: 92, y: 612, w: 1240, h: 160, text: semantic.table || `${ctx.subjectLabel} specs`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 92, y: 802, w: 606, h: 184, text: semantic.chart || `${ctx.subjectLabel} comparison`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 726, y: 802, w: 606, h: 184, text: semantic.rail || `${ctx.subjectLabel} reviews`, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Details  Specs  Reviews` });
  add('image', { x: 92, y: 154, w: 540, h: 518, text: `${ctx.subjectLabel} gallery`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  add('badge', { x: 700, y: 164, w: 148, h: 42, text: copy.badge });
  add('heading', { x: 700, y: 228, w: 560, h: 126, text: copy.heading, style: { fontSize: 38 } });
  add('text', { x: 700, y: 382, w: 520, h: 120, text: copy.body });
  add('card', { x: 700, y: 532, w: 250, h: 130, text: `${ctx.subjectLabel} price`, style: { background: theme.surface, borderColor: theme.border } });
  add('button', { x: 980, y: 566, w: 240, h: 58, text: copy.primary });
  add('card', { x: 700, y: 694, w: 520, h: 180, text: semantic.table || `${ctx.subjectLabel} specs and proof`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  return { canvas: plan.canvas, components };
}

function buildContactStructuredBuilder(plan, ctx, theme, copy, make) {
  const { width } = plan.canvas;
  const components = [];
  const semantic = ctx.semantic || createBuilderSemanticDeck(ctx);
  const add = (type, patch) => { const component = make(type, patch); components.push(component); return component; };
  if (plan.layout === 'contact-support-center') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Help Center  Support  Contact` });
    add('badge', { x: Math.round((width - 160) / 2), y: 146, w: 160, h: 42, text: copy.badge });
    add('heading', { x: Math.round((width - 760) / 2), y: 208, w: 760, h: 132, text: copy.heading, style: { fontSize: 40 } });
    add('text', { x: Math.round((width - 620) / 2), y: 362, w: 620, h: 104, text: copy.body });
    add('card', { x: 184, y: 520, w: 328, h: 220, text: semantic.cards?.[0] || `${ctx.subjectLabel} live support`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 556, y: 520, w: 328, h: 220, text: semantic.cards?.[1] || `${ctx.subjectLabel} response SLA`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 928, y: 520, w: 328, h: 220, text: semantic.cards?.[2] || `${ctx.subjectLabel} routing`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 324, y: 772, w: 792, h: 218, text: `${ctx.subjectLabel} support form`, style: { background: '#f8fafc', color: '#0f172a', borderColor: '#cbd5e1' } });
    return { canvas: plan.canvas, components };
  }
  add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Services  Contact  Support` });
  add('badge', { x: 92, y: 162, w: 160, h: 42, text: copy.badge });
  add('heading', { x: 92, y: 224, w: 560, h: 138, text: copy.heading, style: { fontSize: 38 } });
  add('text', { x: 92, y: 392, w: 500, h: 112, text: copy.body });
  add('card', { x: width - 560, y: 154, w: 456, h: 524, text: `${ctx.subjectLabel} contact form`, style: { background: '#f8fafc', color: '#0f172a', borderColor: '#cbd5e1' } });
  add('input', { x: width - 512, y: 220, w: 360, h: 56, text: 'Name' });
  add('input', { x: width - 512, y: 296, w: 360, h: 56, text: 'Email' });
  add('input', { x: width - 512, y: 372, w: 360, h: 116, text: 'Project goals' });
  add('button', { x: width - 512, y: 524, w: 190, h: 58, text: copy.primary });
  add('card', { x: 92, y: 566, w: 460, h: 170, text: semantic.cards?.[0] || `${ctx.subjectLabel} contact details`, style: { background: theme.surface, borderColor: theme.border } });
  return { canvas: plan.canvas, components };
}

function buildLandingStructuredBuilder(plan, ctx, theme, copy, make) {
  const { width, minHeight } = plan.canvas;
  const components = [];
  const semantic = ctx.semantic || createBuilderSemanticDeck(ctx);
  const add = (type, patch) => { const component = make(type, patch); components.push(component); return component; };
  if (plan.layout === 'mobile-stack') {
    add('badge', { x: 24, y: 28, w: 154, h: 40, text: copy.badge });
    add('heading', { x: 24, y: 88, w: width - 48, h: 138, text: copy.heading, style: { fontSize: 30 } });
    add('text', { x: 24, y: 248, w: width - 48, h: 116, text: copy.body });
    add('button', { x: 24, y: 386, w: width - 48, h: 58, text: copy.primary });
    add('card', { x: 24, y: 474, w: width - 48, h: 180, text: `${ctx.subjectLabel} summary`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 24, y: 680, w: width - 48, h: 220, text: ctx.modules.chart ? `${ctx.subjectLabel} chart` : `${ctx.subjectLabel} feature card`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 24, y: 926, w: width - 48, h: 220, text: ctx.modules.table ? `${ctx.subjectLabel} table` : `${ctx.subjectLabel} secondary card`, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'marketing-centered' || plan.layout === 'marketing-hero-stack') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Features  Pricing  Contact` });
    add('badge', { x: Math.round((width - 176) / 2), y: 138, w: 176, h: 42, text: copy.badge });
    add('heading', { x: Math.round((width - 820) / 2), y: 204, w: 820, h: 148, text: copy.heading, style: { fontSize: 42 } });
    add('text', { x: Math.round((width - 620) / 2), y: 372, w: 620, h: 104, text: copy.body });
    add('button', { x: Math.round((width - 392) / 2), y: 504, w: 188, h: 58, text: copy.primary });
    add('button', { x: Math.round((width - 392) / 2) + 204, y: 504, w: 188, h: 58, text: copy.secondary || 'Explore Layout', style: { background: theme.shell, borderColor: theme.border } });
    add(ctx.reference ? 'image' : 'card', { x: 144, y: 614, w: width - 288, h: 248, text: ctx.reference ? `${ctx.reference.name || 'Reference'} composition` : semantic.cards?.[0] || `${ctx.subjectLabel} showcase`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 144, y: 892, w: 360, h: 172, text: semantic.cards?.[1] || `${ctx.subjectLabel} proof`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: Math.round((width - 320) / 2), y: 892, w: 320, h: 172, text: semantic.cards?.[2] || `${ctx.subjectLabel} collaboration`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: width - 504, y: 892, w: 360, h: 172, text: semantic.cards?.[3] || `${ctx.subjectLabel} rollout`, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'center-card') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Overview  Details` });
    add('card', { x: Math.round((width - 760) / 2), y: 146, w: 760, h: 560, text: `${ctx.subjectLabel} canvas`, style: { background: theme.surface, borderColor: theme.border } });
    add('badge', { x: Math.round((width - 760) / 2) + 40, y: 188, w: 172, h: 42, text: copy.badge });
    add('heading', { x: Math.round((width - 760) / 2) + 40, y: 252, w: 520, h: 130, text: copy.heading, style: { fontSize: 38 } });
    add('text', { x: Math.round((width - 760) / 2) + 40, y: 400, w: 460, h: 108, text: copy.body });
    add('button', { x: Math.round((width - 760) / 2) + 40, y: 530, w: 190, h: 58, text: copy.primary });
    add('card', { x: Math.round((width - 760) / 2) + 420, y: 252, w: 300, h: 270, text: `${ctx.subjectLabel} proof`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'marketing-editorial') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Stories  Process  Contact` });
    add('badge', { x: 72, y: 150, w: 176, h: 42, text: copy.badge });
    add('heading', { x: 72, y: 214, w: 540, h: 190, text: copy.heading, style: { fontSize: 42 } });
    add('text', { x: 72, y: 428, w: 470, h: 126, text: copy.body });
    add('card', { x: width - 610, y: 154, w: 510, h: 520, text: semantic.cards?.[0] || `${ctx.subjectLabel} story panel`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 72, y: 612, w: 396, h: 246, text: semantic.cards?.[1] || `${ctx.subjectLabel} process`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 494, y: 612, w: 396, h: 246, text: semantic.cards?.[2] || `${ctx.subjectLabel} outcomes`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 916, y: 612, w: 396, h: 246, text: semantic.cards?.[3] || `${ctx.subjectLabel} proof`, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'marketing-form-split') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Features  Contact  Pricing` });
    add('badge', { x: 72, y: 150, w: 170, h: 42, text: copy.badge });
    add('heading', { x: 72, y: 214, w: 520, h: 152, text: copy.heading, style: { fontSize: 40 } });
    add('text', { x: 72, y: 394, w: 500, h: 116, text: copy.body });
    add('card', { x: width - 520, y: 158, w: 420, h: 480, text: `${ctx.subjectLabel} lead form`, style: { background: '#f8fafc', color: '#0f172a', borderColor: '#cbd5e1' } });
    add('input', { x: width - 472, y: 240, w: 324, h: 56, text: 'Name' });
    add('input', { x: width - 472, y: 314, w: 324, h: 56, text: 'Work email' });
    add('input', { x: width - 472, y: 388, w: 324, h: 112, text: 'What are you building?' });
    add('button', { x: width - 472, y: 524, w: 220, h: 58, text: copy.primary });
    add('card', { x: 72, y: 620, w: 300, h: 186, text: semantic.cards?.[0] || `${ctx.subjectLabel} feature set`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 404, y: 620, w: 300, h: 186, text: semantic.cards?.[1] || `${ctx.subjectLabel} proof`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 736, y: 620, w: 300, h: 186, text: semantic.cards?.[2] || `${ctx.subjectLabel} rollout`, style: { background: theme.surface, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  if (plan.layout === 'marketing-proof-grid') {
    add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Features  Proof  Contact` });
    add('badge', { x: 72, y: 150, w: 176, h: 42, text: copy.badge });
    add('heading', { x: 72, y: 214, w: 620, h: 148, text: copy.heading, style: { fontSize: 40 } });
    add('text', { x: 72, y: 390, w: 540, h: 112, text: copy.body });
    add('button', { x: 72, y: 528, w: 188, h: 58, text: copy.primary });
    add('card', { x: 72, y: 636, w: 300, h: 190, text: semantic.cards?.[0] || `${ctx.subjectLabel} overview`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 404, y: 636, w: 300, h: 190, text: semantic.cards?.[1] || `${ctx.subjectLabel} collaboration`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 736, y: 636, w: 300, h: 190, text: semantic.cards?.[2] || `${ctx.subjectLabel} rollout`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 1068, y: 636, w: 300, h: 190, text: semantic.cards?.[3] || `${ctx.subjectLabel} proof`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 72, y: 858, w: width - 144, h: 144, text: semantic.chart || `${ctx.subjectLabel} adoption proof`, style: { background: theme.shell, borderColor: theme.border } });
    return { canvas: plan.canvas, components };
  }
  add('navbar', { x: 36, y: 24, w: width - 72, h: 72, text: `${copy.nav}  Features  Docs  Contact` });
  add('badge', { x: 72, y: 150, w: 170, h: 42, text: copy.badge });
  add('heading', { x: 72, y: 212, w: 620, h: 160, text: copy.heading, style: { fontSize: 40 } });
  add('text', { x: 72, y: 396, w: 540, h: 116, text: copy.body });
  add('button', { x: 72, y: 540, w: 188, h: 58, text: copy.primary });
  add('button', { x: 278, y: 540, w: 188, h: 58, text: copy.secondary || 'Explore Layout', style: { background: theme.shell, borderColor: theme.border } });
  add(ctx.modules.gallery || ctx.reference ? 'image' : 'card', { x: width - 522, y: 158, w: 420, h: 312, text: ctx.reference ? `${ctx.reference.name || 'Reference'} composition` : `${ctx.subjectLabel} visual`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  if (ctx.modules.chart) add('card', { x: 72, y: 660, w: 636, h: 230, text: semantic.chart || `${ctx.subjectLabel} chart area`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
  else add('card', { x: 72, y: 660, w: 300, h: 190, text: semantic.cards?.[0] || `${ctx.subjectLabel} feature set`, style: { background: theme.surface, borderColor: theme.border } });
  if (ctx.modules.table) add('card', { x: 736, y: 660, w: 632, h: 230, text: semantic.table || `${ctx.subjectLabel} structured table`, style: { background: theme.surface, borderColor: theme.border } });
  else {
    add('card', { x: 404, y: 660, w: 300, h: 190, text: semantic.cards?.[1] || `${ctx.subjectLabel} collaboration`, style: { background: theme.surface, borderColor: theme.border } });
    add('card', { x: 736, y: 660, w: 300, h: 190, text: semantic.cards?.[2] || `${ctx.subjectLabel} rollout`, style: { background: theme.surfaceAlt, borderColor: theme.border } });
    add('card', { x: 1068, y: 660, w: 300, h: 190, text: semantic.cards?.[3] || `${ctx.subjectLabel} proof`, style: { background: theme.surface, borderColor: theme.border } });
  }
  if (ctx.modules.footer) add('card', { x: 72, y: minHeight - 176, w: width - 144, h: 120, text: `${ctx.subjectLabel} footer and next steps`, style: { background: theme.shell, borderColor: theme.border } });
  return { canvas: plan.canvas, components };
}

function buildStructuredBuilderFromContext(ctx) {
  const plan = createStructuredSectionPlan(ctx);
  const theme = createBuilderThemeFromContext(ctx);
  const copy = createBuilderCopyDeck(ctx);
  const make = createBuilderComponentFactory(theme);
  let builder;
  if (ctx.intent === 'register' || ctx.intent === 'login') builder = buildAuthStructuredBuilder(plan, ctx, theme, copy, make);
  else if (ctx.intent === 'dashboard' || ctx.intent === 'settings') builder = buildWorkspaceStructuredBuilder(plan, ctx, theme, copy, make);
  else if (ctx.intent === 'pricing') builder = buildPricingStructuredBuilder(plan, ctx, theme, copy, make);
  else if (ctx.intent === 'portfolio') builder = buildPortfolioStructuredBuilder(plan, ctx, theme, copy, make);
  else if (ctx.intent === 'ecommerce') builder = buildCommerceStructuredBuilder(plan, ctx, theme, copy, make);
  else if (ctx.intent === 'product') builder = buildProductStructuredBuilder(plan, ctx, theme, copy, make);
  else if (ctx.intent === 'contact') builder = buildContactStructuredBuilder(plan, ctx, theme, copy, make);
  else builder = buildLandingStructuredBuilder(plan, ctx, theme, copy, make);
  return {
    builder: normalizeGeneratedBuilder({
      prompt: ctx.prompt,
      canvas: { ...plan.canvas, background: theme.canvas },
      components: builder.components,
    }, ctx),
    plan,
    theme,
  };
}

function createBuilderPrompt(userPrompt = '', options = {}) {
  const requestedReference = Object.prototype.hasOwnProperty.call(options, 'reference') ? options.reference : state.builder.referenceImage;
  const ctx = createBuilderGenerationContext(userPrompt, { reference: requestedReference });
  const starter = buildStructuredBuilderFromContext(ctx);
  const reference = ctx.reference;
  const referenceNote = reference
    ? `Reference cues: ${JSON.stringify({
      name: reference.name || 'reference image',
      size: `${reference.width}x${reference.height}`,
      palette: reference.palette || [],
      analysis: reference.analysis || {},
    })}`
    : 'No reference image metadata provided.';
  const plannerNote = JSON.stringify({
    intent: ctx.intent,
    subject: ctx.subjectLabel,
    domain: ctx.domain,
    tone: ctx.tone,
    modules: ctx.modules,
    mode: ctx.mode,
    layout: starter.plan.layout,
    sections: starter.plan.sections,
    canvas: starter.builder.canvas,
  });
  const starterSkeleton = JSON.stringify({
    canvas: starter.builder.canvas,
    components: starter.builder.components.map((component) => ({
      type: component.type,
      text: component.text,
      x: component.x,
      y: component.y,
      w: component.w,
      h: component.h,
      style: component.style,
    })),
  });
  return `You are refining a JSON layout for a collaborative drag-and-drop UI builder.
Return ONLY valid JSON. No markdown. No prose.

Prompt: ${userPrompt}
${referenceNote}

Planner summary:
${plannerNote}

Starter skeleton from the local structured planner:
${starterSkeleton}

JSON schema:
{
  "canvas": { "width": 1440, "minHeight": 900, "background": "#0f172a" },
  "components": [
    {
      "type": "heading|text|button|input|card|navbar|badge|image",
      "text": "visible label",
      "x": 40,
      "y": 40,
      "w": 240,
      "h": 100,
      "style": { "background": "#111827", "color": "#f8fafc", "borderRadius": 18, "fontSize": 18, "borderColor": "#334155" }
    }
  ]
}

Rules:
- Preserve the planner's structure unless the prompt clearly demands a better arrangement.
- Do not ignore the prompt by merely renaming a canned template.
- Make layout, hierarchy, and grouping fit the actual intent.
- Keep components inside the canvas.
- Use 8 to 18 components.
- Use only supported component types.
- Prefer realistic spacing, readable text, and strong section structure.
- Use only hex colors.
- Return valid JSON only.
`;
}

function createReferenceGuidedBuilder(userPrompt = '') {
  const ref = state.builder.referenceImage;
  if (!ref?.dataUrl) return null;
  const prompt = String(userPrompt || state.builder.prompt || ref.name || '').trim();
  const ctx = createBuilderGenerationContext(prompt || 'reference guided ui', { reference: ref, preferReferenceIntent: true });
  return buildStructuredBuilderFromContext(ctx);
}

function generateBuilderFromReference() {
  const ref = state.builder.referenceImage;
  if (!ref?.dataUrl) {
    showToast('Upload or capture a shared reference image first.', 'warn', 1800);
    return;
  }
  const prompt = String(el.builderPrompt?.value || ref.name || 'reference guided ui').trim();
  state.builder.prompt = prompt;
  persistState();
  if (el.builderPrompt) el.builderPrompt.value = prompt;
  const structured = createReferenceGuidedBuilder(prompt);
  if (!structured?.builder) return;
  terminalSection('Reference Builder', 'accent');
  terminalLine(`Reference-Guided mode planned a shared scaffold from ${ref.name || 'reference image'}.`, 'success');
  terminalLine(`Layout cues used: ${[ref.analysis?.layoutHint, ref.analysis?.focusRegion, ref.analysis?.hasSidebar ? 'sidebar-shell' : '', ref.analysis?.hasTopBar ? 'top-bar' : '', ref.analysis?.density || ''].filter(Boolean).join(', ')}.`, 'info');
  terminalLine('This is a similar editable scaffold from structure cues and prompt intent, not a pixel-perfect clone.', 'info');
  if (el.builderAgentNote) {
    el.builderAgentNote.textContent = 'Reference-Guided mode used shared image structure cues plus prompt intent to build an editable scaffold for collaborative refinement.';
  }
  requestBuilderAction({ kind: 'replace_all', builder: structured.builder });
  state.ui.builderCanvasPreset = inferBuilderCanvasPreset(structured.builder.canvas.width);
  state.ui.builderReferenceVisible = true;
  state.ui.builderReferenceExpanded = false;
  requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
  showToast('Reference-guided editable UI generated.', 'success', 1900);
}

function createFallbackBuilderFromPrompt(userPrompt = '', reason = '', options = {}) {
  const reference = Object.prototype.hasOwnProperty.call(options, 'reference') ? options.reference : null;
  const ctx = createBuilderGenerationContext(userPrompt, { reference });
  const structured = buildStructuredBuilderFromContext(ctx);
  if (reason) terminalLine(`Used deterministic structured planner fallback: ${reason}`, 'warn');
  return structured.builder;
}

async function generateBuilderWithAgent() {
  const prompt = String(el.builderPrompt?.value || state.builder.prompt || '').trim();
  if (!prompt) {
    showToast('Write a builder prompt first.', 'warn', 1700);
    return;
  }
  state.builder.prompt = prompt;
  persistState();
  terminalSection('Builder Agent', 'accent');
  const ctx = createBuilderGenerationContext(prompt, { reference: null });
  const structured = buildStructuredBuilderFromContext(ctx);
  if (!state.ai.ready || ctx.reference || ctx.complexityScore < 6) {
    requestBuilderAction({ kind: 'replace_all', builder: structured.builder });
    state.ui.builderCanvasPreset = inferBuilderCanvasPreset(structured.builder.canvas.width);
    requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
    terminalLine(`${ctx.mode}: planned sections ${structured.plan.sections.join(', ')} for a more prompt-driven builder layout.`, 'success');
    if (el.builderAgentNote) {
      el.builderAgentNote.textContent = `${ctx.mode} used intent analysis, layout variants, section planning, and builder composition${ctx.reference ? ' with shared reference structure cues' : ''}. Templates are now fallback-only, not the main generation path.`;
    }
    showToast(`${ctx.mode} generated an editable layout.`, 'success', 1900);
    return;
  }
  terminalLine('AI Refine mode: starting from the structured planner, then asking the local model to deepen the layout.', 'accent');
  showToast('Builder agent is refining the structured layout...', 'info', 1500);
  try {
    let reply = '';
    await streamModel([{ role: 'user', content: createBuilderPrompt(prompt, { reference: null }) }], (chunk) => { reply += chunk; });
    const parsed = parseJsonFromModel(reply);
    const builder = normalizeGeneratedBuilder({
      ...parsed,
      prompt,
      referenceImage: state.builder.referenceImage,
      locks: {},
      lastSavedFile: state.builder.lastSavedFile,
      sharedVersion: state.builder.sharedVersion + 1,
    }, ctx);
    if (builder.components.length < 4) throw new Error('Model returned too few usable builder components.');
    requestBuilderAction({ kind: 'replace_all', builder });
    state.ui.builderCanvasPreset = inferBuilderCanvasPreset(builder.canvas.width);
    requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
    terminalLine('AI Refine mode generated a prompt-driven layout on top of the structured planner.', 'success');
    if (el.builderAgentNote) {
      el.builderAgentNote.textContent = 'AI Refine mode used the local model to improve the locally planned layout while keeping the output editable, synchronized, and exportable.';
    }
    showToast('Builder agent generated a synchronized layout.', 'success', 1900);
  } catch (error) {
    const message = error?.message || 'Builder generation failed.';
    requestBuilderAction({ kind: 'replace_all', builder: structured.builder });
    state.ui.builderCanvasPreset = inferBuilderCanvasPreset(structured.builder.canvas.width);
    requestAnimationFrame(() => fitBuilderCanvasToViewport({ persist: true }));
    terminalLine(`Structured Builder mode used after AI Refine fallback: ${message}`, 'warn');
    if (el.builderAgentNote) {
      el.builderAgentNote.textContent = 'Structured Builder mode was kept after AI Refine failed. The result remains editable, synchronized, and driven by the prompt plus local planning.';
    }
    showToast('Structured builder layout generated after AI fallback.', 'warn', 2200);
  }
}

async function initOfflineBundle() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    terminalLine('Offline app shell cache is ready. Model weights still need their own first-time WebLLM cache warmup.', 'success');
  } catch (error) {
    console.warn('Service worker registration failed:', error?.message || error);
    terminalLine('Offline app shell cache could not be registered in this browser session.', 'warn');
  }
}

function bindConnectivityStatus() {
  const render = (initial = false) => {
    if (!navigator.onLine) {
      setModelHelp('Offline mode: code editing, builder layout, saved project files, voice input, shared reference display, Fast Template, Structured Builder, and Reference-Guided generation can work. AI Refine works only if the local model was loaded and cached earlier.', 'error');
      if (!initial) showToast('Offline mode active. Cached app features remain available.', 'warn', 2200);
      return;
    }
    setModelHelp('Online: Fast Template is instant, Structured Builder is prompt-driven, Reference-Guided uses shared image cues, and AI Refine becomes available after WebLLM cache warmup.', 'info');
    if (!initial) showToast('Back online. You can warm model caches or sync rooms again.', 'success', 2200);
  };
  window.addEventListener('online', () => render(false));
  window.addEventListener('offline', () => render(false));
  render(true);
}

async function fetchLanInfo() {
  try {
    const response = await fetch('/api/lan-info');
    if (!response.ok) return;
    state.lanInfo = await response.json();
    const secureUrl = state.lanInfo?.peerHttpsUrls?.[0] || state.lanInfo?.localHttps || '';
    if (window.isSecureContext) {
      terminalLine(`Secure origin ready: ${location.origin}`, 'success');
    } else if (secureUrl) {
      terminalLine(`For peer-side WebLLM on hotspot/LAN, open the secure URL: ${secureUrl}`, 'warn');
    }
  } catch (_error) {}
}

async function boot() {
  loadPersistedState();
  ensureFoldersFromFiles();
  populateModelOptions();
  renderFiles();
  renderBuilderWorkspace();
  renderContextPreview();
  renderDashboard();
  renderChatMessages();
  updateStatusPills();
  setWorkspaceMode(state.ui.workspaceMode || 'code', { silent: true });
  bindEvents();
  window.addEventListener('resize', debounce(() => { if (state.ui.workspaceMode === 'builder') applyBuilderViewport(); }, 120));
  initVoicePrompt();
  refreshAiVoiceToggle();
  setAutoDebugButtonState();
  setForceFileContextUi();
  updateChatContextHint();
  updateFreshChatNote();
  await initOfflineBundle();
  await fetchLanInfo();
  warmModelLoadingPath();
  bindConnectivityStatus();
  await mountEditor();
  connectSocket();
  terminalLine('SouthStack Distributed Agentic ready.', 'success');
}

boot();
