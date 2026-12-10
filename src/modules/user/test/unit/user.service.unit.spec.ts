/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { UserService } from '../../user.service';
import { beforeEach, describe, expect, it } from 'vitest';
import { UserRepository } from '../../user.repository';
import { createMock, DeepMocked } from '@golevelup/ts-vitest';
import { ProfilePictureStorageService } from '~app/core/storage/profile-picture/profile-picture-storage.service';
import { UserOauthGoogle } from '~app/modules/auth/interface/auth.interface';
import {
  CreateUserOauthResult,
  UpdateUserProfileResult,
  UserProfileResult,
} from '../../interface/user.interface';
import { NotFoundException } from '@nestjs/common';
import { UpdateUserProfileDto } from '../../dto/update-user.dto';

describe('UserService', () => {
  let userService: UserService;
  let userRepo: DeepMocked<UserRepository>;
  let profilePicStorage: DeepMocked<ProfilePictureStorageService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UserService],
    })
      .useMocker((token) => {
        if (typeof token === 'function') {
          return createMock(token);
        }
      })
      .compile();

    userService = module.get<UserService>(UserService);
    userRepo = module.get(UserRepository);
    profilePicStorage = module.get(ProfilePictureStorageService);
  });

  const userData: UserOauthGoogle = {
    email: 'email@gmail.com',
    googleId: 'googleId',
    name: 'name',
    picture: 'pic url',
  };
  const presignedUrl = 'url';
  const bannerKey: string = 'bannerKey';
  const avatarKey: string = 'avatarKey';
  const userId: string = 'userId';

  const createUserOauthResult: CreateUserOauthResult = {
    email: 'email',
    id: 'id',
    channel: {
      id: 'id',
    },
  };
  const userProfileResult: UserProfileResult = {
    id: 'id',
    email: 'email@gmial.com',
    username: 'username',
    profilePicture: 'pic url',
    isEmailVerified: true,
    createdAt: new Date(''),
  };

  const updateUserProfileDto: UpdateUserProfileDto = {
    username: 'newUsername',
  };
  const updateUserProfileResult: UpdateUserProfileResult = {
    id: 'id',
    username: 'username',
    email: 'email@gmail.com',
    profilePicture: 'pic url',
    isEmailVerified: true,
    createdAt: new Date(''),
    updatedAt: new Date(''),
    deletedAt: null,
  };

  describe('createUserOauth', () => {
    it('should call userRepo.insertOauthUser with userData banner and avatar', async () => {
      userRepo.insertOauthUser.mockResolvedValue(createUserOauthResult);

      const res = await userService.createUserOauth(
        userData,
        bannerKey,
        avatarKey,
      );

      expect(userRepo.insertOauthUser).toHaveBeenCalledTimes(1);
      expect(userRepo.insertOauthUser).toHaveBeenCalledWith(
        userData,
        bannerKey,
        avatarKey,
      );
      expect(res).toEqual(createUserOauthResult);
    });
  });

  describe('findUserProfile', () => {
    it('should call userRepo.selectUserProfile with userId', async () => {
      userRepo.selectUserProfile.mockResolvedValue(userProfileResult);

      const res = await userService.findUserProfile(userId);

      expect(userRepo.selectUserProfile).toHaveBeenCalledTimes(1);
      expect(userRepo.selectUserProfile).toHaveBeenCalledWith(userId);
      expect(res).toEqual(userProfileResult);
    });

    it('should throw NotFoundException when user not exist', async () => {
      userRepo.selectUserProfile.mockResolvedValue(null);

      await expect(userService.findUserProfile(userId)).rejects.toThrow(
        new NotFoundException('user not found'),
      );

      expect(userRepo.selectUserProfile).toHaveBeenCalledTimes(1);
      expect(userRepo.selectUserProfile).toHaveBeenCalledWith(userId);
    });
  });

  describe('updateUserProfile', () => {
    it('should call userRepo.updateUserProfile and profilePictureStorage.getProfilePictureUrl', async () => {
      userRepo.updateUserProfile.mockResolvedValue(updateUserProfileResult);
      profilePicStorage.getProfilePictureUrl.mockResolvedValue(presignedUrl);

      const res = await userService.updateUserProfile(
        userId,
        updateUserProfileDto,
      );

      expect(userRepo.updateUserProfile).toHaveBeenCalledTimes(1);
      expect(userRepo.updateUserProfile).toHaveBeenCalledWith(
        userId,
        updateUserProfileDto,
      );
      expect(profilePicStorage.getProfilePictureUrl).toHaveBeenCalledTimes(1);
      expect(profilePicStorage.getProfilePictureUrl).toHaveBeenCalledWith(
        updateUserProfileResult.profilePicture,
      );
      expect(res).toEqual({
        ...updateUserProfileResult,
        profilePicture: presignedUrl,
      });
    });
  });

  describe('updateUserProfilePicture', () => {
    it('should upload new profile picture, and delete old profile picture', async () => {
      const oldProfilePicture = {
        ...userProfileResult,
        profilePicture: 'old-profile-picture-key',
      };

      const uploadedPicture = {
        objectName: 'new-profile-picture',
        presignedUrl: 'url',
      };

      userRepo.selectUserProfile.mockResolvedValue(oldProfilePicture);
      profilePicStorage.processAndUpload.mockResolvedValue(uploadedPicture);
      userRepo.updateUserProfilePicture.mockResolvedValue(
        updateUserProfileResult,
      );

      const res = await userService.updateUserProfilePicture(userId, File);

      expect(userRepo.selectUserProfile).toHaveBeenCalledTimes(1);
      expect(userRepo.selectUserProfile).toHaveBeenCalledWith(userId);

      expect(profilePicStorage.processAndUpload).toHaveBeenCalledTimes(1);
      expect(profilePicStorage.processAndUpload).toHaveBeenCalledWith(
        userId,
        File,
      );

      expect(userRepo.updateUserProfilePicture).toHaveBeenCalledTimes(1);
      expect(userRepo.updateUserProfilePicture).toHaveBeenCalledWith(
        userId,
        uploadedPicture.objectName,
      );

      expect(profilePicStorage.deleteProfilePicture).toHaveBeenCalledTimes(1);
      expect(profilePicStorage.deleteProfilePicture).toHaveBeenCalledWith(
        oldProfilePicture.profilePicture,
      );

      expect(res).toEqual({
        ...updateUserProfileResult,
        profilePicture: uploadedPicture.presignedUrl,
      });
    });

    it('should throw NotFoundException when user profile does not exist', async () => {
      userRepo.selectUserProfile.mockResolvedValue(null);

      await expect(
        userService.updateUserProfilePicture(userId, File),
      ).rejects.toThrow(new NotFoundException('Profile picture not found'));

      expect(userRepo.selectUserProfile).toHaveBeenCalledTimes(1);
      expect(userRepo.selectUserProfile).toHaveBeenCalledWith(userId);

      expect(profilePicStorage.processAndUpload).not.toHaveBeenCalled();
      expect(userRepo.updateUserProfilePicture).not.toHaveBeenCalled();
      expect(profilePicStorage.deleteProfilePicture).not.toHaveBeenCalled();
    });

    it('should upload new profile picture and call deleteProfilePicture even when old profile picture is null', async () => {
      const userWithoutProfilePicture = {
        ...userProfileResult,
        profilePicture: null,
      };

      const uploadedPicture = {
        objectName: 'new-profile-picture',
        presignedUrl: 'url',
      };

      userRepo.selectUserProfile.mockResolvedValue(userWithoutProfilePicture);
      profilePicStorage.processAndUpload.mockResolvedValue(uploadedPicture);
      userRepo.updateUserProfilePicture.mockResolvedValue(
        updateUserProfileResult,
      );

      const res = await userService.updateUserProfilePicture(userId, File);

      expect(userRepo.selectUserProfile).toHaveBeenCalledWith(userId);
      expect(profilePicStorage.processAndUpload).toHaveBeenCalledWith(
        userId,
        File,
      );
      expect(userRepo.updateUserProfilePicture).toHaveBeenCalledWith(
        userId,
        uploadedPicture.objectName,
      );

      expect(profilePicStorage.deleteProfilePicture).toHaveBeenCalledTimes(1);
      expect(profilePicStorage.deleteProfilePicture).toHaveBeenCalledWith(null);
      expect(res).toEqual({
        ...updateUserProfileResult,
        profilePicture: uploadedPicture.presignedUrl,
      });
    });
  });
});
