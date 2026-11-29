import type { Job } from 'bullmq';
import type { TranscodeJob } from '~app/core/worker/video-worker/video-worker.constants';
import type {
  Prisma,
  UPLOAD_STATUS,
  Video,
  Upload,
  UploadChunk,
} from '@prisma/client';

export type VideoForUser = Video;
export type UploadWithChunks = Prisma.UploadGetPayload<{
  include: {
    chunks: true;
  };
}>;
export type UploadWithUploadedChunks = Prisma.UploadGetPayload<{
  include: {
    chunks: {
      select: {
        chunkNumber: true;
        etag: true;
      };
    };
  };
}>;
export type UpdatedUploadChunk = UploadChunk;
export type UpdatedUploadStatus = Upload;
export type AbortUploadTransactionResult = [Video, Upload];

export interface InitiateUploadResult {
  uploadId: string;
  videoId: string;
  multipartUploadId: string;
  chunkSize: number;
  totalChunks: number;
}
export interface FindPresignedUrlForChunkResult {
  uploadId: string;
  chunkNumber: number;
  url: string;
}
export interface RecordChunkSuccessResult {
  success: true;
  chunk: {
    uploadId: string;
    chunkNumber: number;
    etag: string | null;
    byteOffset: number;
    sizeBytes: number;
  };
}
export interface GetUploadStatusResult {
  uploadId: string;
  videoId: string;
  status: UPLOAD_STATUS;
  filename: string;
  sizeBytes: number;
  totalChunks: number;
  uploadedChunksCount: number;
  uploadedChunkNumbers: number[];
  missingChunkNumbers: number[];
}
export interface CompleteUploadResult {
  uploadId: string;
  videoId: string;
  status: UPLOAD_STATUS;
  queue: Job<TranscodeJob>;
  message: string;
}
export interface AbortUploadResult {
  uploadId: string;
  status: UPLOAD_STATUS;
  message: string;
}

export type ValidUpload = UploadWithChunks;
