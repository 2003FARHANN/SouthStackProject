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
        const hit = bucket.get(key);
        return toResponse(hit);
      },
      async put(request, response) {
        const key = typeof request === 'string' ? request : request?.url || String(request || '');
        bucket.set(key, response?.clone ? response.clone() : response);
      },
      async delete(request) {
        const key = typeof request === 'string' ? request : request?.url || String(request || '');
        return bucket.delete(key);
      },
      async keys() {
        return [...bucket.keys()];
      },
    };
  };
  return {
    async open(name) { return getStore(name); },
    async has(name) { return stores.has(name); },
    async delete(name) { return stores.delete(name); },
    async keys() { return [...stores.keys()]; },
    async match(request) {
      for (const name of stores.keys()) {
        const hit = await getStore(name).match(request);
        if (hit) return hit;
      }
      return undefined;
    },
  };
}

function ensureCompatWorkerApis(scope = self) {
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
      const hex = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    };
  }
  if (!scope.caches) {
    scope.caches = createCompatCaches();
  }
}

ensureCompatWorkerApis(self);

let handlerPromise = null;

async function getHandler() {
  if (!handlerPromise) {
    handlerPromise = import('/vendor/web-llm/index.js')
      .then(({ WebWorkerMLCEngineHandler }) => new WebWorkerMLCEngineHandler())
      .catch((error) => {
        handlerPromise = null;
        throw error;
      });
  }
  return handlerPromise;
}

self.onmessage = async (event) => {
  try {
    const handler = await getHandler();
    handler.onmessage(event);
  } catch (error) {
    self.postMessage({
      kind: 'error',
      error: error?.message || String(error || 'Worker initialization failed.'),
    });
  }
};
