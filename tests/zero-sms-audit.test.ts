import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Rule 1 Enforcement: Absolute ZERO Paid SMS OTP Audit', () => {
  it('package.json must contain zero paid SMS provider dependencies', () => {
    const pkgPath = path.join(process.cwd(), 'package.json');
    const pkgContent = fs.readFileSync(pkgPath, 'utf-8');
    const pkg = JSON.parse(pkgContent);

    const allDeps = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
    };

    const forbiddenSmsKeywords = [
      'twilio',
      'eskiz',
      'playmobile',
      'smsfly',
      'infobip',
      'nexmo',
      'vonage',
      'sinch',
      'messagebird',
      'plivo',
      'africas-talking',
      'kannel',
    ];

    for (const dep of Object.keys(allDeps)) {
      for (const keyword of forbiddenSmsKeywords) {
        expect(dep.toLowerCase()).not.toContain(keyword);
      }
    }
  });

  it('no SMS API routes or endpoints exist in the codebase', () => {
    const apiDir = path.join(process.cwd(), 'src', 'app', 'api');
    
    function scanDir(dir: string): string[] {
      let results: string[] = [];
      const list = fs.readdirSync(dir);
      list.forEach((file) => {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          results = results.concat(scanDir(fullPath));
        } else {
          results.push(fullPath);
        }
      });
      return results;
    }

    const allApiFiles = scanDir(apiDir);
    for (const filePath of allApiFiles) {
      expect(filePath.toLowerCase()).not.toContain('/sms');
      expect(filePath.toLowerCase()).not.toContain('sendsms');
    }
  });

  it('authentication only utilizes Email OTP and Telegram initData', () => {
    const authRoutes = [
      path.join(process.cwd(), 'src', 'app', 'api', 'auth', 'send-otp', 'route.ts'),
      path.join(process.cwd(), 'src', 'app', 'api', 'auth', 'telegram', 'route.ts'),
    ];

    for (const route of authRoutes) {
      expect(fs.existsSync(route)).toBe(true);
      const content = fs.readFileSync(route, 'utf-8');
      expect(content).not.toMatch(/sendSms|twilioClient|eskizToken/i);
    }
  });
});

