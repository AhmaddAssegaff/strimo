import { PrismaService } from '~app/infra/prisma/prisma.service';
import { createTestChannel } from '../channel/channel.factory';

export async function createTestNotification(
  prisma: PrismaService,
  overrides: Partial<{ title: string; message: string }> = {},
) {
  const { user, channel } = await createTestChannel(prisma);

  const notification = await prisma.notification.create({
    data: {
      userId: user.id,
      title: overrides.title ?? 'Test Notification',
      message: overrides.message ?? 'Test notification message',
    },
  });

  return { user, channel, notification };
}
