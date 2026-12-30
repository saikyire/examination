import { Attempt } from '../models/Attempt.js';
import { finalizeAttempt } from '../services/attemptFinalizationService.js';
import { logger } from '../utils/logger.js';

let intervalHandle: NodeJS.Timeout | null = null;

export async function processExpiredAttempts(): Promise<number> {
  const now = new Date();
  const expired = await Attempt.find({
    status: 'IN_PROGRESS',
    expiresAt: { $lte: now },
  })
    .select('_id')
    .limit(50)
    .lean();

  let count = 0;
  for (const item of expired) {
    try {
      await finalizeAttempt(item._id.toString(), 'AUTO_SUBMITTED');
      count += 1;
    } catch (err) {
      logger.error('Failed to auto-finalize expired attempt', {
        attemptId: item._id.toString(),
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return count;
}

export function startExpireAttemptsJob(intervalMs = 30_000): void {
  if (intervalHandle) return;
  intervalHandle = setInterval(() => {
    processExpiredAttempts().catch((err) => {
      logger.error('Error in expireAttemptsJob', {
        message: err instanceof Error ? err.message : String(err),
      });
    });
  }, intervalMs);
  logger.info('Started expired-attempt finalization worker', { intervalMs });
}

export function stopExpireAttemptsJob(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
