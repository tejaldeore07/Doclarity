import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { migrateLegacyUsers } from './services/userStore.js';

export async function startServer() {
  const port = Number(process.env.PORT || 5000);
  if (process.env.NODE_ENV === 'production' && (!process.env.AUTH_JWT_SECRET || process.env.AUTH_JWT_SECRET === 'dev-change-this-secret')) {
    throw new Error('AUTH_JWT_SECRET must be configured in production.');
  }

  await connectDatabase();
  const migration = await migrateLegacyUsers();
  if (migration.imported) console.log(`[startup] Imported ${migration.imported} legacy user record(s).`);

  const server = app.listen(port, () => console.log(`[api] listening on port ${port}`));
  const shutdown = async (signal) => {
    console.log(`[api] received ${signal}; shutting down`);
    server.close(async () => {
      try { await disconnectDatabase(); }
      finally { process.exit(0); }
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch(async (error) => {
    console.error('[startup] API startup failed:', error?.message || 'Unknown error');
    await disconnectDatabase().catch(() => {});
    process.exitCode = 1;
  });
}
