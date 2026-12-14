import {
  getDocumentAttachmentReference,
  getMarkdownDefinitions,
  getMarkdownImageUrl,
} from '@shared/document-generation/document-images';
import { createMarkdownProcessor } from '@shared/markdown';
import { getCodeTitle, PLOT_LANGUAGE } from '@shared/plot/code-block-meta';
import { visit } from 'unist-util-visit';

import { getGeneratedImageAlt } from '@/utils/images/generated-image-alt';

const parser = createMarkdownProcessor();

// Preserve the original Markdown around each plot or image, including list and blockquote prefixes.
export function getMessageActionText(
  markdown: string,
  describePlot: (title?: string) => string,
  generatedImage: { id: string; fallbackAlt: string } | undefined,
) {
  if (!generatedImage && !markdown.includes(PLOT_LANGUAGE)) {
    return { copy: markdown, speech: markdown };
  }
  const root = parser.parse(markdown);
  const target = generatedImage && getDocumentAttachmentReference(generatedImage.id);
  const definitions = getMarkdownDefinitions(root);

  let offset = 0;
  let copy = '';
  let speech = '';
  visit(root, (node) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;

    let plainText: string;
    let speechText: string;
    if (node.type === 'code' && node.lang === PLOT_LANGUAGE) {
      plainText = speechText = describePlot(getCodeTitle(node.meta));
    } else if (
      generatedImage &&
      (node.type === 'image' || node.type === 'imageReference') &&
      getMarkdownImageUrl(node, definitions) === target
    ) {
      plainText = '';
      speechText = getGeneratedImageAlt(node.alt, generatedImage.fallbackAlt);
    } else if (node.type === 'definition' && node.url === target) {
      plainText = speechText = '';
    } else {
      return;
    }
    const before = markdown.slice(offset, start);
    copy += before + plainText;
    speech += before + speechText;
    offset = end;
  });
  const after = markdown.slice(offset);
  return { copy: copy + after, speech: speech + after };
}
