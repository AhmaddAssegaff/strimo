/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, type DeepMocked } from '@golevelup/ts-vitest';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Profile } from 'passport-google-oauth20';
import { CONSTANTS } from 'src/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OauthGoogleStrategy } from '../../strategies/oauth-google.strategy';

describe('OauthGoogleStrategy', () => {
  let strategy: OauthGoogleStrategy;
  let configService: DeepMocked<ConfigService>;

  beforeEach(async () => {
    vi.clearAllMocks();

    configService = createMock<ConfigService>();
    configService.getOrThrow.mockReturnValue('oauth-google-key');

    const moduleRef = await Test.createTestingModule({
      providers: [
        OauthGoogleStrategy,
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    strategy = moduleRef.get<OauthGoogleStrategy>(OauthGoogleStrategy);
  });

  it('should be defined and read Google OAuth config keys', () => {
    expect(strategy).toBeDefined();
    expect(configService.getOrThrow).toHaveBeenCalledTimes(3);
    expect(configService.getOrThrow).toHaveBeenCalledWith(
      CONSTANTS.GOOGLE.OAUTH_GOOGLE_CLIENT_ID,
    );
    expect(configService.getOrThrow).toHaveBeenCalledWith(
      CONSTANTS.GOOGLE.OAUTH_GOOGLE_CLIENT_SECRET,
    );
    expect(configService.getOrThrow).toHaveBeenCalledWith(
      CONSTANTS.GOOGLE.OAUTH_GOOGLE_CALLBACK_URL,
    );
  });

  it('should map Google Profile to user object in validate()', () => {
    const profile = {
      id: 'google-id-123',
      displayName: 'Budi Santoso',
      emails: [{ value: 'budi@example.com', verified: true }],
      photos: [{ value: 'https://example.com/photo.jpg' }],
    } as Profile;

    const result = strategy.validate(
      'mock-access-token',
      'mock-refresh-token',
      profile,
    );

    expect(result).toEqual({
      googleId: 'google-id-123',
      email: 'budi@example.com',
      name: 'Budi Santoso',
      picture: 'https://example.com/photo.jpg',
    });
  });

  it('should handle missing optional email and photo fields gracefully', () => {
    const profile = {
      id: 'google-id-456',
      displayName: 'Siti',
      emails: [],
      photos: undefined,
    } as unknown as Profile;

    const result = strategy.validate(
      'mock-access-token',
      'mock-refresh-token',
      profile,
    );

    expect(result).toEqual({
      googleId: 'google-id-456',
      email: undefined,
      name: 'Siti',
      picture: undefined,
    });
  });
});
