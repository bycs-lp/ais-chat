import { generateImageWithBilling } from '@ais-chat/ai-core';
import type { ModelUsage } from '@ais-chat/ai-core/chat/types';
import type { ImageGenerationRequestOptions, ImageResponse } from '@ais-chat/ai-core/images/types';
import type { LlmModel } from '@ais-chat/api-database';
import type { FileMetadata } from '@shared/db/schema';
import { storeImageAttachment } from '@shared/files/fileService';
import type { ImageAspectRatioPreset } from '@shared/utils/chat';
import sharp from 'sharp';

import { rasterizeSvgToPng } from '@/app/api/file-operations/preprocess-image';
import { getImageContentType } from '@/utils/files/image-data';

import { fetchInputImages, validateInputFiles } from './image-generation-input-files';

export type ImageGenerationModel = Pick<
  LlmModel,
  'id' | 'imageGenerationConfig' | 'supportedImageFormats'
>;

export async function prepareImageGenerationOptions({
  model,
  aspectRatio,
  inputFileIds,
  userId,
}: {
  model: ImageGenerationModel;
  aspectRatio: ImageAspectRatioPreset;
  inputFileIds: string[];
  userId: string;
}) {
  validateInputFiles({ model, inputFileIds });
  return {
    size: model.imageGenerationConfig?.aspectRatio?.[aspectRatio] ?? 'auto',
    inputImages: await fetchInputImages({ inputFileIds, userId }),
  };
}

export async function generateAndStoreImage({
  modelId,
  prompt,
  apiKeyId,
  options,
  safetyModelName,
  reportUsage,
  userId,
  metadata,
}: {
  modelId: string;
  prompt: string;
  apiKeyId: string;
  options: ImageGenerationRequestOptions;
  safetyModelName?: string;
  reportUsage: (usage: ModelUsage) => void | Promise<void>;
  userId: string;
  metadata?: FileMetadata;
}) {
  const image = await generateImageWithBilling(modelId, prompt, apiKeyId, options, safetyModelName);

  // The API key has already been charged, even if converting or saving the image fails.
  await reportUsage({
    modelId,
    usage: { completionTokens: 0, promptTokens: 0, totalTokens: 0 },
    priceInCents: image.priceInCents,
    provider: image.provider,
    modelName: image.modelName,
  });

  const { buffer, format } = await encodeImage(image);
  return storeImageAttachment({
    buffer,
    name: `generated_image_${Date.now()}.${format}`,
    type: getImageContentType(format),
    userId,
    metadata,
  });
}

async function encodeImage(image: ImageResponse) {
  const data = image.data[0];
  if (!data) {
    throw new Error('No image data received from API');
  }
  const format = image.output_format ?? 'png';
  const buffer = Buffer.from(data, 'base64');
  if (format === 'svg') {
    return { buffer: await rasterizeSvgToPng(buffer), format: 'png' };
  }
  if (format === 'gif') {
    // The image editor accepts static images, so keep only the first frame.
    return { buffer: await sharp(buffer).png().toBuffer(), format: 'png' };
  }
  return { buffer, format };
}
