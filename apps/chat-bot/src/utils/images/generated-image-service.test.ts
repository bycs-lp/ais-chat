import { generateImageWithBilling } from '@ais-chat/ai-core';
import type { ImageResponse } from '@ais-chat/ai-core/images/types';
import { dbInsertFile } from '@shared/db/functions/files';
import { deleteFileFromS3, uploadFileToS3 } from '@shared/s3';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';

import { TRUNCATE_IMAGE_HEIGHT } from '@/const';

import { generateAndStoreImage } from './generated-image-service';

vi.mock('@ais-chat/ai-core', () => ({ generateImageWithBilling: vi.fn() }));
vi.mock('@shared/s3', () => ({ uploadFileToS3: vi.fn(), deleteFileFromS3: vi.fn() }));
vi.mock('@shared/db/functions/files', () => ({ dbInsertFile: vi.fn() }));
vi.mock('@shared/logging', () => ({ logError: vi.fn() }));
vi.mock('@shared/random/randomService', () => ({ cnanoid: () => '1' }));

const svg = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="red"/></svg>',
);
const request = {
  userId: 'user-1',
  apiKeyId: 'api-key',
  modelId: 'model-1',
  prompt: 'A red square',
  options: { size: 'auto' },
  reportUsage: vi.fn(),
};

function mockImage(bytes: Buffer, format?: ImageResponse['output_format']) {
  vi.mocked(generateImageWithBilling).mockResolvedValueOnce({
    data: [bytes.toString('base64')],
    output_format: format,
    priceInCents: 7,
    provider: 'test',
    modelName: 'image-model',
  });
}

describe('generateAndStoreImage', () => {
  it.each([undefined, 'png', 'jpeg', 'webp'] as const)(
    'stores the original bytes with the reported format %s',
    async (format) => {
      const metadata = { generatedImage: true };
      const extension = format ?? 'png';
      const contentType = `image/${extension}`;
      const bytes = await sharp(svg).toFormat(extension).toBuffer();
      mockImage(bytes, format);
      const file = await generateAndStoreImage({ ...request, metadata });

      expect(file).toEqual({ fileId: 'file_1', key: 'message_attachments/file_1' });
      expect(uploadFileToS3).toHaveBeenCalledWith({ key: file.key, body: bytes, contentType });
      expect(vi.mocked(dbInsertFile).mock.lastCall?.[0]).toMatchObject({
        id: file.fileId,
        userId: request.userId,
        name: expect.stringMatching(new RegExp(`^generated_image_\\d+\\.${extension}$`)),
        type: contentType,
        size: bytes.length,
        metadata,
      });
    },
  );

  it('rasterizes a small SVG at the same resolution as an upload', async () => {
    mockImage(svg, 'svg');
    await generateAndStoreImage(request);

    const upload = vi.mocked(uploadFileToS3).mock.lastCall?.[0];
    expect(upload?.contentType).toBe('image/png');
    expect(await sharp(upload?.body as Buffer).metadata()).toMatchObject({
      format: 'png',
      width: TRUNCATE_IMAGE_HEIGHT,
      height: TRUNCATE_IMAGE_HEIGHT,
    });
  });

  it('stores only the first frame of an animated GIF as PNG', async () => {
    const gif = await sharp(Buffer.from([255, 0, 0, 0, 0, 255]), {
      raw: { width: 1, height: 2, channels: 3, pageHeight: 1 },
    })
      .gif()
      .toBuffer();
    mockImage(gif, 'gif');
    await generateAndStoreImage(request);

    const upload = vi.mocked(uploadFileToS3).mock.lastCall?.[0];
    expect(upload?.contentType).toBe('image/png');
    const png = sharp(upload?.body as Buffer);
    expect(await png.removeAlpha().raw().toBuffer()).toEqual(Buffer.from([255, 0, 0]));
  });

  it('keeps the charge and removes the upload if the file insert fails', async () => {
    const insertError = new Error('db down');
    vi.mocked(dbInsertFile).mockRejectedValueOnce(insertError);
    vi.mocked(deleteFileFromS3).mockResolvedValueOnce(undefined);

    mockImage(svg, 'svg');
    await expect(generateAndStoreImage(request)).rejects.toBe(insertError);

    expect(request.reportUsage).toHaveBeenCalledOnce();
    expect(deleteFileFromS3).toHaveBeenCalledWith({ key: 'message_attachments/file_1' });
  });
});
