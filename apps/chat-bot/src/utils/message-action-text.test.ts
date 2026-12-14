import { PLOT_LANGUAGE } from '@shared/plot/code-block-meta';
import { describe, expect, it } from 'vitest';

import { getMessageActionText } from './message-action-text';

describe('plot descriptions in message actions', () => {
  const describePlot = (title?: string) => (title ? `Grafik: ${title}` : 'Grafik');
  const replacePlotBlocks = (markdown: string) =>
    getMessageActionText(markdown, describePlot, undefined).copy;
  const plot = (info = '') => `\`\`\`${PLOT_LANGUAGE}${info}\n{"elements":[]}\n\`\`\``;

  it('replaces a plot block with its title', () => {
    const markdown = `Vorher\n\n${plot(' title="Sinus"')}\n\nNachher`;
    expect(replacePlotBlocks(markdown)).toBe('Vorher\n\nGrafik: Sinus\n\nNachher');
  });

  it('describes a plot block without a title', () => {
    expect(replacePlotBlocks(plot())).toBe('Grafik');
  });

  it('replaces every plot block', () => {
    const markdown = `${plot(' title="A"')}\n\nText\n\n${plot(' title="B"')}`;
    expect(replacePlotBlocks(markdown)).toBe('Grafik: A\n\nText\n\nGrafik: B');
  });

  it('keeps other code blocks and text unchanged', () => {
    const markdown = '```js title="demo.js"\nconst a = 1;\n```\n\n- Punkt\n- Ende';
    expect(replacePlotBlocks(markdown)).toBe(markdown);
  });

  it('only replaces the plot block between other code blocks', () => {
    const code = '```py\nx = 1\n```';
    expect(replacePlotBlocks(`${code}\n\n${plot(' title="A"')}\n\n${code}`)).toBe(
      `${code}\n\nGrafik: A\n\n${code}`,
    );
  });

  it('does not recognize the former language name', () => {
    const markdown = '```plot title="Alt"\n{}\n```';
    expect(replacePlotBlocks(markdown)).toBe(markdown);
  });

  it('replaces a block that is not closed yet', () => {
    expect(replacePlotBlocks('Text\n\n```jsxgraph-json title="A"\n{"elem')).toBe(
      'Text\n\nGrafik: A',
    );
  });

  it('replaces a plot block inside a list item, preserving its indentation', () => {
    const markdown = `- Punkt\n\n  ${plot(' title="A"').replaceAll('\n', '\n  ')}\n\n- Ende`;
    const result = replacePlotBlocks(markdown);
    expect(result).toContain('\n  Grafik: A');
    expect(result).not.toContain(PLOT_LANGUAGE);
    expect(result).toContain('- Ende');
  });

  it('replaces a plot block inside a blockquote, preserving its prefix', () => {
    const markdown = `> ${plot(' title="A"').replaceAll('\n', '\n> ')}`;
    expect(replacePlotBlocks(markdown)).toBe('> Grafik: A');
  });

  it('takes the title from the info string, not from the JSON', () => {
    const markdown = `\`\`\`${PLOT_LANGUAGE}\n{"title":"Aus JSON"}\n\`\`\``;
    expect(replacePlotBlocks(markdown)).toBe('Grafik');
  });
});

describe('generated images in message actions', () => {
  const image = { id: 'file-1', fallbackAlt: 'Generiertes Bild' };
  const actionText = (markdown: string) => getMessageActionText(markdown, () => 'Grafik', image);

  it('omits a generated image from copied text and reads its alt text in place', () => {
    expect(actionText('Vor ![  Plan [A]  ](attachment://file-1 "Titel") nach')).toEqual({
      copy: 'Vor  nach',
      speech: 'Vor Plan [A] nach',
    });
  });

  it('preserves image syntax inside code, unrelated images and surrounding formatting', () => {
    const before =
      '`![](attachment://file-1)` und ![Foto](attachment://upload)\n\n```md\n![](attachment://file-1)\n```\n\n';
    expect(actionText(before + '![](attachment://file-1)')).toEqual({
      copy: before,
      speech: before + image.fallbackAlt,
    });
  });

  it('resolves a Markdown image reference and keeps its destination off the clipboard', () => {
    expect(actionText('![Foto][ref]\n\n[ref]: attachment://file-1')).toEqual({
      copy: '\n\n',
      speech: 'Foto\n\n',
    });
  });

  it('keeps an upload when a later definition repeats its label for a generated image', () => {
    const upload = '![Foto][ref]\n\n[ref]: attachment://upload';
    const markdown = upload + '\n[REF]: attachment://file-1';
    expect(actionText(markdown)).toEqual({ copy: upload + '\n', speech: upload + '\n' });
  });
});
