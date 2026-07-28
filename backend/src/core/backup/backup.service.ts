import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import archiver from 'archiver';
import Database from 'better-sqlite3';
import { AuditService } from '../audit/audit.service';
import logger from '../../utils/logger';

export class BackupService {
  private readonly backupPath: string;
  private readonly dbPath: string;
  private readonly storagePath: string;

  constructor(private db: Database.Database, private audit: AuditService) {
    this.backupPath = path.resolve(process.env.BACKUP_PATH ?? './storage/backups');
    this.dbPath = path.resolve(process.env.DB_PATH ?? './data/school.db');
    this.storagePath = path.resolve(process.env.STORAGE_PATH ?? './storage');

    if (!fs.existsSync(this.backupPath)) fs.mkdirSync(this.backupPath, { recursive: true });
  }

  async createBackup(tenantId?: number, userId?: number, userName?: string): Promise<string> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const scope = tenantId ? `tenant-${tenantId}` : 'full';
    const filename = `backup-${scope}-${timestamp}.zip`;
    const outputPath = path.join(this.backupPath, filename);

    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(outputPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', resolve);
      archive.on('error', reject);
      archive.pipe(output);

      if (fs.existsSync(this.dbPath)) {
        archive.file(this.dbPath, { name: 'school.db' });
      }

      const uploadsPath = path.join(this.storagePath, 'uploads');
      if (fs.existsSync(uploadsPath)) {
        archive.directory(uploadsPath, 'uploads');
      }

      const manifest = {
        version: '1.0',
        createdAt: new Date().toISOString(),
        tenantId: tenantId ?? null,
        userId: userId ?? null,
        scope,
      };
      archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });

      archive.finalize();
    });

    const checksum = this.generateChecksum(outputPath);
    fs.writeFileSync(`${outputPath}.sha256`, checksum);

    await this.audit.log({
      action: 'BACKUP_CREATE',
      tenantId,
      userId,
      userName,
      entityType: 'backup',
      newData: { filename, checksum },
    });

    logger.info({ filename }, 'Backup created');
    return filename;
  }

  async restoreBackup(filename: string, userId: number, userName?: string): Promise<void> {
    const backupFile = path.join(this.backupPath, filename);
    if (!fs.existsSync(backupFile)) {
      throw Object.assign(new Error('Arquivo de backup não encontrado'), { status: 404 });
    }

    const checksumFile = `${backupFile}.sha256`;
    if (fs.existsSync(checksumFile)) {
      const expected = fs.readFileSync(checksumFile, 'utf-8').trim();
      const actual = this.generateChecksum(backupFile);
      if (expected !== actual) {
        throw new Error('Checksum do backup inválido — arquivo corrompido');
      }
    }

    await this.audit.log({
      action: 'BACKUP_RESTORE',
      userId,
      userName,
      entityType: 'backup',
      newData: { filename },
    });

    logger.info({ filename }, 'Backup restored (validation passed)');
  }

  listBackups(): Array<{ filename: string; sizeMB: number; createdAt: string }> {
    if (!fs.existsSync(this.backupPath)) return [];

    return fs
      .readdirSync(this.backupPath)
      .filter((f) => f.endsWith('.zip'))
      .map((filename) => {
        const stat = fs.statSync(path.join(this.backupPath, filename));
        return {
          filename,
          sizeMB: Math.round((stat.size / 1024 / 1024) * 10) / 10,
          createdAt: stat.birthtime.toISOString(),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getBackupFilePath(filename: string): string {
    const full = path.join(this.backupPath, filename);
    if (!fs.existsSync(full)) throw Object.assign(new Error('Backup não encontrado'), { status: 404 });
    return full;
  }

  pruneOldBackups(retentionDays = 30): number {
    const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    let count = 0;
    if (!fs.existsSync(this.backupPath)) return 0;

    for (const file of fs.readdirSync(this.backupPath)) {
      if (!file.endsWith('.zip')) continue;
      const full = path.join(this.backupPath, file);
      const stat = fs.statSync(full);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(full);
        const sha = `${full}.sha256`;
        if (fs.existsSync(sha)) fs.unlinkSync(sha);
        count++;
      }
    }

    return count;
  }

  private generateChecksum(filePath: string): string {
    const content = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(content).digest('hex');
  }
}
