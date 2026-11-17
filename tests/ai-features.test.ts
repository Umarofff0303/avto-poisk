import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as autofillHandler } from '@/app/api/ai/autofill/route';
import { POST as visionHandler } from '@/app/api/ai/vision/route';

describe('Part 3: AI Innovations (Autofill & Vision)', () => {
  describe('POST /api/ai/autofill', () => {
    it('should return 400 when neither oemNumber nor partialTitle is provided', async () => {
      const req = new NextRequest('http://localhost:3000/api/ai/autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      const res = await autofillHandler(req);
      expect(res.status).toBe(400);

      const json = await res.json();
      expect(json.error).toContain('OEM raqami yoki qism nomini kiriting');
    });
  });

  describe('POST /api/ai/vision', () => {
    it('should return 400 when no image is uploaded', async () => {
      const fd = new FormData();
      const req = new NextRequest('http://localhost:3000/api/ai/vision', {
        method: 'POST',
        body: fd,
      });

      const res = await visionHandler(req);
      expect(res.status).toBe(400);

      const json = await res.json();
      expect(json.error).toContain('Rasm fayli yuklanmadi');
    });

    it('should reject non-image executable files via antivirus magic bytes', async () => {
      const maliciousBlob = new Blob(['#!/bin/bash\necho "exploit"'], { type: 'image/jpeg' });
      const fd = new FormData();
      fd.append('image', maliciousBlob, 'script.sh.jpg');

      const req = new NextRequest('http://localhost:3000/api/ai/vision', {
        method: 'POST',
        body: fd,
      });

      const res = await visionHandler(req);
      expect(res.status).toBe(400);

      const json = await res.json();
      expect(json.error).toContain('Xavfsizlik tizimi');
    });
  });
});
