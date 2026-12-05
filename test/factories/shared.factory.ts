import type { Channel, User } from '@prisma/client';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import type { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import { createTestChannel } from './channel/channel.factory';

export function toAuthenticatedUser(
  user: User,
  channel: Pick<Channel, 'id'>,
): AuthenticatedUser {
  return {
    sub: user.id,
    email: user.email,
    channelId: channel.id,
  };
}

export async function createTestAuthenticatedUser(
  prisma: PrismaService,
): Promise<AuthenticatedUser> {
  const { user, channel } = await createTestChannel(prisma);
  return toAuthenticatedUser(user, channel);
}
