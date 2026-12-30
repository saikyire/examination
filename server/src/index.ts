import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { app } from './app.js';
import { logger } from './utils/logger.js';
import { startExpireAttemptsJob } from './jobs/expireAttemptsJob.js';

async function bootstrap(): Promise<void> {
  await connectDB();
  startExpireAttemptsJob(30_000);
  app.listen(env.PORT, env.HOST, () => {
    logger.info(`VVIT Examination Server listening on ${env.HOST}:${env.PORT}`, {
      mode: env.APP_MODE,
      env: env.NODE_ENV,
    });
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', {
    message: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
