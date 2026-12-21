// notificationQueueService.js — BullMQ queues for email, reminders, announcements, and retries.
import { Queue, Worker } from 'bullmq';
import { sendEmail } from './emailService.js';

export const QUEUE_NAMES = {
  EMAIL: 'email-delivery',
  REMINDERS: 'reservation-reminders',
  ANNOUNCEMENTS: 'scheduled-announcements',
  RETRIES: 'notification-retries',
};

const queues = {};
let emailWorker = null;

const getRedisConnection = () => {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  return { url };
};

export const getQueue = (name) => {
  if (queues[name]) return queues[name];
  const connection = getRedisConnection();
  if (!connection) return null;
  queues[name] = new Queue(name, {
    connection,
    defaultJobOptions: {
      attempts: 4,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 200,
    },
  });
  return queues[name];
};

export const enqueueEmailJob = async (payload, dedupId) => {
  const queue = getQueue(QUEUE_NAMES.EMAIL);
  if (!queue) return { queued: false, reason: 'Redis not configured' };
  const job = await queue.add('send-email', payload, dedupId ? { jobId: String(dedupId) } : undefined);
  return { queued: true, jobId: job.id };
};

export const enqueueReminderJob = async (payload, delayMs, dedupId) => {
  const queue = getQueue(QUEUE_NAMES.REMINDERS);
  if (!queue) return { queued: false, reason: 'Redis not configured' };
  const job = await queue.add('send-reminder', payload, {
    delay: Math.max(0, Number(delayMs || 0)),
    ...(dedupId ? { jobId: String(dedupId) } : {}),
  });
  return { queued: true, jobId: job.id };
};

export const startEmailWorker = (sendFn = sendEmail) => {
  if (emailWorker) return emailWorker;
  const connection = getRedisConnection();
  if (!connection) return null;

  emailWorker = new Worker(
    QUEUE_NAMES.EMAIL,
    async (job) => sendFn(job.data),
    { connection }
  );
  emailWorker.on('error', (err) => {
    console.error('Email worker error:', err.message);
  });
  return emailWorker;
};

export const closeAllQueues = async () => {
  if (emailWorker) {
    await emailWorker.close().catch(() => {});
    emailWorker = null;
  }
  await Promise.all(Object.values(queues).map((q) => q.close().catch(() => {})));
};
