import { Prisma } from '@prisma/client';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { createTestChannel } from '../channel/channel.factory';

export default async function createTestVideo(
  prisma: PrismaService,
  overrides: Partial<Prisma.VideoUncheckedCreateInput> = {},
) {
  const { channel, user } = await createTestChannel(prisma);

  const video = await prisma.video.create({
    data: {
      channelId: channel.id,
      description: 'description',
      title: 'title',
      ...overrides,
    },
  });

  return { user, video, channel };
}
