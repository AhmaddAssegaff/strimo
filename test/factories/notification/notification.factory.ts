import { PrismaService } from '~app/infra/prisma/prisma.service';
import { v4 as uuidv4 } from 'uuid';
import {
  DEFAULT_AVATAR_OBJECT_KEY,
  DEFAULT_BANNER_OBJECT_KEY,
} from '~app/infra/object-storage/object-storage.constants';

export default async function createTestNotification(prisma: PrismaService) {
  const id = uuidv4();

  const user = await prisma.user.create({
    data: {
      email: `test-${id}@example.com`,
      username: `test-${id}`,
      profilePicture: null,
      isEmailVerified: true,
    },
  });

  const channel = await prisma.channel.create({
    data: {
      userId: user.id,
      title: 'Test Channel',
      description: 'Test channel description',
      banner: DEFAULT_BANNER_OBJECT_KEY,
      avatar: DEFAULT_AVATAR_OBJECT_KEY,
    },
  });

  const notification = await prisma.notification.create({
    data: {
      userId: user.id,
      message: 'message',
      title: 'title',
    },
  });

  return { user, channel, notification };
}
