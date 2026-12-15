import { INestApplication, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '~app/app.module';
import { UserService } from '../../user.service';
import { PrismaService } from '~app/infra/prisma/prisma.service';
import { buildGoogleOauthPayload } from '~test/factories/user/account.factory';
import { createTestUser } from '~test/factories/user/user.factory';
import { v4 as uuidv4 } from 'uuid';
import { UpdateUserProfileDto } from '../../dto/update-user.dto';
import {
  DEFAULT_AVATAR_OBJECT_KEY,
  DEFAULT_PROFILE_PIC_LOCAL_PATH,
} from '~app/infra/object-storage/object-storage.constants';
import { createTestImage } from '~test/factories/shared.factory';

describe('User Service', () => {
  let app: INestApplication;
  let userService: UserService;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.init();

    userService = moduleRef.get(UserService);
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('createUserOauth', () => {
    const userData = buildGoogleOauthPayload();
    const banner: string = 'benner-key';
    const avatar: string = 'avatar-key';

    it('it should create user', async () => {
      const res = await userService.createUserOauth(userData, banner, avatar);

      expect(res).toBeTruthy();

      const createdUser = await prisma.user.findUnique({
        where: { email: userData.email },
        include: { accounts: true, channel: true },
      });

      expect(createdUser).not.toBeNull();
      expect(createdUser?.accounts).toHaveLength(1);
      expect(createdUser?.channel).not.toBeNull();
    });
  });

  describe('findUserProfile', () => {
    const id = uuidv4();

    it('returns user profile when user exists', async () => {
      const user = await createTestUser(prisma);

      const res = await userService.findUserProfile(user.id);

      expect(res).toMatchObject({
        id: user.id,
        email: user.email,
      });
    });

    it('throws NotFoundException when user does not exist', async () => {
      await expect(userService.findUserProfile(id)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateUserProfile', () => {
    const dto: UpdateUserProfileDto = {
      username: 'new Username',
    };

    it('should update user profile', async () => {
      const user = await createTestUser(prisma, {
        profilePicture: DEFAULT_AVATAR_OBJECT_KEY,
      });

      const res = await userService.updateUserProfile(user.id, dto);

      expect(res.id).toBe(user.id);
      expect(res.username).toBe(dto.username);
      expect(res.profilePicture).toContain('X-Amz-Signature');
    });
  });

  describe('updateUserProfilePicture', () => {
    const id = uuidv4();

    it('processes, uploads new profile picture, and returns valid presigned URL', async () => {
      const user = await createTestUser(prisma);
      const file = createTestImage(
        DEFAULT_PROFILE_PIC_LOCAL_PATH,
        'profile-pic',
      );

      const res = await userService.updateUserProfilePicture(user.id, file);

      expect(res.id).toBe(user.id);
      expect(res.profilePicture).toContain('X-Amz-Signature');

      const pictureRes = await fetch(res.profilePicture!);
      expect(pictureRes.status).toBe(200);
    });

    it('throws NotFoundException when user does not exist', async () => {
      const file = createTestImage(
        DEFAULT_PROFILE_PIC_LOCAL_PATH,
        'profile-pic',
      );

      await expect(
        userService.updateUserProfilePicture(id, file),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
