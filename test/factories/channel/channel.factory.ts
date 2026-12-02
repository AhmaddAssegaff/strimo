import { v4 as uuidv4 } from 'uuid';
import {
  DEFAULT_AVATAR_OBJECT_KEY,
  DEFAULT_BANNER_OBJECT_KEY,
} from '~app/infra/object-storage/object-storage.constants';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export async function createTestChannel(prisma: PrismaService) {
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

  return { user, channel };
}

export function createTestImage(path: string): Express.Multer.File {
  const buffer = readFileSync(resolve(process.cwd(), path));

  return {
    fieldname: 'banner',
    originalname: 'banner.png',
    encoding: '7bit',
    mimetype: 'image/png',
    size: buffer.length,
    buffer,
  } as Express.Multer.File;
}
