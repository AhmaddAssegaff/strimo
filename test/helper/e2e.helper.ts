import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { expect } from 'vitest';
import { AppModule } from '~app/app.module';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { GoogleAuthGuard } from '~app/modules/auth/guard/oauth-google.guard';
import {
  AuthenticatedUser,
  OauthGoogleResult,
  UserOauthGoogle,
} from '~app/modules/auth/interface/auth.interface';
import { v4 as uuidV4 } from 'uuid';

export const defaultMockGoogleUser: UserOauthGoogle = {
  googleId: 'google-id-e2e-test',
  picture: 'https://example.com/avatar.png',
  email: 'e2e-test@example.com',
  name: 'Test User',
};

export function createUniqueGoogleUser(prefix = 'e2e'): UserOauthGoogle {
  const id = uuidV4();
  return {
    googleId: `${prefix}-google-${id}`,
    picture: 'https://example.com/avatar.png',
    email: `${prefix}-${id}@example.com`,
    name: `Test User ${id}`,
  };
}

function decodeJwtPayload(token: string): AuthenticatedUser {
  const payloadBase64Url = token.split('.')[1];
  if (!payloadBase64Url) {
    throw new Error('Invalid JWT format');
  }
  const json = Buffer.from(payloadBase64Url, 'base64url').toString('utf8');
  return JSON.parse(json) as AuthenticatedUser;
}

export interface E2eContext {
  app: INestApplication<App>;
  prisma: PrismaService;
  currentUser: AuthenticatedUser | null;
  getAccessToken: (user?: UserOauthGoogle) => Promise<string>;
  close: () => Promise<void>;
}

export async function createE2eContext(
  initialUser: UserOauthGoogle = defaultMockGoogleUser,
): Promise<E2eContext> {
  let currentUser = initialUser;
  let user: AuthenticatedUser | null = null;

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideGuard(GoogleAuthGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        req.user = currentUser;
        return true;
      },
    })
    .compile();

  const app = moduleRef.createNestApplication();
  const prisma = moduleRef.get(PrismaService);

  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  await app.init();

  async function getAccessToken(): Promise<string> {
    const callbackRes = await request(app.getHttpServer())
      .get('/api/v1/auth/oauth/google/callback')
      .expect(200);

    const body = callbackRes.body as OauthGoogleResult;
    expect(body.tokens.accessToken).toBeTruthy();
    user = decodeJwtPayload(body.tokens.accessToken);
    return body.tokens.accessToken;
  }

  async function close(): Promise<void> {
    await app.close();
  }

  return {
    app,
    prisma,
    get currentUser() {
      return user;
    },
    getAccessToken,
    close,
  };
}

export interface TestFilePayload {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

const validPngBuffer = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
);

const invalidTextBuffer = Buffer.from('not-an-image');

export function createTestPngFile(
  filename = 'test-image.png',
): TestFilePayload {
  return {
    buffer: validPngBuffer,
    filename,
    contentType: 'image/png',
  };
}
export function createInvalidFile(
  filename = 'notes.txt',
  contentType = 'text/plain',
): TestFilePayload {
  return {
    buffer: invalidTextBuffer,
    filename,
    contentType,
  };
}
