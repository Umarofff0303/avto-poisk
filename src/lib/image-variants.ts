/** Return the preserved upload source URL for a compressed listing image. */
export function getOriginalUploadUrl(optimizedUrl: string): string | null {
  const match = optimizedUrl.match(/^(.*\/uploads\/)(part-[\w-]+)-src-(jpg|png|webp|heic)\.webp$/i);
  if (!match) return null;
  return `${match[1]}originals/${match[2]}.${match[3].toLowerCase()}`;
}

/** SVGs are already compact and Next's image optimizer rejects them by default. */
export function requiresUnoptimizedImage(src: string | null | undefined): boolean {
  return Boolean(src && (/\.svg(?:[?#].*)?$/i.test(src) || /^data:image\/svg\+xml/i.test(src)));
}
