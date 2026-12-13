import { v4 as uuidv4 } from 'uuid';
import { Prisma } from '@prisma/client';
import { PrismaService } from '~app/infra/prisma/prisma.service';

export async function createTestUser(
  prisma: PrismaService,
  overrides: Partial<Prisma.UserUncheckedCreateInput> = {},
) {
  const id = uuidv4();

  return prisma.user.create({
    data: {
      email: `test-${id}@example.com`,
      username: `test-${id.slice(0, 8)}`,
      profilePicture: null,
      isEmailVerified: true,
      ...overrides,
    },
  });
}
