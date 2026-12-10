import http from 'http';
import { env } from './config/env';
import { connectDB, disconnectDB, getDbMode } from './config/db';
import { createApp } from './app';
import { initSocket } from './realtime/socket';
import { orchestrator } from './agents/Orchestrator';
import { Supplier } from './models';
import { seedDatabase } from './scripts/seed';
import { logger } from './utils/logger';

async function bootstrap() {
  await connectDB();

  // Auto-seed if running against local in-memory MongoDB or an empty dev database
  const supplierCount = await Supplier.countDocuments();
  if (supplierCount === 0 && (getDbMode() === 'memory' || env.NODE_ENV === 'development')) {
    const counts = await seedDatabase();
    logger.info('Bootstrap', 'Auto-seeded Bengaluru dataset', counts);
  }

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);

  orchestrator.startLoops();

  server.listen(env.PORT, () => {
    logger.info('Server', `ReliefGrid API + Socket.IO listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    logger.info('Server', 'Shutting down gracefully...');
    orchestrator.stopLoops();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
