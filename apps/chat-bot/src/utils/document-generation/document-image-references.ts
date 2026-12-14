import {
  DOCUMENT_IMAGE_SIZE,
  type GeneratedDocumentFormat,
  PPTX_IMAGE_SIZE,
} from '@shared/document-generation/constants';
import {
  type DocumentImageSource,
  getDocumentAttachmentReference,
} from '@shared/document-generation/document-images';

import type { ConversationDownloadFile } from '@/components/chat/conversation-download-context';
import {
  addGeneratedImageReference,
  getExportImageUrl,
  isGeneratedImageFile,
} from '@/utils/files/generated-image-references';
import { isImageFile } from '@/utils/files/generic';

type DocumentFile = ConversationDownloadFile & { localUrl?: string };
export type DocumentFileMapping = ReadonlyMap<string, readonly DocumentFile[]>;

export function createDocumentImageReferences({
  format,
  persistedFilesByMessage,
  previewFilesByMessage,
  generatedImageId,
}: {
  format: GeneratedDocumentFormat;
  persistedFilesByMessage?: DocumentFileMapping;
  previewFilesByMessage?: DocumentFileMapping;
  generatedImageId?: string;
}) {
  const size = format === 'pptx' ? PPTX_IMAGE_SIZE : DOCUMENT_IMAGE_SIZE;
  const references = new Map<string, DocumentImageSource>();

  addGeneratedImageReference(references, generatedImageId);
  // Prefer local previews for uploads and the persisted generated-image flag for exports.
  for (const files of [
    ...(previewFilesByMessage?.values() ?? []),
    ...(persistedFilesByMessage?.values() ?? []),
  ]) {
    for (const file of files) {
      if (!isImageFile(file.name)) continue;
      if (isGeneratedImageFile(file, generatedImageId)) {
        addGeneratedImageReference(references, file.id, file.localUrl);
        continue;
      }
      const reference = getDocumentAttachmentReference(file.id);
      if (!references.has(reference)) {
        references.set(reference, getExportImageUrl(file.id, file.localUrl, size));
      }
    }
  }
  return references;
}
