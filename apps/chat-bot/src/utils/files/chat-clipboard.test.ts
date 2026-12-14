// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';

import { bakeAiBadge } from '@/utils/images/bake-ai-badge';

import { getChatReplyHtml } from './chat-clipboard';

vi.mock('@/utils/images/bake-ai-badge', () => ({ bakeAiBadge: vi.fn() }));

function copyHtml(html: string) {
  const container = document.createElement('div');
  container.innerHTML = html;
  return getChatReplyHtml(container);
}

describe('getChatReplyHtml', () => {
  const pending =
    '<span data-generated-image-source="/source" data-generated-image-alt="Wald"></span>';
  const png = new Blob(['marked'], { type: 'image/png' });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('marks a pending image and keeps only its data URL and alt text', async () => {
    vi.mocked(bakeAiBadge).mockResolvedValueOnce(png);
    const html = await copyHtml(`<p>Text</p>${pending}`);

    expect(bakeAiBadge).toHaveBeenCalledExactlyOnceWith('/source');
    expect(html).toBe(`<p>Text</p><img src="data:image/png;base64,${btoa('marked')}" alt="Wald">`);
  });

  it('reuses the marked image when it is already displayed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ blob: async () => png }));
    const html = await copyHtml(
      '<span data-generated-image-source="/source" data-generated-image-alt="Katze">' +
        '<img data-generated-image src="blob:ready" srcset="/source 2x"></span>',
    );

    expect(fetch).toHaveBeenCalledWith('blob:ready');
    expect(bakeAiBadge).not.toHaveBeenCalled();
    expect(html).toBe(`<img src="data:image/png;base64,${btoa('marked')}" alt="Katze">`);
  });

  it('rejects a partial copy when marking fails', async () => {
    vi.mocked(bakeAiBadge).mockRejectedValueOnce(new Error('load failed'));
    await expect(copyHtml(`<p>Text</p>${pending}`)).rejects.toThrow('load failed');
  });

  it('excludes unrelated images, controls and display-only content', async () => {
    const html = await copyHtml(
      '<p>Text</p><img src="/photo.png"><button>Kopieren</button><div data-copy-exclude>Nur Anzeige</div>',
    );
    expect(html).toBe('<p>Text</p>');
    expect(bakeAiBadge).not.toHaveBeenCalled();
  });

  it('keeps task items and one copy of each formula', async () => {
    const html = await copyHtml(
      '<ul><li class="task-list-item"><input type="checkbox" checked> Erledigt</li></ul>' +
        '<span class="katex"><math><mi>x</mi><annotation>x</annotation></math><span class="katex-html">x</span></span>',
    );

    expect(html).toContain('☑ Erledigt');
    expect(html).toContain('<math><mi>x</mi></math>');
    expect(html).not.toContain('katex-html');
  });
});
