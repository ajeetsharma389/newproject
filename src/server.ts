import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express, {Request, Response} from 'express';
import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import {join} from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

app.set('trust proxy', 1);
app.use(express.json({limit: '16kb'}));

// --- Server-side Admin Authentication (zero hardcoded credentials) ---
const SESSION_SECRET =
  process.env['ADMIN_SESSION_SECRET'] || randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const RATE_LIMIT_WINDOW_MS = 1000 * 60 * 5; // 5 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 12;

interface StoredPasswordHash {
  saltHex: string;
  hashHex: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

let claimedAdminHash: StoredPasswordHash | null = null;
const activeSessions = new Map<string, number>();
const rateBuckets = new Map<string, RateBucket>();

function getEnvAdminPassword(): string {
  return (process.env['ADMIN_PASSWORD'] ?? '').trim();
}

function isEnvManaged(): boolean {
  return getEnvAdminPassword().length > 0;
}

function isConfigured(): boolean {
  return isEnvManaged() || claimedAdminHash !== null;
}

function hashPassword(password: string): StoredPasswordHash {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return {
    saltHex: salt.toString('hex'),
    hashHex: derived.toString('hex'),
  };
}

function verifyPasswordHash(
  password: string,
  stored: StoredPasswordHash,
): boolean {
  const salt = Buffer.from(stored.saltHex, 'hex');
  const expected = Buffer.from(stored.hashHex, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

function verifyConstantTimeString(input: string, expected: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  const maxLen = Math.max(a.length, b.length, 1);
  const paddedA = Buffer.alloc(maxLen);
  const paddedB = Buffer.alloc(maxLen);
  a.copy(paddedA);
  b.copy(paddedB);
  const equal = timingSafeEqual(paddedA, paddedB);
  return equal && a.length === b.length;
}

function issueSessionToken(): string {
  const nonce = randomBytes(24).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const sig = createHmac('sha256', SESSION_SECRET)
    .update(`${nonce}.${expiresAt}`)
    .digest('hex');
  const token = `${nonce}.${expiresAt}.${sig}`;
  activeSessions.set(token, expiresAt);
  return token;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers['authorization'];
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  const expiresAt = activeSessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    activeSessions.delete(token);
    return false;
  }

  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [nonce, expStr, sig] = parts;
  const expectedSig = createHmac('sha256', SESSION_SECRET)
    .update(`${nonce}.${expStr}`)
    .digest('hex');
  return verifyConstantTimeString(sig, expectedSig);
}

function checkRateLimit(req: Request, res: Response): boolean {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);

  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, {count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS});
    return true;
  }

  if (bucket.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    res.status(429).json({
      error: 'Too many attempts. Please wait a few minutes and try again.',
    });
    return false;
  }

  bucket.count += 1;
  return true;
}

function parsePasswordBody(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const record = body as Record<string, unknown>;
  const raw = record['password'];
  if (typeof raw !== 'string') return null;
  if (raw.length === 0 || raw.length > 128) return null;
  return raw;
}

app.get('/api/admin/status', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const token = extractBearerToken(req);
  res.json({
    configured: isConfigured(),
    envManaged: isEnvManaged(),
    authenticated: isTokenValid(token),
  });
});

app.post('/api/admin/setup', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!checkRateLimit(req, res)) return;

  if (isEnvManaged() || claimedAdminHash !== null) {
    res.status(409).json({
      error: 'Admin password is already configured. Please sign in instead.',
    });
    return;
  }

  const password = parsePasswordBody(req.body);
  if (!password || password.length < 8) {
    res.status(400).json({
      error: 'Choose a password between 8 and 128 characters.',
    });
    return;
  }

  claimedAdminHash = hashPassword(password);
  const token = issueSessionToken();
  res.status(201).json({
    token,
    expiresInMs: SESSION_TTL_MS,
  });
});

app.post('/api/admin/login', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!checkRateLimit(req, res)) return;

  const password = parsePasswordBody(req.body);
  if (!password) {
    res.status(400).json({error: 'Please enter your admin password.'});
    return;
  }

  const envPass = getEnvAdminPassword();
  let valid = false;

  if (envPass.length > 0) {
    // Configured env password always overrides any first-run fallback hash.
    valid = verifyConstantTimeString(password, envPass);
  } else if (claimedAdminHash !== null) {
    valid = verifyPasswordHash(password, claimedAdminHash);
  } else {
    res.status(409).json({
      error: 'No admin password has been set yet. Create one first.',
      needsSetup: true,
    });
    return;
  }

  if (!valid) {
    res.status(401).json({error: 'Incorrect admin password.'});
    return;
  }

  const token = issueSessionToken();
  res.json({
    token,
    expiresInMs: SESSION_TTL_MS,
  });
});

app.post('/api/admin/logout', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const token = extractBearerToken(req);
  if (token) {
    activeSessions.delete(token);
  }
  res.json({ok: true});
});

app.get('/api/admin/me', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const token = extractBearerToken(req);
  if (!isTokenValid(token)) {
    res.status(401).json({authenticated: false});
    return;
  }
  res.json({authenticated: true});
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
