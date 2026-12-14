// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getScaledImageUrl } from '@/utils/files/scaled-image';
import { bakeAiBadge } from '@/utils/images/bake-ai-badge';

import { AnswerMarkdown } from './generated-image';
import MarkdownDisplay from './markdown-display';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) =>
    key === 'generated-image-alt' ? 'Generiertes Bild' : key,
}));
vi.mock('@/utils/images/bake-ai-badge', () => ({ bakeAiBadge: vi.fn() }));
vi.mock('@shared/logging', () => ({ logError: vi.fn() }));

describe('generated images in Markdown', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    vi.mocked(bakeAiBadge).mockResolvedValue(new Blob(['baked']));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:baked');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function renderAnswer(id = 'file_abc', markdown = `![](attachment://${id})`) {
    return act(async () =>
      root.render(<AnswerMarkdown generatedImageId={id}>{markdown}</AnswerMarkdown>),
    );
  }

  it('shows only this answer’s marked image at the referenced position', async () => {
    await renderAnswer(
      'file_abc',
      'Vorher ![  Ein Wald  ](attachment://file_abc) Nachher ' +
        '![falsch](attachment://file_xyz) ![extern](https://example.com/image.png)',
    );

    const images = container.querySelectorAll('img');
    expect(images).toHaveLength(1);
    expect(images[0]?.alt).toBe('Ein Wald');
    expect(images[0]?.src).toBe('blob:baked');
    expect(container.innerHTML).toMatch(/Vorher .*<img .* Nachher/);
    expect(bakeAiBadge).toHaveBeenCalledExactlyOnceWith(getScaledImageUrl('file_abc'));
  });

  it('keeps the previous URL usable on a quick switch back and releases it on unmount', async () => {
    await renderAnswer('file_1');
    vi.mocked(bakeAiBadge).mockReturnValue(new Promise(() => {}));

    await renderAnswer('file_2');
    expect(container.querySelector('img')).toBeNull();
    await renderAnswer('file_1');
    expect(container.querySelector('img')?.src).toBe('blob:baked');
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith('blob:baked');

    await act(async () => root.render(null));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:baked');
  });

  it('keeps the source and fallback alt available for copy while the image is hidden', async () => {
    vi.mocked(bakeAiBadge).mockReturnValue(new Promise(() => {}));
    await renderAnswer();

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('');
    const marker = container.querySelector<HTMLElement>('[data-generated-image-source]');
    expect(marker?.dataset).toMatchObject({
      generatedImageSource: getScaledImageUrl('file_abc'),
      generatedImageAlt: 'Generiertes Bild',
    });
  });

  it('shows accessible text if marking fails', async () => {
    vi.mocked(bakeAiBadge).mockRejectedValue(new Error('canvas unavailable'));
    await renderAnswer();

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('Generiertes Bild');
  });

  it('caps the model’s alt text', async () => {
    await renderAnswer('file_abc', `![${'a'.repeat(500)}](attachment://file_abc)`);
    expect(container.querySelector('img')?.alt).toBe('a'.repeat(200));
  });

  it('retains the usual image behavior outside assistant answers', async () => {
    const url = 'https://example.com/logo.png';
    await act(async () => root.render(<MarkdownDisplay>{`![Logo](${url})`}</MarkdownDisplay>));
    expect(container.querySelector('img')?.src).toBe(url);
    expect(bakeAiBadge).not.toHaveBeenCalled();
  });
});
