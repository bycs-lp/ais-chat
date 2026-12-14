import {
  type DocumentImageReferences,
  type DocumentImageSource,
} from '@shared/document-generation/document-images';

import type { ConversationDownloadFile } from '@/components/chat/conversation-download-context';
import { getGeneratedImageId } from '@/types/ai-activity';
import type { ChatMessage } from '@/types/chat';
import {
  addGeneratedImageReference,
  isGeneratedImageFile,
} from '@/utils/files/generated-image-references';
import { isImageFile } from '@/utils/files/generic';
import { getScaledImageUrl } from '@/utils/files/scaled-image';

export const PARAGRAPH_SPACER = '\u200B';

// encodeURI leaves parentheses untouched, but an unescaped ')' can end a Markdown image destination early.
function encodeMarkdownImageDestination(value: string) {
  return encodeURI(value).replaceAll('(', '%28').replaceAll(')', '%29');
}

export type ConversationExport = {
  /** Highlighted blocks are rendered on a colored background. */
  markdownBlocks: Array<{
    markdown: string;
    highlighted?: boolean;
    imageReferences?: DocumentImageReferences;
  }>;
};

export type ConversationExportExercise = {
  title: string;
  description: string;
};

export function formatConversationExport({
  messages,
  fileMapping,
  imageUrl,
  createdAt,
  modelName,
  conversationTitle,
  exercise,
}: {
  messages: Pick<ChatMessage, 'id' | 'role' | 'content' | 'activitySteps'>[];
  fileMapping: ReadonlyMap<string, ConversationDownloadFile[]>;
  imageUrl?: (file: ConversationDownloadFile) => string;
  createdAt: string;
  modelName: string;
  conversationTitle?: string;
  exercise?: ConversationExportExercise;
}): ConversationExport {
  const formattedDate = new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Berlin',
  }).format(new Date(createdAt));
  const markdownBlocks: ConversationExport['markdownBlocks'] = [];

  if (conversationTitle !== undefined) {
    markdownBlocks.push({ markdown: `# Konversation: ${conversationTitle}` });
  }
  markdownBlocks.push({ markdown: `Erstellt am: ${formattedDate}` });

  if (exercise !== undefined && exercise.description.trim() !== '') {
    markdownBlocks.push(
      { markdown: PARAGRAPH_SPACER },
      {
        markdown: `**${exercise.title}**\n\n${exercise.description}`,
        highlighted: true,
      },
    );
  }

  for (const { id, role, content, activitySteps } of messages) {
    markdownBlocks.push({ markdown: PARAGRAPH_SPACER });
    const messageHeading = role === 'user' ? 'Nutzer/in' : 'AIS.chat';
    const imageReferences = new Map<string, DocumentImageSource>();
    markdownBlocks.push(
      { markdown: `### ${messageHeading}:` },
      { markdown: content, imageReferences },
    );
    const generatedId = getGeneratedImageId(activitySteps);
    addGeneratedImageReference(imageReferences, generatedId);
    for (const file of fileMapping.get(id) ?? []) {
      if (!isImageFile(file.name)) continue;
      const url = imageUrl?.(file);
      if (isGeneratedImageFile(file, generatedId)) {
        addGeneratedImageReference(imageReferences, file.id, url);
      } else {
        const destination = encodeMarkdownImageDestination(
          url ?? getScaledImageUrl(file.id, 200, 320),
        );
        markdownBlocks.push({ markdown: `![${file.name}](${destination})` });
      }
    }
  }

  markdownBlocks.push(
    { markdown: PARAGRAPH_SPACER },
    { markdown: PARAGRAPH_SPACER },
    { markdown: `#### Generiert von AIS.chat unter Nutzung von ${modelName}` },
  );

  return { markdownBlocks };
}
