import type { ModelSelection } from '@ais-chat/ai-core';
import { checkTextInputSafety } from '@ais-chat/ai-core/chat/safety';
import type { LlmModel } from '@ais-chat/api-database';

import type { ChatMessage } from '@/types/chat';

import { createImageAttachmentsForConversation } from '../file-operations/preprocess-image';
import {
  convertToAiCoreMessages,
  determineImageAttachmentTypeForModel,
  enrichMessagesWithImageData,
  type FileWithConversationMessageId,
} from './utils';

export async function prepareAgentMessages({
  messages,
  relatedFileEntities,
  model,
  modelSelection,
  safetyModelName,
  apiKeyId,
}: {
  messages: ChatMessage[];
  relatedFileEntities: FileWithConversationMessageId[];
  model: LlmModel;
  modelSelection: ModelSelection;
  safetyModelName?: string;
  apiKeyId: string;
}): Promise<ChatMessage[]> {
  const supportsImages = (model.supportedImageFormats?.length ?? 0) > 0;
  const attachmentType = determineImageAttachmentTypeForModel(model);
  // Only retained user messages take image inputs. Generated images are referenced by file ID.
  const userMessageIds = new Set(
    messages.filter((message) => message.role === 'user').map((message) => message.id),
  );
  const images = supportsImages
    ? await createImageAttachmentsForConversation(
        relatedFileEntities.filter(
          (file) =>
            file.conversationMessageId !== undefined &&
            userMessageIds.has(file.conversationMessageId),
        ),
        attachmentType,
      )
    : [];
  const messagesWithImages = enrichMessagesWithImageData(
    messages,
    images,
    supportsImages,
    attachmentType,
  );

  await checkTextInputSafety({
    modelSelection,
    safetyModelName,
    messages: convertToAiCoreMessages('', messagesWithImages),
    apiKeyId,
  });

  return messagesWithImages;
}
