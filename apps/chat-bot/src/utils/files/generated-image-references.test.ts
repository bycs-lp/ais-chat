// @vitest-environment jsdom

import type { DocumentImageSource } from '@shared/document-generation/document-images';
import { expect, it, vi } from 'vitest';

import { bakeAiBadge } from '@/utils/images/bake-ai-badge';

import { addGeneratedImageReference } from './generated-image-references';

vi.mock('@/utils/images/bake-ai-badge', () => ({ bakeAiBadge: vi.fn() }));

it.each([
  ['/shared/image?session=demo&width=240', '/shared/image?session=demo&width=1000&height=1000'],
  ['blob:local-preview', 'blob:local-preview'],
])('marks the image on demand using its scoped preview %s', async (url, expected) => {
  const references = new Map<string, DocumentImageSource>();
  addGeneratedImageReference(references, 'picture');
  addGeneratedImageReference(references, 'picture', url);
  const load = references.get('attachment://picture');
  expect(bakeAiBadge).not.toHaveBeenCalled();
  if (typeof load !== 'function') throw new Error('Expected an image loader');
  await load();
  expect(bakeAiBadge).toHaveBeenCalledExactlyOnceWith(expected);
});
