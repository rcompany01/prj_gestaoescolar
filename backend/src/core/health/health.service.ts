import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import os from 'os';

export class HealthService {
  constructor(private db: Database.Database) {}

  check() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: this.checkDatabase(),
      storage: this.checkStorage(),
      system: this.checkSystem(),
    };
  }

  private checkDatabase() {
    try {
      const result = this.db.prepare('SELECT COUNT(*) as c FROM tenants').get() as { c: number };
      const integrity = this.db.pragma('integrity_check') as any[];
      return {
        status: 'ok',
        tenants: result.c,
        integrity: integrity[0]?.integrity_check === 'ok' ? 'ok' : 'error',
      };
    } catch (err: any) {
      return { status: 'error', error: err.message };
    }
  }

  private checkStorage() {
    const storagePath = path.resolve(process.env.STORAGE_PATH ?? './storage');
    return {
      exists: fs.existsSync(storagePath),
      path: storagePath,
    };
  }

  private checkSystem() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    return {
      platform: os.platform(),
      uptime: Math.round(os.uptime()),
      memoryUsedPercent: Math.round(((totalMem - freeMem) / totalMem) * 100),
      cpuCount: os.cpus().length,
      nodeVersion: process.version,
    };
  }
}
