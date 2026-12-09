export interface DetectionJob {
  detectionId: string;
  fileUrl: string;
  modelVersion: string;
}

export interface QueueProvider {
  enqueue(job: DetectionJob): Promise<void>;
  onJob(handler: (job: DetectionJob) => Promise<void>): void;
}
