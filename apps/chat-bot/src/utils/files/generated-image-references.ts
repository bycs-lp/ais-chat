import {
  type DocumentImageSource,
  getDocumentAttachmentReference,
} from '@shared/document-generation/document-images';

import type { ConversationDownloadFile } from '@/components/chat/conversation-download-context';
import { MAX_SCALED_IMAGE_DIMENSION } from '@/const';
import { bakeAiBadge } from '@/utils/images/bake-ai-badge';

import { getScaledImageUrl } from './scaled-image';

export function isGeneratedImageFile(file: ConversationDownloadFile, generatedImageId?: string) {
  return file.id === generatedImageId || file.metadata?.generatedImage === true;
}

// Keep shared-chat access parameters intact. Local blob previews already contain the image.
export function getExportImageUrl(fileId: string, url?: string, size = MAX_SCALED_IMAGE_DIMENSION) {
  if (!url) return getScaledImageUrl(fileId, size);
  if (!url.startsWith('/')) return url;
  const source = new URL(url, window.location.origin);
  source.searchParams.set('width', String(size));
  source.searchParams.set('height', String(size));
  return source.pathname + source.search;
}

// The live tool result can arrive before its file. A later file entry supplies the scoped URL.
export function addGeneratedImageReference(
  references: Map<string, DocumentImageSource>,
  fileId: string | undefined,
  url?: string,
) {
  if (!fileId) return;
  // Stamp the largest preview before the renderer resizes the fixed-pixel badge.
  references.set(getDocumentAttachmentReference(fileId), () =>
    bakeAiBadge(getExportImageUrl(fileId, url)),
  );
}
