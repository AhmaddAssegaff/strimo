import { v4 as uuidv4 } from 'uuid';
import { Prisma } from '@prisma/client';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { UserOauthGoogle } from '~app/modules/auth/interface/auth.interface';
import { createTestUser } from './user.factory';

export async function createTestAccount(
  prisma: PrismaService,
  overrides: Partial<Prisma.UserAccountUncheckedCreateInput> = {},
) {
  const user = overrides.userId
    ? await prisma.user.findUniqueOrThrow({ where: { id: overrides.userId } })
    : await createTestUser(prisma);

  const account = await prisma.userAccount.create({
    data: {
      userId: user.id,
      provider: 'google',
      providerId: `provider-${uuidv4()}`,
      ...overrides,
    },
  });

  return { user, account };
}

export function buildGoogleOauthPayload(
  overrides: Partial<UserOauthGoogle> = {},
): UserOauthGoogle {
  const id = uuidv4();

  return {
    email: `oauth-${id}@example.com`,
    googleId: `google-${id}`,
    name: `User ${id.slice(0, 8)}`,
    picture: 'picture-url',
    ...overrides,
  };
}
