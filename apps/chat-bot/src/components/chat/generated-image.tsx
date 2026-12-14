'use client';

import { getDocumentAttachmentReference } from '@shared/document-generation/document-images';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { Ref } from 'react';

import { MAX_SCALED_IMAGE_DIMENSION } from '@/const';
import { getScaledImageUrl } from '@/utils/files/scaled-image';
import { getGeneratedImageAlt } from '@/utils/images/generated-image-alt';

import { useBadgedImage } from '../hooks/use-badged-image';
import MarkdownDisplay from './markdown-display';

/** Render only the image returned by this answer's tool call. */
export function AnswerMarkdown({
  children,
  contentRef,
  generatedImageId,
}: {
  children: string;
  contentRef?: Ref<HTMLDivElement>;
  generatedImageId: string;
}) {
  const t = useTranslations('common');
  const source = getScaledImageUrl(generatedImageId);
  const markedUrl = useBadgedImage(source);

  return (
    <MarkdownDisplay
      contentRef={contentRef}
      renderImage={({ src, alt }) => {
        if (src !== getDocumentAttachmentReference(generatedImageId)) return null;
        const description = getGeneratedImageAlt(alt, t('generated-image-alt'));
        return (
          <span data-generated-image-source={source} data-generated-image-alt={description}>
            {markedUrl === null && description}
            {markedUrl && (
              <Image
                src={markedUrl}
                alt={description}
                data-generated-image=""
                width={MAX_SCALED_IMAGE_DIMENSION}
                height={MAX_SCALED_IMAGE_DIMENSION}
                className="my-4 block h-auto w-[270px] max-w-full rounded-enterprise-md"
                unoptimized
              />
            )}
          </span>
        );
      }}
    >
      {children}
    </MarkdownDisplay>
  );
}
