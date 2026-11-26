import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { EndingType } from '@signal-delay/shared';

export interface LeaderboardRow {
  id: number;
  callsign: string;
  score: number;
  ending: EndingType;
  seed: number;
  survived_sec: number;
  created_at: string;
}

export interface UserRow {
  id: number;
  callsign: string;
  email: string;
  password_hash: string;
  password_salt: string;
  email_verified: number;
  verify_code: string | null;
  reset_code: string | null;
  reset_expires_at: number | null;
  created_at: string;
}

export class LeaderboardDb {
  private db: Database.Database;

  constructor(dbPath: string = path.join(process.cwd(), 'signal-delay.sqlite')) {
    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS leaderboard (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        callsign TEXT NOT NULL,
        score INTEGER NOT NULL,
        ending TEXT NOT NULL,
        seed INTEGER NOT NULL,
        survived_sec INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_leaderboard_score ON leaderboard (score DESC, survived_sec DESC);
      CREATE TABLE IF NOT EXISTS deletion_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        callsign TEXT NOT NULL,
        deleted_rows INTEGER NOT NULL,
        requested_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        callsign TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        email_verified INTEGER NOT NULL DEFAULT 0,
        verify_code TEXT,
        reset_code TEXT,
        reset_expires_at INTEGER,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS analytics_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_name TEXT NOT NULL,
        screen TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS client_errors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        message TEXT NOT NULL,
        source TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS contact_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_analytics_event ON analytics_events (event_name, created_at);
      CREATE INDEX IF NOT EXISTS idx_users_callsign ON users (callsign);
    `);
  }

  insertScore(entry: {
    callsign: string;
    score: number;
    ending: EndingType;
    seed: number;
    survivedSec: number;
  }): void {
    const stmt = this.db.prepare(`
      INSERT INTO leaderboard (callsign, score, ending, seed, survived_sec)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(entry.callsign, entry.score, entry.ending, entry.seed, entry.survivedSec);
  }

  getTopScores(limit = 20): LeaderboardRow[] {
    const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
    const stmt = this.db.prepare(`
      SELECT id, callsign, score, ending, seed, survived_sec, created_at
      FROM leaderboard
      ORDER BY score DESC, survived_sec DESC, id ASC
      LIMIT ?
    `);
    return stmt.all(safeLimit) as LeaderboardRow[];
  }

  deleteScoresByCallsign(callsign: string): number {
    return this.db.transaction(() => {
      const delStmt = this.db.prepare(`DELETE FROM leaderboard WHERE callsign = ?`);
      const result = delStmt.run(callsign);
      const logStmt = this.db.prepare(
        `INSERT INTO deletion_requests (callsign, deleted_rows) VALUES (?, ?)`
      );
      logStmt.run(callsign, result.changes);
      return result.changes;
    })();
  }

  createUser(input: {
    callsign: string;
    email: string;
    passwordHash: string;
    passwordSalt: string;
    verifyCode: string;
  }): UserRow {
    const stmt = this.db.prepare(`
      INSERT INTO users (callsign, email, password_hash, password_salt, verify_code)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(input.callsign, input.email, input.passwordHash, input.passwordSalt, input.verifyCode);
    return this.getUserByEmail(input.email)!;
  }

  getUserByEmail(email: string): UserRow | undefined {
    return this.db.prepare(`SELECT * FROM users WHERE email = ?`).get(email) as UserRow | undefined;
  }

  getUserByCallsign(callsign: string): UserRow | undefined {
    return this.db.prepare(`SELECT * FROM users WHERE callsign = ?`).get(callsign) as UserRow | undefined;
  }

  verifyUserEmail(email: string, code: string): boolean {
    const user = this.getUserByEmail(email);
    if (!user || user.verify_code !== code) return false;
    this.db.prepare(`UPDATE users SET email_verified = 1, verify_code = NULL WHERE id = ?`).run(user.id);
    return true;
  }

  setResetCode(email: string, code: string, expiresAt: number): boolean {
    const res = this.db
      .prepare(`UPDATE users SET reset_code = ?, reset_expires_at = ? WHERE email = ?`)
      .run(code, expiresAt, email);
    return res.changes > 0;
  }

  resetPassword(email: string, code: string, passwordHash: string, passwordSalt: string): boolean {
    const user = this.getUserByEmail(email);
    if (!user || !user.reset_code || user.reset_code !== code) return false;
    if (!user.reset_expires_at || Date.now() > user.reset_expires_at) return false;
    this.db
      .prepare(
        `UPDATE users SET password_hash = ?, password_salt = ?, reset_code = NULL, reset_expires_at = NULL WHERE id = ?`
      )
      .run(passwordHash, passwordSalt, user.id);
    return true;
  }

  /**
   * Row-level security enforcement: deletes only the authenticated user's account & scores.
   */
  deleteAccountOwned(callsign: string): number {
    return this.db.transaction(() => {
      const deletedScores = this.deleteScoresByCallsign(callsign);
      this.db.prepare(`DELETE FROM users WHERE callsign = ?`).run(callsign);
      return deletedScores;
    })();
  }

  recordAnalytics(eventName: string, screen?: string): void {
    this.db
      .prepare(`INSERT INTO analytics_events (event_name, screen) VALUES (?, ?)`)
      .run(eventName.slice(0, 64), screen?.slice(0, 32) ?? null);
  }

  recordClientError(message: string, source?: string): void {
    this.db
      .prepare(`INSERT INTO client_errors (message, source) VALUES (?, ?)`)
      .run(message.slice(0, 300), source?.slice(0, 120) ?? null);
  }

  insertContactMessage(email: string, message: string): void {
    this.db
      .prepare(`INSERT INTO contact_messages (email, message) VALUES (?, ?)`)
      .run(email.slice(0, 120), message.slice(0, 1000));
  }

  async createBackup(backupDir: string): Promise<string> {
    fs.mkdirSync(backupDir, { recursive: true });
    const filePath = path.join(backupDir, `backup-${Date.now()}.sqlite`);
    await this.db.backup(filePath);
    return filePath;
  }

  close(): void {
    this.db.close();
  }
}
