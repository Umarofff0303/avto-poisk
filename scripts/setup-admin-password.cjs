const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline/promises');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readHidden(promptText) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== 'function') {
      reject(new Error('Bu buyruq terminalda interaktiv ishga tushirilishi kerak.'));
      return;
    }
    process.stdout.write(promptText);
    input.setRawMode(true);
    input.resume();
    let value = '';
    const onData = (chunk) => {
      const key = chunk.toString('utf8');
      if (key === '\u0003') {
        cleanup();
        reject(new Error('Bekor qilindi.'));
      } else if (key === '\r' || key === '\n') {
        cleanup();
        resolve(value);
      } else if (key === '\u007f' || key === '\b') {
        value = value.slice(0, -1);
      } else if (key >= ' ' && key !== '\u007f') {
        value += key;
      }
    };
    const cleanup = () => {
      input.off('data', onData);
      input.setRawMode(false);
      process.stdout.write('\n');
    };
    input.on('data', onData);
  });
}

async function main() {
  if (!process.stdin.isTTY) throw new Error('npm run admin:setup buyrug‘ini server terminalida bajaring.');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const defaultEmail = 'umarovvv0303@gmail.com';
  let email = (await rl.question(`Yagona admin emaili [${defaultEmail}]: `)).trim() || defaultEmail;
  rl.close();
  email = email.toLowerCase();
  if (!emailPattern.test(email)) throw new Error('To‘g‘ri email manzilini kiriting.');

  const password = await readHidden('Yangi admin paroli (kamida 12 belgi): ');
  if (password.length < 12 || password.length > 256) throw new Error('Parol 12–256 belgi bo‘lishi kerak.');
  const confirm = await readHidden('Parolni qayta kiriting: ');
  if (password !== confirm) throw new Error('Parollar mos kelmadi.');

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  const passwordHash = `scrypt.${salt}.${hash}`;
  const envPath = path.join(process.cwd(), '.env.local');
  let contents = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const values = { ADMIN_LOGIN_EMAIL: email, ADMIN_PASSWORD_HASH: passwordHash };
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    const pattern = new RegExp(`^${key}=.*$`, 'm');
    contents = pattern.test(contents) ? contents.replace(pattern, line) : `${contents}${contents.endsWith('\n') || !contents ? '' : '\n'}${line}\n`;
  }
  fs.writeFileSync(envPath, contents, { mode: 0o600 });
  fs.chmodSync(envPath, 0o600);
  process.stdout.write(`Admin login sozlandi: ${email}\nHash .env.local fayliga yozildi. Serverni qayta ishga tushiring.\n`);
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
