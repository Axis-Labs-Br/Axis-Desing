/** Keep separators outside the selected words intact when an AI response is trimmed. */
export function preserveSelectionWhitespace(original: string, replacement: string): string {
  const prefix = original.match(/^\s*/)?.[0] ?? '';
  const suffix = original.match(/\s*$/)?.[0] ?? '';
  return prefix + replacement.trim() + suffix;
}
