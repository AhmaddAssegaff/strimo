import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import { BannerProcessorService } from '../banner-processor.service';

describe('BannerProcessorService', () => {
  let BannerProcessor: BannerProcessorService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [BannerProcessorService],
    }).compile();

    BannerProcessor = moduleRef.get<BannerProcessorService>(
      BannerProcessorService,
    );
  });

  describe('process', () => {
    it('it should return buffer with format WebP', async () => {
      const targetWidth = 200;
      const targetHeight = 200;

      const originalWebp = await sharp({
        create: {
          width: targetWidth,
          height: targetHeight,
          channels: 4,
          background: { r: 255, g: 0, b: 0, alpha: 1 },
        },
      })
        .webp()
        .toBuffer();

      const result = await BannerProcessor.process(
        originalWebp,
        targetWidth,
        targetHeight,
        80,
      );

      expect(result).toBe(originalWebp);
    });

    it('it should resize and convert to WebP if the size or format differs', async () => {
      const pngBuffer = await sharp({
        create: {
          width: 800,
          height: 600,
          channels: 3,
          background: { r: 0, g: 128, b: 255 },
        },
      })
        .png()
        .toBuffer();

      const result = await BannerProcessor.process(pngBuffer, 256, 256, 85);
      const outputMeta = await sharp(result).metadata();

      expect(outputMeta.format).toBe('webp');
      expect(outputMeta.width).toBe(256);
      expect(outputMeta.height).toBe(256);
    });

    it('it should only convert to WebP if the size is already correct but the format is not WebP.', async () => {
      const jpegBuffer = await sharp({
        create: {
          width: 150,
          height: 150,
          channels: 3,
          background: { r: 10, g: 200, b: 50 },
        },
      })
        .jpeg()
        .toBuffer();

      const result = await BannerProcessor.process(jpegBuffer, 150, 150, 75);
      const outputMeta = await sharp(result).metadata();

      expect(result).not.toBe(jpegBuffer);
      expect(outputMeta.format).toBe('webp');
      expect(outputMeta.width).toBe(150);
      expect(outputMeta.height).toBe(150);
    });

    it('it should throw an error if the buffer is not a valid image', async () => {
      const invalidBuffer = Buffer.from('bukan-gambar');

      await expect(BannerProcessor.process(invalidBuffer)).rejects.toThrow();
    });
  });
});
