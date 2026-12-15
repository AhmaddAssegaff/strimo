/* eslint-disable @typescript-eslint/unbound-method */

import { getQueueToken } from '@nestjs/bullmq';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { AuthService } from '../../auth.service';
import { UserService } from '~app/modules/user/user.service';
import {
  AuthenticatedUser,
  JwtAuthPayload,
  OauthGoogleResult,
  RefreshTokenResult,
  UserOauthGoogle,
} from '../../interface/auth.interface';
import { CONSTANTS } from '~app/config';
import { CreateUserOauthResult } from '~app/modules/user/interface/user.interface';
import { AvatarStorageService } from '~app/core/storage/avatar/avatar-storage.service';
import { BannerStorageService } from '~app/core/storage/banner/banner-storage.service';
import { ProfilePictureStorageService } from '~app/core/storage/profile-picture/profile-picture-storage.service';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_EMAIL_PROCESSING_QUEUE_NAME } from '~app/core/queue/queue.constant';

describe('AuthService', () => {
  let authService: AuthService;
  let jwtService: DeepMocked<JwtService>;
  let userService: DeepMocked<UserService>;
  let avatar: DeepMocked<AvatarStorageService>;
  let banner: DeepMocked<BannerStorageService>;
  let profilePicture: DeepMocked<ProfilePictureStorageService>;
  let emailProcessingQueue: { add: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    emailProcessingQueue = {
      add: vi.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: vi.fn((key: string) => {
              switch (key) {
                case CONSTANTS.AUTH.AUTH_JWT_ACCESS_TOKEN_SECRET:
                  return 'access-secret';
                case CONSTANTS.AUTH.AUTH_JWT_ACCESS_TOKEN_EXPIRES_IN:
                  return 3600;
                case CONSTANTS.AUTH.AUTH_JWT_REFRESH_TOKEN_SECRET:
                  return 'refresh-secret';
                case CONSTANTS.AUTH.AUTH_JWT_REFRESH_TOKEN_EXPIRES_IN:
                  return 86400;
              }
            }),
          },
        },
        {
          provide: getQueueToken(SEND_EMAIL_PROCESSING_QUEUE_NAME),
          useValue: emailProcessingQueue,
        },
      ],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    authService = module.get<AuthService>(AuthService);
    jwtService = module.get(JwtService);
    userService = module.get(UserService);
    avatar = module.get(AvatarStorageService);
    banner = module.get(BannerStorageService);
    profilePicture = module.get(ProfilePictureStorageService);
  });

  describe('googleOauth', () => {
    const userGoogle: UserOauthGoogle = {
      email: 'dev@example.com',
      googleId: 'google-123',
      name: 'Dev User',
      picture: 'https://example.com/photo.jpg',
    };

    const createdUser: CreateUserOauthResult = {
      id: '59c0d2a4-db55-4df7-8a62-0b0311dd8a8e',
      email: 'email@gmail.com',
      channel: {
        id: '8578910b-e045-4163-bedd-032015494250',
      },
    };

    const expectedPayload: JwtAuthPayload = {
      sub: createdUser.id,
      channelId: createdUser.channel.id,
      email: createdUser.email,
    };

    const expectedResult: OauthGoogleResult = {
      tokens: {
        accessToken: 'mocked-access-token',
        refreshToken: 'mocked-refresh-token',
      },
    };

    it('should create or find user oauth, sign both access and refresh tokens', async () => {
      banner.getDefaultKey.mockReturnValue('default-banner.png');
      avatar.getDefaultKey.mockReturnValue('default-avatar.png');
      profilePicture.getDefaultKey.mockReturnValue('default-profile.png');
      userService.createUserOauth.mockResolvedValue(createdUser);

      jwtService.sign
        .mockReturnValueOnce(expectedResult.tokens.accessToken)
        .mockReturnValueOnce(expectedResult.tokens.refreshToken);

      const actualResult = await authService.googleOauth(userGoogle);

      expect(banner.getDefaultKey).toHaveBeenCalledTimes(1);
      expect(avatar.getDefaultKey).toHaveBeenCalledTimes(1);
      expect(profilePicture.getDefaultKey).toHaveBeenCalledTimes(1);

      expect(emailProcessingQueue.add).toHaveBeenCalledTimes(1);
      expect(emailProcessingQueue.add).toHaveBeenCalledWith(
        SEND_EMAIL_PROCESSING_QUEUE_NAME,
        {
          email: userGoogle.email,
        },
      );
      expect(userService.createUserOauth).toHaveBeenCalledTimes(1);
      expect(userService.createUserOauth).toHaveBeenCalledWith(
        userGoogle,
        'default-banner.png',
        'default-avatar.png',
        'default-profile.png',
      );

      expect(jwtService.sign).toHaveBeenCalledTimes(2);
      expect(jwtService.sign).toHaveBeenNthCalledWith(1, expectedPayload, {
        algorithm: 'HS256',
        secret: 'access-secret',
        expiresIn: 3600,
      });
      expect(jwtService.sign).toHaveBeenNthCalledWith(2, expectedPayload, {
        algorithm: 'HS256',
        secret: 'refresh-secret',
        expiresIn: 86400,
      });

      expect(actualResult).toEqual(expectedResult);
    });
  });

  describe('refreshToken', () => {
    const user: AuthenticatedUser = {
      sub: 'user-uuid-123',
      channelId: 'channel-uuid-456',
      email: 'dev@example.com',
    };

    const expectedPayload: JwtAuthPayload = {
      sub: user.sub,
      channelId: user.channelId,
      email: user.email,
    };

    const expectedResult: RefreshTokenResult = {
      token: {
        accessToken: 'accessToken',
      },
    };

    it('should generate a new access token', () => {
      jwtService.sign.mockReturnValue(expectedResult.token.accessToken);

      const actualResult = authService.refreshToken(user);

      expect(jwtService.sign).toHaveBeenCalledTimes(1);
      expect(jwtService.sign).toHaveBeenCalledWith(expectedPayload, {
        algorithm: 'HS256',
        secret: 'access-secret',
        expiresIn: 3600,
      });

      expect(actualResult).toEqual(expectedResult);
    });
  });
});
