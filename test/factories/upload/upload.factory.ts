import { v4 as uuidv4 } from 'uuid';
import {
  CHUNK_STATUS,
  Prisma,
  UPLOAD_STATUS,
  UPLOAD_TYPE,
  VIDEO_STATUS,
} from '@prisma/client';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import createTestVideo from '../video/video.factory';

const MB = 1024 * 1024;

export async function createTestUpload(
  prisma: PrismaService,
  overrides: Partial<Prisma.UploadUncheckedCreateInput> & {
    channelId?: string;
    videoStatus?: VIDEO_STATUS;
    uploadedChunkNumbers?: number[];
  } = {},
) {
  const {
    channelId,
    videoStatus,
    uploadedChunkNumbers = [],
    ...uploadOverrides
  } = overrides;

  const { user, channel, video } = uploadOverrides.videoId
    ? {
      user: null,
      channel: null,
      video: await prisma.video.findUniqueOrThrow({
        where: { id: uploadOverrides.videoId },
      }),
    }
    : await createTestVideo(prisma, {
      ...(channelId ? { channelId } : {}),
      ...(videoStatus ? { status: videoStatus } : {}),
    });

  const uploadId = uploadOverrides.id ?? uuidv4();
  const sizeBytes = Number(uploadOverrides.sizeBytes ?? 16 * MB);
  const chunkSize = uploadOverrides.chunkSize ?? 8 * MB;
  const totalChunks =
    uploadOverrides.totalChunks ?? Math.ceil(sizeBytes / chunkSize);

  const chunksData = Array.from({ length: totalChunks }, (_, index) => {
    const chunkNumber = index + 1;
    const byteOffset = BigInt(index) * BigInt(chunkSize);
    const isLastChunk = chunkNumber === totalChunks;
    const currentSizeBytes = isLastChunk
      ? sizeBytes - Number(byteOffset)
      : chunkSize;
    const isUploaded = uploadedChunkNumbers.includes(chunkNumber);

    return {
      chunkNumber,
      byteOffset,
      sizeBytes: currentSizeBytes,
      status: isUploaded ? CHUNK_STATUS.UPLOADED : CHUNK_STATUS.PENDING,
      etag: isUploaded ? `"test-etag-${chunkNumber}"` : null,
      sha256: isUploaded ? 'dGVzdC1zaGEyNTY=' : null,
    };
  });

  const upload = await prisma.upload.create({
    data: {
      id: uploadId,
      userId: uploadOverrides.userId ?? user?.id ?? '',
      videoId: video.id,
      tempObjectKey: uploadOverrides.tempObjectKey ?? uploadId,
      filename: uploadOverrides.filename ?? 'sample.mp4',
      mimeType: uploadOverrides.mimeType ?? 'video/mp4',
      sizeBytes: BigInt(sizeBytes),
      chunkSize,
      totalChunks,
      uploadType: uploadOverrides.uploadType ?? UPLOAD_TYPE.MULTIPART,
      status:
        uploadOverrides.status ??
        (uploadedChunkNumbers.length > 0
          ? UPLOAD_STATUS.UPLOADING
          : UPLOAD_STATUS.PENDING),
      multipartUploadId:
        uploadOverrides.multipartUploadId ?? `multipart-${uuidv4()}`,
      chunks: {
        createMany: {
          data: chunksData,
        },
      },
      ...uploadOverrides,
    },
    include: {
      chunks: {
        orderBy: { chunkNumber: 'asc' },
      },
    },
  });

  return { user, channel, video, upload };
}
