/** Recognize a catalog number without classifying model names or years as OEMs. */
export function detectOemCode(query: string): string | null {
  const candidate = query.trim().replace(/^OEM(?:\s*[:#]\s*|\s+)/i, '');
  if (!/^[A-Z0-9][A-Z0-9 ./-]{3,30}[A-Z0-9]$/i.test(candidate)) return null;
  if (/^[A-Z][A-Z0-9]*\s+(?:19|20)\d{2}$/i.test(candidate)) return null;
  if (/[A-Z]{4,}/i.test(candidate) || candidate.replace(/\D/g, '').length < 3) return null;
  return candidate.toUpperCase();
}
