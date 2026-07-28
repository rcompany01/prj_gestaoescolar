import cron from 'node-cron';
import { BackupService } from '../backup/backup.service';
import { StorageService } from '../storage/storage.service';
import logger from '../../utils/logger';

export class SchedulerService {
  private tasks: cron.ScheduledTask[] = [];

  constructor(
    private backupService: BackupService,
    private storageService: StorageService
  ) {}

  start(): void {
    this.scheduleAutoBackup();
    this.scheduleTempCleanup();
    this.scheduleBackupPrune();
    logger.info('Scheduler started');
  }

  stop(): void {
    this.tasks.forEach((t) => t.stop());
    this.tasks = [];
    logger.info('Scheduler stopped');
  }

  private scheduleAutoBackup(): void {
    const task = cron.schedule('0 2 * * *', async () => {
      try {
        const filename = await this.backupService.createBackup(undefined, undefined, 'scheduler');
        logger.info({ filename }, 'Auto backup created');
      } catch (err) {
        logger.error({ err }, 'Auto backup failed');
      }
    }, { timezone: 'America/Sao_Paulo' });
    this.tasks.push(task);
  }

  private scheduleTempCleanup(): void {
    const task = cron.schedule('0 */6 * * *', () => {
      try {
        const count = this.storageService.cleanTemp();
        logger.info({ count }, 'Temp cleanup done');
      } catch (err) {
        logger.error({ err }, 'Temp cleanup failed');
      }
    });
    this.tasks.push(task);
  }

  private scheduleBackupPrune(): void {
    const retentionDays = parseInt(process.env.BACKUP_RETENTION_DAYS ?? '30', 10);
    const task = cron.schedule('0 3 * * 0', () => {
      try {
        const count = this.backupService.pruneOldBackups(retentionDays);
        logger.info({ count, retentionDays }, 'Old backups pruned');
      } catch (err) {
        logger.error({ err }, 'Backup prune failed');
      }
    });
    this.tasks.push(task);
  }
}
