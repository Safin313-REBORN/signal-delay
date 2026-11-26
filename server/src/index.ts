import crypto from 'node:crypto';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { Server as SocketIOServer } from 'socket.io';
import { DecisionType } from '@signal-delay/shared';
import {
  createGuestCallsign,
  hashPassword,
  sanitizeCallsign,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './auth.js';
import { LeaderboardDb } from './db.js';
import { SessionManager } from './sessionManager.js';

export async function buildServer(dbPath?: string) {
  const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
  const fastify = Fastify({ logger: !isTest });
  const db = new LeaderboardDb(dbPath);

  const allowedOrigins = (
    process.env.ALLOWED_ORIGINS || 'http://localhost:5173,https://signaldelay.space'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  await fastify.register(cors, {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) {
        cb(null, true);
      } else {
        cb(new Error('CORS_NOT_ALLOWED'), false);
      }
    },
    credentials: true,
  });

  await fastify.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute',
  });

  fastify.setErrorHandler((err, _request, reply) => {
    fastify.log.error(err);
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    const msg = err instanceof Error ? err.message : 'Request error';
    reply.code(status).send({
      error: status >= 500 ? 'Internal server error' : msg,
    });
  });

  fastify.addHook('onSend', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (process.env.NODE_ENV === 'production') {
      reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
  });

  let lbCache: { data: ReturnType<LeaderboardDb['getTopScores']>; expiresAt: number } | null = null;
  const invalidateLbCache = () => {
    lbCache = null;
  };

  fastify.get('/api/health', async (_request, reply) => {
    try {
      db.getTopScores(1);
      return { ok: true, service: 'signal-delay', db: 'ok' };
    } catch {
      return reply.code(503).send({ ok: false, service: 'signal-delay', db: 'error' });
    }
  });

  fastify.post<{ Body: { callsign?: string; guest?: boolean } }>(
    '/api/auth/login',
    async (request, reply) => {
      const body = request.body ?? {};
      const isGuest = Boolean(body.guest);
      let callsign = isGuest ? createGuestCallsign() : sanitizeCallsign(body.callsign);

      if (!isGuest && callsign.length < 2) {
        return reply.code(400).send({
          error: 'Callsign must be 2–16 alphanumeric characters (A-Z, 0-9, -, _).',
        });
      }

      const sessionId = crypto.randomUUID();
      const token = signSessionToken({ sub: sessionId, callsign, isGuest });
      return { token, callsign, sessionId, isGuest };
    }
  );

  fastify.post<{ Body: { callsign?: string; email?: string; password?: string } }>(
    '/api/auth/register',
    async (request, reply) => {
      const callsign = sanitizeCallsign(request.body?.callsign);
      const email = String(request.body?.email ?? '').trim().toLowerCase();
      const password = String(request.body?.password ?? '');

      if (callsign.length < 2) {
        return reply.code(400).send({ error: 'Callsign must be 2–16 alphanumeric characters.' });
      }
      if (!email.includes('@') || email.length < 5) {
        return reply.code(400).send({ error: 'Valid email address is required.' });
      }
      if (password.length < 8) {
        return reply.code(400).send({ error: 'Password must be at least 8 characters.' });
      }
      if (db.getUserByEmail(email) || db.getUserByCallsign(callsign)) {
        return reply.code(409).send({ error: 'Account with that email or callsign already exists.' });
      }

      const { hash, salt } = hashPassword(password);
      const verifyCode = String(crypto.randomInt(100000, 999999));
      db.createUser({ callsign, email, passwordHash: hash, passwordSalt: salt, verifyCode });
      return {
        ok: true,
        callsign,
        email,
        emailVerified: false,
        showcaseVerifyCode: process.env.NODE_ENV === 'production' ? undefined : verifyCode,
      };
    }
  );

  fastify.post<{ Body: { email?: string; code?: string } }>(
    '/api/auth/verify-email',
    async (request, reply) => {
      const email = String(request.body?.email ?? '').trim().toLowerCase();
      const code = String(request.body?.code ?? '').trim();
      if (!db.verifyUserEmail(email, code)) {
        return reply.code(400).send({ error: 'Invalid verification code or email.' });
      }
      return { ok: true, emailVerified: true };
    }
  );

  fastify.post<{ Body: { email?: string; password?: string } }>(
    '/api/auth/login-account',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const email = String(request.body?.email ?? '').trim().toLowerCase();
      const password = String(request.body?.password ?? '');
      const user = db.getUserByEmail(email);
      if (!user || !verifyPassword(password, user.password_hash, user.password_salt)) {
        return reply.code(401).send({ error: 'Invalid email or password.' });
      }
      const sessionId = crypto.randomUUID();
      const token = signSessionToken({
        sub: sessionId,
        callsign: user.callsign,
        isGuest: false,
        email: user.email,
      });
      return {
        token,
        callsign: user.callsign,
        sessionId,
        isGuest: false,
        emailVerified: Boolean(user.email_verified),
      };
    }
  );

  fastify.post('/api/auth/logout', async () => ({ ok: true }));

  fastify.post<{ Body: { email?: string } }>(
    '/api/auth/reset-request',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const email = String(request.body?.email ?? '').trim().toLowerCase();
      if (!email.includes('@')) {
        return reply.code(400).send({ error: 'Valid email is required.' });
      }
      const code = String(crypto.randomInt(100000, 999999));
      const updated = db.setResetCode(email, code, Date.now() + 15 * 60 * 1000);
      return {
        ok: true,
        showcaseResetCode: updated && process.env.NODE_ENV !== 'production' ? code : undefined,
      };
    }
  );

  fastify.post<{ Body: { email?: string; code?: string; newPassword?: string } }>(
    '/api/auth/reset-confirm',
    async (request, reply) => {
      const email = String(request.body?.email ?? '').trim().toLowerCase();
      const code = String(request.body?.code ?? '').trim();
      const newPassword = String(request.body?.newPassword ?? '');
      if (newPassword.length < 8) {
        return reply.code(400).send({ error: 'New password must be at least 8 characters.' });
      }
      const { hash, salt } = hashPassword(newPassword);
      if (!db.resetPassword(email, code, hash, salt)) {
        return reply.code(400).send({ error: 'Invalid or expired reset code.' });
      }
      return { ok: true };
    }
  );

  fastify.post('/api/auth/delete-account', async (request, reply) => {
    const authHeader = request.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const payload = verifySessionToken(token);
    if (!payload) {
      return reply.code(401).send({ error: 'Valid session token required to delete account.' });
    }
    const deletedScores = db.deleteAccountOwned(payload.callsign);
    invalidateLbCache();
    return { ok: true, callsign: payload.callsign, deletedScores };
  });

  fastify.post<{ Body: { eventName?: string; screen?: string } }>(
    '/api/analytics/event',
    async (request, reply) => {
      const eventName = String(request.body?.eventName ?? '')
        .replace(/[<>]/g, '')
        .trim();
      const screen = request.body?.screen
        ? String(request.body.screen).replace(/[<>]/g, '').trim()
        : undefined;
      if (!eventName) return reply.code(400).send({ error: 'eventName required' });
      db.recordAnalytics(eventName, screen);
      return { ok: true };
    }
  );

  fastify.post<{ Body: { message?: string; source?: string } }>(
    '/api/telemetry/error',
    async (request, reply) => {
      const message = String(request.body?.message ?? '')
        .replace(/[<>]/g, '')
        .trim();
      const source = request.body?.source
        ? String(request.body.source).replace(/[<>]/g, '').trim()
        : undefined;
      if (!message) return reply.code(400).send({ error: 'message required' });
      db.recordClientError(message, source);
      return { ok: true };
    }
  );

  fastify.post<{ Body: { email?: string; message?: string } }>(
    '/api/contact',
    async (request, reply) => {
      const email = String(request.body?.email ?? '').trim().toLowerCase();
      const message = String(request.body?.message ?? '').replace(/[<>]/g, '').trim();
      if (!email.includes('@') || message.length < 5) {
        return reply.code(400).send({ error: 'Valid email and message (min 5 chars) required.' });
      }
      db.insertContactMessage(email, message);
      return { ok: true };
    }
  );

  fastify.get<{ Querystring: { limit?: string } }>('/api/leaderboard', async (request, reply) => {
    const rawLimit = Number(request.query.limit ?? 20);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(50, Math.floor(rawLimit))) : 20;
    reply.header('Cache-Control', 'public, max-age=5');
    if (limit === 20 && lbCache && Date.now() < lbCache.expiresAt) {
      return { entries: lbCache.data, cached: true };
    }
    const entries = db.getTopScores(limit);
    if (limit === 20) {
      lbCache = { data: entries, expiresAt: Date.now() + 5000 };
    }
    return { entries };
  });

  fastify.post<{ Body: { callsign?: string } }>('/api/privacy/delete', async (request, reply) => {
    const cleaned = sanitizeCallsign(request.body?.callsign);
    if (cleaned.length < 2) {
      return reply.code(400).send({ error: 'Valid callsign (2–16 chars) is required.' });
    }
    // RLS guard: registered accounts require a matching Bearer session token
    const registeredUser = db.getUserByCallsign(cleaned);
    if (registeredUser) {
      const authHeader = request.headers.authorization ?? '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const payload = verifySessionToken(token);
      if (!payload || payload.callsign !== cleaned) {
        return reply.code(403).send({ error: 'Authentication required to delete a registered callsign.' });
      }
    }
    const deletedRows = db.deleteScoresByCallsign(cleaned);
    invalidateLbCache();
    return { ok: true, callsign: cleaned, deletedRows, status: 'DELETED' };
  });

  const io = new SocketIOServer(fastify.server, {
    cors: { origin: allowedOrigins, credentials: true },
  });

  const sessionManager = new SessionManager(io, db);
  sessionManager.startLoop();

  // Automatic 24-hour SQLite online backup when running outside tests
  let backupTimer: NodeJS.Timeout | null = null;
  if (!isTest) {
    backupTimer = setInterval(() => {
      db.createBackup(process.env.BACKUP_DIR || './backups').catch((err) => {
        fastify.log.error(err, 'Scheduled SQLite backup failed');
      });
    }, 24 * 60 * 60 * 1000);
  }

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const payload = verifySessionToken(token);
    if (!payload) {
      return next(new Error('UNAUTHORIZED'));
    }
    socket.data.user = payload;
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as { sub: string; callsign: string };
    socket.join(user.sub);

    socket.on('game:start', (payload?: { seed?: unknown; isTutorial?: unknown; difficulty?: unknown }) => {
      const seed =
        typeof payload?.seed === 'number' && Number.isFinite(payload.seed)
          ? Math.floor(payload.seed)
          : undefined;
      const isTutorial = Boolean(payload?.isTutorial);
      const difficulty =
        payload?.difficulty === 'CADET' ||
        payload?.difficulty === 'COMMANDER' ||
        payload?.difficulty === 'VETERAN'
          ? payload.difficulty
          : 'COMMANDER';
      const snapshot = sessionManager.startSession(user.sub, user.callsign, {
        seed,
        isTutorial,
        difficulty,
      });
      socket.emit('game:state', snapshot);
    });

    socket.on('game:inspect', (payload?: { messageId?: unknown }) => {
      if (typeof payload?.messageId !== 'string' || payload.messageId.length > 32) {
        return socket.emit('game:error', { error: 'Invalid messageId' });
      }
      const snapshot = sessionManager.inspect(user.sub, payload.messageId);
      if (snapshot) socket.emit('game:state', snapshot);
    });

    socket.on('game:verify', (payload?: { messageId?: unknown }) => {
      if (typeof payload?.messageId !== 'string' || payload.messageId.length > 32) {
        return socket.emit('game:error', { error: 'Invalid messageId' });
      }
      const res = sessionManager.verify(user.sub, payload.messageId);
      if (!res.ok || !('snapshot' in res)) {
        return socket.emit('game:error', { error: res.error });
      }
      socket.emit('game:state', res.snapshot);
    });

    socket.on('game:decide', (payload?: { messageId?: unknown; decision?: unknown }) => {
      if (typeof payload?.messageId !== 'string' || payload.messageId.length > 32) {
        return socket.emit('game:error', { error: 'Invalid messageId' });
      }
      if (payload.decision !== 'OBEY' && payload.decision !== 'REJECT') {
        return socket.emit('game:error', { error: 'Invalid decision' });
      }
      const res = sessionManager.decide(user.sub, payload.messageId, payload.decision as DecisionType);
      if (!res.ok || !('snapshot' in res)) {
        return socket.emit('game:error', { error: res.error });
      }
      socket.emit('game:decision_result', {
        messageId: payload.messageId,
        correct: res.correct,
        wasImpostor: res.wasImpostor,
        delta: res.delta,
      });
      socket.emit('game:state', res.snapshot);
    });
  });

  fastify.addHook('onClose', async () => {
    if (backupTimer) clearInterval(backupTimer);
    sessionManager.stopLoop();
    db.close();
  });

  return { fastify, io, db, sessionManager };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const port = Number(process.env.PORT ?? 3001);
  const { fastify } = await buildServer();
  await fastify.listen({ port, host: '0.0.0.0' });
  console.log(`SIGNAL DELAY server listening on http://localhost:${port}`);
}
