import { Extension } from '@tiptap/core';

export function readLineSpacing(value: string | null | undefined): number | null {
  if (!value || !/^\d+(?:\.\d+)?$/.test(value.trim())) return null;
  const number = Number(value);
  return number >= 1 && number <= 3 ? number : null;
}

export const DocumentLineSpacing = Extension.create({
  name: 'documentLineSpacing',
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading'],
      attributes: {
        lineHeight: {
          default: null,
          parseHTML: (element: HTMLElement) => readLineSpacing(element.style.lineHeight),
          renderHTML: (attributes: Record<string, unknown>) => {
            const value = readLineSpacing(String(attributes.lineHeight ?? ''));
            return value ? { style: `line-height: ${value}` } : {};
          },
        },
      },
    }];
  },
});
