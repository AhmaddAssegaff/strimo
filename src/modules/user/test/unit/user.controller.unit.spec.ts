/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { UserController } from '../../user.controller';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { UserService } from '../../user.service';
import { AuthenticatedUser } from '~app/modules/auth/interface/auth.interface';
import { UpdateUserProfileDto } from '../../dto/update-user.dto';
import {
  UpdateUserProfileResult,
  UserProfileResult,
} from '../../interface/user.interface';

describe('UserController', () => {
  let userController: UserController;
  let service: DeepMocked<UserService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    userController = module.get<UserController>(UserController);
    service = module.get(UserService);
  });

  const user: AuthenticatedUser = {
    channelId: 'channelId',
    email: 'email@gmail.com',
    sub: 'userId',
  };
  const updateUserProfileDto: UpdateUserProfileDto = {
    username: 'new username',
  };
  const file: Express.Multer.File = {};

  const userProfileResult: UserProfileResult = {
    id: 'userId',
    email: 'email@gmail.com',
    username: 'username',
    profilePicture: 'profilePictureUrl',
    isEmailVerified: true,
    createdAt: new Date(''),
  };
  const updateUserProfileResult: UpdateUserProfileResult = {
    id: 'userId',
    email: 'email@gmail.com',
    username: 'username',
    profilePicture: 'profilePictureUrl',
    isEmailVerified: true,
    createdAt: new Date(''),
    updatedAt: new Date(''),
    deletedAt: null,
  };

  describe('getUserProfile', () => {
    it('should call userService.findUserProfile and return user profile', async () => {
      service.findUserProfile.mockResolvedValue(userProfileResult);
      const res = await userController.getUserProfile(user);

      expect(service.findUserProfile).toHaveBeenCalledTimes(1);
      expect(service.findUserProfile).toHaveBeenCalledWith(user.sub);
      expect(res).toEqual(userProfileResult);
    });
  });

  describe('updateProfile', () => {
    it('should call userService.updateUserProfile and return upodated user profile', async () => {
      service.updateUserProfile.mockResolvedValue(updateUserProfileResult);
      const res = await userController.updateProfile(
        updateUserProfileDto,
        user,
      );

      expect(service.updateUserProfile).toHaveBeenCalledTimes(1);
      expect(service.updateUserProfile).toHaveBeenCalledWith(
        user.sub,
        updateUserProfileDto,
      );
      expect(res).toEqual(updateUserProfileResult);
    });
  });

  describe('updateProfilePicture', () => {
    it('should call userService.updateUserProfilePicture and return updated user profile pic', async () => {
      service.updateUserProfilePicture.mockResolvedValue(
        updateUserProfileResult,
      );
      const res = await userController.updateProfilePicture(file, user);

      expect(service.updateUserProfilePicture).toHaveBeenCalledTimes(1);
      expect(service.updateUserProfilePicture).toHaveBeenCalledWith(
        user.sub,
        file,
      );
      expect(res).toEqual(updateUserProfileResult);
    });
  });
});
