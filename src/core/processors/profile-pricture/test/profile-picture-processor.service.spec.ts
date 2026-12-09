import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProfilePictureProcessorService } from '../profile-picture.processor.service';

describe('ProfilePictureProcessorService', () => {
  let processor: ProfilePictureProcessorService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [ProfilePictureProcessorService],
    }).compile();

    processor = moduleRef.get<ProfilePictureProcessorService>(
      ProfilePictureProcessorService,
    );
  });

  describe('adjustAspectRatio', () => {
    it('should resize and crop image to target width and height with cover fit', async () => {
      const sourcePng = await sharp({
        create: {
          width: 1200,
          height: 600,
          channels: 3,
          background: { r: 30, g: 144, b: 255 },
        },
      })
        .png()
        .toBuffer();

      const result = await processor.adjustAspectRatio(sourcePng, 400, 400);
      const meta = await sharp(result).metadata();

      expect(meta.width).toBe(400);
      expect(meta.height).toBe(400);
      expect(meta.format).toBe('png');
    });

    it('should use default width and height from FILE_RULES when omitted', async () => {
      const sourcePng = await sharp({
        create: {
          width: 1000,
          height: 1000,
          channels: 3,
          background: { r: 200, g: 100, b: 50 },
        },
      })
        .png()
        .toBuffer();

      const result = await processor.adjustAspectRatio(sourcePng);
      const meta = await sharp(result).metadata();

      expect(meta.width).toBeDefined();
      expect(meta.height).toBeDefined();
      expect(meta.width).toBe(meta.height);
    });

    it('should throw an error when given an invalid buffer', async () => {
      await expect(
        processor.adjustAspectRatio(Buffer.from('invalid-image'), 200, 200),
      ).rejects.toThrow();
    });
  });

  describe('convertToWebp', () => {
    it('should convert image buffer to webp format and preserve dimensions', async () => {
      const sourcePng = await sharp({
        create: {
          width: 320,
          height: 240,
          channels: 4,
          background: { r: 0, g: 200, b: 100, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      const result = await processor.convertToWebp(sourcePng, 85);
      const meta = await sharp(result).metadata();

      expect(meta.format).toBe('webp');
      expect(meta.width).toBe(320);
      expect(meta.height).toBe(240);
    });

    it('should produce a valid webp buffer when using default quality', async () => {
      const sourceJpeg = await sharp({
        create: {
          width: 500,
          height: 500,
          channels: 3,
          background: { r: 120, g: 120, b: 120 },
        },
      })
        .jpeg()
        .toBuffer();

      const result = await processor.convertToWebp(sourceJpeg);
      const meta = await sharp(result).metadata();

      expect(meta.format).toBe('webp');
    });

    it('should throw an error when given an invalid buffer', async () => {
      await expect(
        processor.convertToWebp(Buffer.from('invalid-image')),
      ).rejects.toThrow();
    });
  });
});
