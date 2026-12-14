import { bakeAiBadge } from '@/utils/images/bake-ai-badge';

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function getChatReplyHtml(content: HTMLElement): Promise<string> {
  const clone = content.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll('[data-copy-exclude], button, iframe, img:not([data-generated-image])')
    .forEach((element) => element.remove());

  await Promise.all(
    Array.from(clone.querySelectorAll<HTMLElement>('[data-generated-image-source]')).map(
      async (wrapper) => {
        const rendered = wrapper.querySelector<HTMLImageElement>('img[data-generated-image]');
        // Once rendered, the image already contains the marker. It may still be loading at copy time.
        const blob = rendered?.src.startsWith('blob:')
          ? await (await fetch(rendered.src)).blob()
          : await bakeAiBadge(wrapper.dataset.generatedImageSource!);
        const image = clone.ownerDocument.createElement('img');
        image.src = await blobToDataUrl(blob);
        image.alt = wrapper.dataset.generatedImageAlt ?? '';
        wrapper.replaceWith(image);
      },
    ),
  );

  clone
    .querySelectorAll<HTMLInputElement>('.task-list-item > input[type="checkbox"]')
    .forEach((checkbox) => {
      checkbox.replaceWith(clone.ownerDocument.createTextNode(checkbox.checked ? '☑' : '☐'));
    });
  clone.querySelectorAll('input').forEach((element) => element.remove());

  // KaTeX renders each formula as hidden MathML (with a TeX annotation) plus a CSS-dependent HTML
  // version. Without KaTeX's styles the paste target would show all of them, so keep only MathML.
  clone.querySelectorAll('.katex').forEach((formula) => {
    const math = formula.querySelector('math');
    if (!math) {
      return;
    }
    math.querySelectorAll('annotation').forEach((annotation) => annotation.remove());
    formula.replaceWith(math);
  });

  // The paste target does not have the chat's Tailwind styles.
  clone.querySelectorAll<HTMLParagraphElement>('p.whitespace-pre-wrap').forEach((paragraph) => {
    paragraph.style.whiteSpace = 'pre-wrap';
  });

  return clone.innerHTML;
}
