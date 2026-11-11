// frontend/lib/queue/InMemoryQueue.ts
import { QueueProvider, DetectionJob } from "./QueueProvider";

/**
 * Simple in-process queue for development / low-volume use.
 * Swap this for BullMQQueue once Redis is available — call sites don't change.
 */
class InMemoryQueue implements QueueProvider {
  private handler: ((job: DetectionJob) => Promise<void>) | null = null;
  private queue: DetectionJob[] = [];
  private processing = false;

  onJob(handler: (job: DetectionJob) => Promise<void>) {
    this.handler = handler;
  }

  async enqueue(job: DetectionJob) {
    this.queue.push(job);
    this.processNext();
  }

  private async processNext() {
    if (this.processing || !this.handler) return;
    const job = this.queue.shift();
    if (!job) return;

    this.processing = true;
    try {
      await this.handler(job);
    } finally {
      this.processing = false;
      this.processNext();
    }
  }
}

export const queue = new InMemoryQueue();


// frontend/lib/queue/BullMQQueue.ts
// FUTURE: implement when Redis is provisioned.
// import { Queue, Worker } from "bullmq";
// import { QueueProvider, DetectionJob } from "./QueueProvider";
//
// export class BullMQQueue implements QueueProvider {
//   private queue = new Queue<DetectionJob>("detections", {
//     connection: { host: process.env.REDIS_HOST, port: 6379 },
//   });
//
//   async enqueue(job: DetectionJob) {
//     await this.queue.add("detect", job);
//   }
//
//   onJob(handler: (job: DetectionJob) => Promise<void>) {
//     new Worker<DetectionJob>("detections", async (job) => handler(job.data), {
//       connection: { host: process.env.REDIS_HOST, port: 6379 },
//     });
//   }
// }
//
// To switch: change `export const queue = new InMemoryQueue()` to
// `export const queue = new BullMQQueue()` — DetectionService stays unchanged.