import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from './index.js';
import { sanitizeCallsign, signSessionToken, verifySessionToken } from './auth.js';

describe('SIGNAL DELAY server', () => {
  const tmpDb = path.join(os.tmpdir(), `signal-delay-test-${Date.now()}.sqlite`);
  let fastify: Awaited<ReturnType<typeof buildServer>>['fastify'];
  let db: Awaited<ReturnType<typeof buildServer>>['db'];

  beforeAll(async () => {
    const built = await buildServer(tmpDb);
    fastify = built.fastify;
    db = built.db;
    await fastify.ready();
  });

  afterAll(async () => {
    await fastify.close();
    if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
  });

  it('sanitizes callsigns and rejects invalid ones', async () => {
    expect(sanitizeCallsign(' <script>ares_01 ')).toBe('SCRIPTARES_01');

    const badRes = await fastify.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { callsign: '!', guest: false },
    });
    expect(badRes.statusCode).toBe(400);

    const guestRes = await fastify.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { guest: true },
    });
    expect(guestRes.statusCode).toBe(200);
    const body = guestRes.json() as { token: string; callsign: string; isGuest: boolean };
    expect(body.isGuest).toBe(true);
    expect(body.callsign).toMatch(/^GUEST-/);
    expect(verifySessionToken(body.token)).not.toBeNull();
  });

  it('rejects tampered session tokens', () => {
    const token = signSessionToken({ sub: 's1', callsign: 'ARES-1', isGuest: false }, 'secret-a');
    expect(verifySessionToken(token, 'secret-a')).not.toBeNull();
    expect(verifySessionToken(token + 'x', 'secret-a')).toBeNull();
    expect(verifySessionToken(token, 'secret-b')).toBeNull();
  });

  it('persists and retrieves leaderboard entries from SQLite', async () => {
    db.insertScore({
      callsign: 'ARES-TEST',
      score: 1450,
      ending: 'CLEAN_WATCH',
      seed: 101,
      survivedSec: 240,
    });

    const res = await fastify.inject({
      method: 'GET',
      url: '/api/leaderboard?limit=5',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { entries: Array<{ callsign: string; score: number }> };
    expect(body.entries[0].callsign).toBe('ARES-TEST');
    expect(body.entries[0].score).toBe(1450);
  });

  it('deletes callsign leaderboard data on privacy deletion request', async () => {
    const delRes = await fastify.inject({
      method: 'POST',
      url: '/api/privacy/delete',
      payload: { callsign: 'ARES-TEST' },
    });
    expect(delRes.statusCode).toBe(200);
    const delBody = delRes.json() as { ok: boolean; deletedRows: number; status: string };
    expect(delBody.ok).toBe(true);
    expect(delBody.deletedRows).toBe(1);
    expect(delBody.status).toBe('DELETED');

    const lbRes = await fastify.inject({ method: 'GET', url: '/api/leaderboard' });
    const lbBody = lbRes.json() as { entries: Array<{ callsign: string }> };
    expect(lbBody.entries.some((e) => e.callsign === 'ARES-TEST')).toBe(false);
  });

  it('supports registration, email verification, account login, password reset, RLS delete, analytics, and backup', async () => {
    const regRes = await fastify.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { callsign: 'ARES-ACC', email: 'ares@signaldelay.space', password: 'Password123!' },
    });
    expect(regRes.statusCode).toBe(200);
    const regBody = regRes.json() as { showcaseVerifyCode: string };
    expect(regBody.showcaseVerifyCode).toHaveLength(6);

    const verifyRes = await fastify.inject({
      method: 'POST',
      url: '/api/auth/verify-email',
      payload: { email: 'ares@signaldelay.space', code: regBody.showcaseVerifyCode },
    });
    expect(verifyRes.statusCode).toBe(200);

    const resetReq = await fastify.inject({
      method: 'POST',
      url: '/api/auth/reset-request',
      payload: { email: 'ares@signaldelay.space' },
    });
    const resetBody = resetReq.json() as { showcaseResetCode: string };
    expect(resetBody.showcaseResetCode).toHaveLength(6);

    const resetConfirm = await fastify.inject({
      method: 'POST',
      url: '/api/auth/reset-confirm',
      payload: {
        email: 'ares@signaldelay.space',
        code: resetBody.showcaseResetCode,
        newPassword: 'NewPassword456!',
      },
    });
    expect(resetConfirm.statusCode).toBe(200);

    const loginRes = await fastify.inject({
      method: 'POST',
      url: '/api/auth/login-account',
      payload: { email: 'ares@signaldelay.space', password: 'NewPassword456!' },
    });
    expect(loginRes.statusCode).toBe(200);
    const loginBody = loginRes.json() as { token: string; emailVerified: boolean };
    expect(loginBody.emailVerified).toBe(true);

    // RLS: unauthenticated account deletion is rejected
    const unauthDel = await fastify.inject({ method: 'POST', url: '/api/auth/delete-account' });
    expect(unauthDel.statusCode).toBe(401);

    // RLS: unauthenticated privacy/delete on a registered callsign is rejected
    const unauthPrivDel = await fastify.inject({
      method: 'POST',
      url: '/api/privacy/delete',
      payload: { callsign: 'ARES-ACC' },
    });
    expect(unauthPrivDel.statusCode).toBe(403);

    // RLS: authenticated user deletes own account
    const authDel = await fastify.inject({
      method: 'POST',
      url: '/api/auth/delete-account',
      headers: { authorization: `Bearer ${loginBody.token}` },
    });
    expect(authDel.statusCode).toBe(200);

    // Analytics & error tracking endpoints
    const evRes = await fastify.inject({
      method: 'POST',
      url: '/api/analytics/event',
      payload: { eventName: 'screen_view', screen: 'MENU' },
    });
    expect(evRes.statusCode).toBe(200);

    const errRes = await fastify.inject({
      method: 'POST',
      url: '/api/telemetry/error',
      payload: { message: 'Test client error', source: 'test' },
    });
    expect(errRes.statusCode).toBe(200);

    // Contact endpoint
    const contactRes = await fastify.inject({
      method: 'POST',
      url: '/api/contact',
      payload: { email: 'player@signaldelay.space', message: 'Testing support form!' },
    });
    expect(contactRes.statusCode).toBe(200);

    // SQLite online backup
    const backupDir = path.join(os.tmpdir(), `sd-backup-${Date.now()}`);
    const backupFile = await db.createBackup(backupDir);
    expect(fs.existsSync(backupFile)).toBe(true);
    fs.rmSync(backupDir, { recursive: true, force: true });
  });
});
