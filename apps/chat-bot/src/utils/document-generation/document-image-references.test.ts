// @vitest-environment jsdom

import { htmlToBlob } from '@shared/document-generation/html/html-builder';
import { afterEach, expect, it, vi } from 'vitest';

import { bakeAiBadge } from '@/utils/images/bake-ai-badge';

import { createDocumentImageReferences } from './document-image-references';

vi.mock('@/utils/images/bake-ai-badge', () => ({ bakeAiBadge: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it.each(['stored file', 'current tool result'])(
  'embeds only the image used by the document (%s)',
  async (source) => {
    const storedIds = source === 'stored file' ? ['one', 'two'] : ['one'];
    const files = storedIds.map((id) => ({
      id,
      name: `${id}.png`,
      metadata: { generatedImage: true },
    }));
    const references = createDocumentImageReferences({
      format: 'html',
      persistedFilesByMessage: new Map([['answer', files]]),
      generatedImageId: source === 'current tool result' ? 'two' : undefined,
    });
    vi.mocked(bakeAiBadge).mockResolvedValue(new Blob(['marked'], { type: 'image/png' }));
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close: vi.fn() }));

    const html = await htmlToBlob(
      '<code>attachment://one</code><img src="attachment://two">',
      references,
    );

    expect(await html.text()).toContain(`<img src="data:image/png;base64,${btoa('marked')}">`);
    expect(bakeAiBadge).toHaveBeenCalledExactlyOnceWith(
      '/api/files/two/scaled-image?width=1000&height=1000',
    );
  },
);

it('preserves local upload previews, sizes server URLs for slides and skips other files', () => {
  const references = createDocumentImageReferences({
    format: 'pptx',
    persistedFilesByMessage: new Map([['question', [{ id: 'photo', name: 'photo.png' }]]]),
    previewFilesByMessage: new Map([
      [
        'question',
        [
          { id: 'photo', name: 'photo.png', localUrl: 'blob:local-preview' },
          {
            id: 'shared',
            name: 'generated_image_1.png',
            localUrl: '/shared/image?session=1&width=1',
          },
          { id: 'notes', name: 'notes.pdf' },
        ],
      ],
    ]),
  });

  expect(references).toEqual(
    new Map([
      ['attachment://photo', 'blob:local-preview'],
      ['attachment://shared', '/shared/image?session=1&width=1000&height=1000'],
    ]),
  );
});
