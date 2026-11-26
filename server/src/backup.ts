import path from 'node:path';
import { LeaderboardDb } from './db.js';

const dbPath = process.env.DB_PATH || path.join(process.cwd(), 'signal-delay.sqlite');
const backupDir = process.env.BACKUP_DIR || path.join(process.cwd(), 'backups');

const db = new LeaderboardDb(dbPath);
const out = await db.createBackup(backupDir);
db.close();
console.log(`SQLite backup written to ${out}`);
