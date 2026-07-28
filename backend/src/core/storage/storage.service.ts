import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import logger from '../../utils/logger';

export class StorageService {
  private readonly basePath: string;

  constructor() {
    this.basePath = path.resolve(process.env.STORAGE_PATH ?? './storage');
    this.ensureDirectories();
  }

  private ensureDirectories(): void {
    const dirs = ['uploads', 'uploads/photos', 'backups', 'exports', 'temp'];
    for (const dir of dirs) {
      const full = path.join(this.basePath, dir);
      if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
    }
  }

  saveUpload(buffer: Buffer, originalName: string, subdir = 'uploads'): string {
    const ext = path.extname(originalName).toLowerCase();
    const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const filePath = path.join(this.basePath, subdir, name);
    fs.writeFileSync(filePath, buffer);
    return `${subdir}/${name}`;
  }

  deleteFile(relativePath: string): void {
    const full = path.join(this.basePath, relativePath);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  }

  getAbsolutePath(relativePath: string): string {
    return path.join(this.basePath, relativePath);
  }

  fileExists(relativePath: string): boolean {
    return fs.existsSync(path.join(this.basePath, relativePath));
  }

  cleanTemp(): number {
    const tempDir = path.join(this.basePath, 'temp');
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    let count = 0;
    if (!fs.existsSync(tempDir)) return 0;

    for (const file of fs.readdirSync(tempDir)) {
      const full = path.join(tempDir, file);
      const stat = fs.statSync(full);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(full);
        count++;
      }
    }

    logger.info({ count }, 'Cleaned temp files');
    return count;
  }

  getDiskUsage(): { totalMB: number; freeMB: number; usedMB: number } {
    const getDirSize = (dir: string): number => {
      if (!fs.existsSync(dir)) return 0;
      let total = 0;
      for (const file of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, file.name);
        if (file.isDirectory()) total += getDirSize(fullPath);
        else total += fs.statSync(fullPath).size;
      }
      return total;
    };

    const usedBytes = getDirSize(this.basePath);
    const usedMB = Math.round(usedBytes / 1024 / 1024 * 10) / 10;
    return { totalMB: -1, freeMB: -1, usedMB };
  }
}
