import { describe, expect, it } from 'vitest';
import { preserveSelectionWhitespace } from '../src/aiTextSelection';
describe('AI text selection separators', () => {
  it('preserves trailing spaces so replacement does not join the next word', () =>
    expect(preserveSelectionWhitespace('Texto ', 'Conteúdo')).toBe('Conteúdo '));
  it('preserves leading spaces and line breaks around a selected excerpt', () =>
    expect(preserveSelectionWhitespace('\n  Texto  \n', '  Revisado ')).toBe('\n  Revisado  \n'));
  it('does not add spaces to an exact word selection', () =>
    expect(preserveSelectionWhitespace('Texto', 'Conteúdo')).toBe('Conteúdo'));
});
