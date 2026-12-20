const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

const MEDIA_SCHEME = 'vinyl-media';
const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Access-Control-Allow-Origin': '*'
};

function registerMediaScheme(protocol) {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true
      }
    }
  ]);
}

function normalizePathForCompare(p, isWin = process.platform === 'win32') {
  const resolved = path.resolve(p);
  return isWin ? resolved.toLowerCase() : resolved;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.mp4':
    case '.m4v':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.mov':
      return 'video/quicktime';
    case '.mkv':
      return 'video/x-matroska';
    case '.avi':
      return 'video/x-msvideo';
    default:
      return 'application/octet-stream';
  }
}

function parseByteRange(rangeHeader, fileSize) {
  if (!rangeHeader || typeof rangeHeader !== 'string') return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return { invalid: true };

  const startStr = match[1];
  const endStr = match[2];
  if (!startStr && !endStr) return { invalid: true };

  if (fileSize <= 0) return { invalid: true };

  let start;
  let end;

  if (startStr === '') {
    // Suffix range: bytes=-N
    const suffixLen = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) return { invalid: true };
    start = Math.max(0, fileSize - suffixLen);
    end = fileSize - 1;
  } else {
    start = Number.parseInt(startStr, 10);
    if (!Number.isFinite(start) || start < 0 || start >= fileSize) return { invalid: true };
    if (endStr === '') {
      end = fileSize - 1;
    } else {
      end = Number.parseInt(endStr, 10);
      if (!Number.isFinite(end) || end < start) return { invalid: true };
      end = Math.min(end, fileSize - 1);
    }
  }

  return { start, end };
}

function createSafeWebStream(filePath, opts, signal, fsModule = fs) {
  const nodeStream = fsModule.createReadStream(filePath, opts);
  nodeStream.on('error', () => {
    try {
      nodeStream.destroy();
    } catch {}
  });
  if (signal) {
    const onAbort = () => {
      try {
        nodeStream.destroy();
      } catch {}
    };
    if (signal.aborted) {
      onAbort();
    } else {
      signal.addEventListener('abort', onAbort, { once: true });
      nodeStream.once('close', () => {
        try {
          signal.removeEventListener('abort', onAbort);
        } catch {}
      });
    }
  }
  return Readable.toWeb(nodeStream);
}

function createMediaProtocolHandler({
  getActiveVideoPath,
  isWin = process.platform === 'win32',
  fsModule = fs
}) {
  return async (request) => {
    try {
      const method = (request.method || 'GET').toUpperCase();
      if (method !== 'GET' && method !== 'HEAD') {
        return new Response('Method not allowed', { status: 405, headers: BASE_HEADERS });
      }
      const isHead = method === 'HEAD';

      const url = new URL(request.url);
      const requestedPath = url.searchParams.get('path');
      const activeVideoPath = typeof getActiveVideoPath === 'function' ? getActiveVideoPath() : null;

      if (!requestedPath || !activeVideoPath || typeof activeVideoPath !== 'string') {
        return new Response(isHead ? null : 'Forbidden', { status: 403, headers: BASE_HEADERS });
      }

      if (
        normalizePathForCompare(requestedPath, isWin) !==
        normalizePathForCompare(activeVideoPath, isWin)
      ) {
        return new Response(isHead ? null : 'Forbidden', { status: 403, headers: BASE_HEADERS });
      }

      let stat;
      try {
        stat = await fsModule.promises.stat(activeVideoPath);
      } catch {
        return new Response(isHead ? null : 'Not found', { status: 404, headers: BASE_HEADERS });
      }

      if (!stat.isFile()) {
        return new Response(isHead ? null : 'Not found', { status: 404, headers: BASE_HEADERS });
      }

      const fileSize = stat.size;
      const mimeType = getMimeType(activeVideoPath);
      const rangeHeader = request.headers.get('range');

      if (rangeHeader) {
        const parsed = parseByteRange(rangeHeader, fileSize);
        if (!parsed || parsed.invalid) {
          return new Response(isHead ? null : 'Range not satisfiable', {
            status: 416,
            headers: {
              ...BASE_HEADERS,
              'Content-Range': `bytes */${fileSize}`
            }
          });
        }

        const { start, end } = parsed;
        const chunkSize = end - start + 1;
        const headers = {
          ...BASE_HEADERS,
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunkSize),
          'Content-Type': mimeType
        };
        if (isHead) {
          return new Response(null, { status: 206, headers });
        }
        return new Response(
          createSafeWebStream(activeVideoPath, { start, end }, request.signal, fsModule),
          { status: 206, headers }
        );
      }

      const headers = {
        ...BASE_HEADERS,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(fileSize),
        'Content-Type': mimeType
      };
      if (isHead || fileSize === 0) {
        return new Response(null, { status: 200, headers });
      }

      return new Response(
        createSafeWebStream(activeVideoPath, undefined, request.signal, fsModule),
        { status: 200, headers }
      );
    } catch {
      return new Response('Internal error', { status: 500, headers: BASE_HEADERS });
    }
  };
}

function registerMediaProtocol({ protocol, getActiveVideoPath, isWin = process.platform === 'win32' }) {
  const handler = createMediaProtocolHandler({ getActiveVideoPath, isWin });
  protocol.handle(MEDIA_SCHEME, handler);
  return handler;
}

module.exports = {
  MEDIA_SCHEME,
  registerMediaScheme,
  normalizePathForCompare,
  getMimeType,
  parseByteRange,
  createMediaProtocolHandler,
  registerMediaProtocol
};
