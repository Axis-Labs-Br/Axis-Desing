import { expect, test } from 'vitest';
import { parseDocument } from '../src/model';
import { curatedLaunchTemplates } from '../src/curatedLaunchTemplates';
import { professionalPresentationTemplates } from '../src/professionalPresentationTemplates';
import { studioTemplates } from '../src/studioTemplates';
const all = [...curatedLaunchTemplates, ...professionalPresentationTemplates, ...studioTemplates];
test('cover revisions and new professional decks remain valid editable documents', () => {
  for (const template of all) expect(() => parseDocument({ ...template, id: template.id, version: 1, pages: template.pages ?? [template.page], createdAt: 1, updatedAt: 1, favorite: false })).not.toThrow();
  const nexus = all.find(t => t.id === 'professional-deck-technology')!;
  expect(nexus.page.background).toBe('#17232f');
  for (const id of ['architecture', 'research']) {
    const deck = all.find(t => t.id === `professional-deck-${id}`)!;
    expect(deck.pages).toHaveLength(6);
    expect(deck.pages!.at(-1)!.name).toBe('Encerramento');
  }
  const atlas = all.find(t => t.id === 'studio-atlas-video')!;
  const title = atlas.page.elements.find(e => e.text?.startsWith('Seu próximo'))!;
  expect(title.fontSize).toBe(62);
  expect(title.height).toBeGreaterThanOrEqual(200);
});
