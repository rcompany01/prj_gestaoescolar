import 'dotenv/config';
import http from 'http';
import { initDatabase, closeDatabase } from './database/connection';
import { runMigrations } from './database/migrate';
import { Container } from './container';
import { createApp } from './app';
import logger from './utils/logger';

async function bootstrap(): Promise<void> {
  const db = initDatabase();
  runMigrations();

  const container = new Container(db);
  const app = createApp(container);

  container.schedulerService.start();

  const port = parseInt(process.env.PORT ?? '3001', 10);
  const host = process.env.HOST ?? '0.0.0.0';

  const server = http.createServer(app);

  server.listen(port, host, () => {
    logger.info({ port, host, env: process.env.NODE_ENV }, 'SchoolHub server started');
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutdown signal received');
    container.schedulerService.stop();
    server.close(() => {
      closeDatabase();
      logger.info('Server closed gracefully');
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Force shutdown after timeout');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught exception');
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    logger.error({ reason }, 'Unhandled promise rejection');
  });
}

bootstrap().catch((err) => {
  console.error('Fatal error during bootstrap:', err);
  process.exit(1);
});
