import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

interface SendNotificationDto {
  tenantId?: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  data?: unknown;
}

export class NotificationService {
  constructor(private db: Database.Database) {}

  send(dto: SendNotificationDto): void {
    this.db.prepare(`
      INSERT INTO notifications (uuid, tenant_id, user_id, type, title, message, data, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuidv4(),
      dto.tenantId ?? null,
      dto.userId,
      dto.type,
      dto.title,
      dto.message,
      dto.data ? JSON.stringify(dto.data) : null,
      new Date().toISOString()
    );
  }

  getUnread(userId: number, tenantId: number | null) {
    return this.db.prepare(
      'SELECT * FROM notifications WHERE user_id = ? AND (tenant_id = ? OR tenant_id IS NULL) AND read_at IS NULL ORDER BY created_at DESC LIMIT 50'
    ).all(userId, tenantId);
  }

  getAll(userId: number, tenantId: number | null, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const total = (this.db.prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND (tenant_id = ? OR tenant_id IS NULL)').get(userId, tenantId) as { c: number }).c;
    const data = this.db.prepare('SELECT * FROM notifications WHERE user_id = ? AND (tenant_id = ? OR tenant_id IS NULL) ORDER BY created_at DESC LIMIT ? OFFSET ?').all(userId, tenantId, limit, offset);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  markRead(id: number, userId: number): void {
    this.db.prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?').run(
      new Date().toISOString(), id, userId
    );
  }

  markAllRead(userId: number, tenantId: number | null): void {
    this.db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND (tenant_id = ? OR tenant_id IS NULL) AND read_at IS NULL').run(
      new Date().toISOString(), userId, tenantId
    );
  }

  getUnreadCount(userId: number, tenantId: number | null): number {
    return (this.db.prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND (tenant_id = ? OR tenant_id IS NULL) AND read_at IS NULL').get(userId, tenantId) as { c: number }).c;
  }
}
