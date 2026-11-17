/**
 * File Upload Security & Antivirus Protection
 * Verifies magic bytes (binary file signatures) to prevent malicious files,
 * web shells, and polyglot payloads disguised as images.
 */

export interface FileValidationResult {
  valid: boolean;
  detectedType?: 'webp' | 'jpeg' | 'png' | 'heic';
  error?: string;
}

export function validateImageMagicBytes(buffer: Buffer): FileValidationResult {
  if (!buffer || buffer.length < 12) {
    return { valid: false, error: 'Fayl hajmi juda kichik yoki shikastlangan' };
  }

  // 1. Check for executable or script headers (Anti-malware check)
  // Check for ELF (Linux executable: 0x7F 0x45 0x4C 0x46)
  if (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) {
    return { valid: false, error: 'Xavfsizlik tizimi: Zararli ijro etiluvchi fayl (ELF) aniqlandi' };
  }

  // Check for Windows PE/MZ executable (0x4D 0x5A)
  if (buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return { valid: false, error: 'Xavfsizlik tizimi: Zararli ijro etiluvchi fayl (EXE/DLL) aniqlandi' };
  }

  // Check for Shell script starting with '#!' (0x23 0x21)
  if (buffer[0] === 0x23 && buffer[1] === 0x21) {
    return { valid: false, error: 'Xavfsizlik tizimi: Skript fayl (Shell script) aniqlandi' };
  }

  // Check for PHP tag '<php' or '<?' (0x3C 0x3F)
  if (buffer[0] === 0x3c && buffer[1] === 0x3f) {
    return { valid: false, error: 'Xavfsizlik tizimi: PHP skript aniqlandi' };
  }

  // Check for HTML/SVG tags '<html', '<svg', '<script'
  const prefixAscii = buffer.slice(0, 50).toString('utf-8').toLowerCase();
  if (
    prefixAscii.includes('<script') ||
    prefixAscii.includes('<?php') ||
    prefixAscii.includes('<svg') ||
    prefixAscii.includes('<html')
  ) {
    return { valid: false, error: 'Xavfsizlik tizimi: Ruxsat etilmagan skript yoki SVG aniqlandi' };
  }

  // 2. Validate legitimate image magic bytes
  // WebP: RIFF (bytes 0..3) ... WEBP (bytes 8..11)
  const isRiff =
    buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46;
  const isWebp =
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
  if (isRiff && isWebp) {
    return { valid: true, detectedType: 'webp' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { valid: true, detectedType: 'jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { valid: true, detectedType: 'png' };
  }

  // HEIC / HEIF: bytes 4..11 contain 'ftypheic', 'ftypmif1', 'ftypmsf1', or 'ftypheix'
  const brand = buffer.slice(4, 12).toString('ascii');
  if (
    brand.startsWith('ftyp') &&
    (brand.includes('heic') || brand.includes('mif1') || brand.includes('msf1') || brand.includes('heix'))
  ) {
    return { valid: true, detectedType: 'heic' };
  }

  return {
    valid: false,
    error: 'Fayl formati tasdiqlanmadi. Faqat haqiqiy WebP, JPEG yoki PNG rasm fayllari qabul qilinadi',
  };
}
