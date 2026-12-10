import { Queue } from 'bullmq';
import { bullmqRedis } from '../../config/redis';

export const autoInvestQueue = new Queue('autoInvest', {
  connection: bullmqRedis,
});
