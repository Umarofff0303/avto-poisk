import { describe, it, expect } from 'vitest';
import { validateImageMagicBytes } from '@/lib/file-security';

describe('File Security & Magic Bytes Antivirus Audit', () => {
  it('should accept valid WebP image with RIFF and WEBP signatures', () => {
    // RIFF (4 bytes) + size (4 bytes) + WEBP (4 bytes)
    const validWebp = Buffer.from([
      0x52, 0x49, 0x46, 0x46, // 'RIFF'
      0x20, 0x00, 0x00, 0x00, // file length
      0x57, 0x45, 0x42, 0x50, // 'WEBP'
      0x56, 0x50, 0x38, 0x20, // 'VP8 '
    ]);
    const result = validateImageMagicBytes(validWebp);
    expect(result.valid).toBe(true);
    expect(result.detectedType).toBe('webp');
  });

  it('should accept valid JPEG image', () => {
    // FF D8 FF
    const validJpeg = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const result = validateImageMagicBytes(validJpeg);
    expect(result.valid).toBe(true);
    expect(result.detectedType).toBe('jpeg');
  });

  it('should accept valid PNG image', () => {
    // 89 50 4E 47 0D 0A 1A 0A
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const result = validateImageMagicBytes(validPng);
    expect(result.valid).toBe(true);
    expect(result.detectedType).toBe('png');
  });

  it('should reject Windows executable (MZ / EXE)', () => {
    const maliciousExe = Buffer.from([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00,
    ]);
    const result = validateImageMagicBytes(maliciousExe);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Zararli ijro etiluvchi fayl');
  });

  it('should reject Linux ELF binary', () => {
    const maliciousElf = Buffer.from([
      0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00,
    ]);
    const result = validateImageMagicBytes(maliciousElf);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Zararli ijro etiluvchi fayl');
  });

  it('should reject Shell script starting with #!', () => {
    const shellScript = Buffer.from('#!/bin/bash\nrm -rf /', 'utf-8');
    const result = validateImageMagicBytes(shellScript);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Skript fayl');
  });

  it('should reject PHP script disguising as image', () => {
    const phpShell = Buffer.from('<?php system($_GET["cmd"]); ?>', 'utf-8');
    const result = validateImageMagicBytes(phpShell);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('PHP skript');
  });

  it('should reject SVG/HTML containing malicious script tags', () => {
    const svgXss = Buffer.from('<svg onload="alert(1)">', 'utf-8');
    const result = validateImageMagicBytes(svgXss);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Ruxsat etilmagan skript');
  });
});
