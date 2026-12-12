import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '~app/app.module';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { AuthService } from '../../auth.service';
import {
  buildGoogleOauthPayload,
  createTestAccount,
} from '~test/factories/user/account.factory';
import { createTestChannel } from '~test/factories/channel/channel.factory';
import { createTestUser } from '~test/factories/user/user.factory';
import { createTestAuthenticatedUser } from '~test/factories/shared.factory';

describe('AuthService', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authService: AuthService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = moduleRef.get(PrismaService);
    authService = moduleRef.get(AuthService);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('googleOauth', () => {
    it('creates user, google account, and channel on first login', async () => {
      const oauthUser = buildGoogleOauthPayload();

      const res = await authService.googleOauth(oauthUser);

      expect(res.tokens.accessToken).not.toBeNull();
      expect(res.tokens.refreshToken).not.toBeNull();

      const createdUser = await prisma.user.findUnique({
        where: { email: oauthUser.email },
        include: { accounts: true, channel: true },
      });

      expect(createdUser).not.toBeNull();
      expect(createdUser?.username).toBe(oauthUser.name);
      expect(createdUser?.accounts).toHaveLength(1);
      expect(createdUser?.channel).not.toBeNull();
    });

    it('logs in existing google user without creating duplicate records', async () => {
      const oauthUser = buildGoogleOauthPayload();

      const user = await createTestUser(prisma, {
        email: oauthUser.email,
        username: oauthUser.name,
      });

      await createTestAccount(prisma, {
        userId: user.id,
        provider: 'google',
        providerId: oauthUser.googleId,
      });

      const { channel } = await createTestChannel(prisma, {
        userId: user.id,
      });

      const res = await authService.googleOauth(oauthUser);

      expect(res.tokens.accessToken).not.toBeNull();
      expect(res.tokens.refreshToken).not.toBeNull();

      const existingUser = await prisma.user.findUnique({
        where: { id: user.id },
        include: { accounts: true, channel: true },
      });

      expect(existingUser?.accounts).toHaveLength(1);
      expect(existingUser?.channel?.id).toBe(channel.id);
    });
  });

  describe('refreshToken', () => {
    it('returns a new accessToken for authenticated user', async () => {
      const user = await createTestAuthenticatedUser(prisma);

      const res = authService.refreshToken(user);

      expect(res.token.accessToken).not.toBeNull();
    });
  });
});
