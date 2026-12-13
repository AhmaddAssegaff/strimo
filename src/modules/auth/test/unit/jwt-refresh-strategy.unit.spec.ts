/* eslint-disable @typescript-eslint/unbound-method */
import { createMock, type DeepMocked } from '@golevelup/ts-vitest';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { CONSTANTS } from 'src/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtRefreshStrategy } from '../../strategies/jwt-refresh.strategy';
import {
  AuthenticatedUser,
  JwtAuthPayload,
} from '../../interface/auth.interface';

describe('JwtRefreshStrategy', () => {
  let strategy: JwtRefreshStrategy;
  let configService: DeepMocked<ConfigService>;

  beforeEach(async () => {
    vi.clearAllMocks();

    configService = createMock<ConfigService>();
    configService.getOrThrow.mockReturnValue('test-refresh-secret');

    const moduleRef = await Test.createTestingModule({
      providers: [
        JwtRefreshStrategy,
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    strategy = moduleRef.get<JwtRefreshStrategy>(JwtRefreshStrategy);
  });

  it('should be defined and read refresh secret from ConfigService', () => {
    expect(strategy).toBeDefined();
    expect(configService.getOrThrow).toHaveBeenCalledWith(
      CONSTANTS.AUTH.AUTH_JWT_REFRESH_TOKEN_SECRET,
    );
  });

  it('should map JwtAuthPayload to AuthenticatedUser in validate()', () => {
    const payload: JwtAuthPayload = {
      sub: 'user-123',
      channelId: 'channel-456',
      email: 'user@example.com',
    };

    const result: AuthenticatedUser = strategy.validate(payload);

    expect(result).toEqual({
      sub: 'user-123',
      channelId: 'channel-456',
      email: 'user@example.com',
    });
  });
});
