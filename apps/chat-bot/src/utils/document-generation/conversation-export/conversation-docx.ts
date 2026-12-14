import { formatConversationExport } from './conversation-export';

export async function createConversationDocxBlob(
  options: Parameters<typeof formatConversationExport>[0],
): Promise<Blob> {
  const { markdownToDocxBlob } = await import('../docx/docx-builder');
  return markdownToDocxBlob(formatConversationExport(options));
}
