const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export function isTurnstileConfigured(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY?.trim() &&
      process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY?.trim()
  );
}

/**
 * Verifies a Cloudflare Turnstile response token when Turnstile secret key is configured.
 * Fails open gracefully if Cloudflare Turnstile keys are not yet configured in environment.
 */
export async function verifyTurnstileToken(params: {
  token?: string | null;
  remoteIp?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const secretKey = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY?.trim();
  if (!secretKey) {
    return { ok: true };
  }

  const token = params.token?.trim();
  if (!token) {
    return {
      ok: false,
      error: 'Iltimos, Cloudflare xavfsizlik tekshiruvini (Turnstile) tasdiqlang.',
    };
  }

  try {
    const body = new URLSearchParams({
      secret: secretKey,
      response: token,
    });
    if (params.remoteIp) {
      body.set('remoteip', params.remoteIp);
    }

    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    if (!res.ok) {
      return {
        ok: false,
        error: 'Cloudflare xavfsizlik tekshiruvi vaqtincha javob bermadi. Qayta urinib ko‘ring.',
      };
    }

    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return {
        ok: false,
        error: 'Xavfsizlik tekshiruvi muvaffaqiyatsiz tugadi. Sahifani yangilab qayta urinib ko‘ring.',
      };
    }

    return { ok: true };
  } catch (err) {
    console.error('[Cloudflare Turnstile Error]:', err);
    return {
      ok: false,
      error: 'Cloudflare xavfsizlik tekshiruvida tarmoq xatosi yuz berdi.',
    };
  }
}
