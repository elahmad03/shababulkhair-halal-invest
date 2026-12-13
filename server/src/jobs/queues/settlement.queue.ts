import { Queue } from 'bullmq';
import redis, { bullmqRedis } from '../../config/redis';

export const settlementQueue = new Queue('settlement', {
  connection: bullmqRedis
});
