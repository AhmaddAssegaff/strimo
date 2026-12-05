import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Prisma } from '@prisma/client';
import {
  DEFAULT_AVATAR_OBJECT_KEY,
  DEFAULT_BANNER_OBJECT_KEY,
} from '~app/infra/object-storage/object-storage.constants';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { createTestUser } from '../user/user.factory';

export async function createTestChannel(
  prisma: PrismaService,
  overrides: Partial<Prisma.ChannelUncheckedCreateInput> = {},
) {
  const user = overrides.userId
    ? await prisma.user.findUniqueOrThrow({ where: { id: overrides.userId } })
    : await createTestUser(prisma);

  const channel = await prisma.channel.create({
    data: {
      userId: user.id,
      title: 'Test Channel',
      description: 'Test channel description',
      banner: DEFAULT_BANNER_OBJECT_KEY,
      avatar: DEFAULT_AVATAR_OBJECT_KEY,
      ...overrides,
    },
  });

  return { user, channel };
}

export function createTestImage(
  path: string,
  fieldname: 'banner' | 'avatar' = 'banner',
): Express.Multer.File {
  const buffer = readFileSync(resolve(process.cwd(), path));

  return {
    fieldname,
    originalname: `${fieldname}.png`,
    encoding: '7bit',
    mimetype: 'image/png',
    size: buffer.length,
    buffer,
  } as Express.Multer.File;
}
