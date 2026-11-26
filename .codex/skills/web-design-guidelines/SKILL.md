---
name: web-design-guidelines
description: Apply the AvtoPoisk daylight catalog rules when designing, editing, or reviewing its Next.js and Tailwind interfaces on the web or in Telegram Mini App.
---

# AvtoPoisk web design guidelines

### Kunduzgi katalog dizayni

- **Fon va matn.** Veb va Telegram Mini App katalogida tizim mavzusidan qat’i nazar doimiy yorug‘ rejimni (`color-scheme: light`) qo‘llang. Sahifa foni `--background` (`#F5F5F7`), asosiy matn `--foreground` (`#1D1D1F`), ikkilamchi matn `--muted` (`#86868B`). `dark:` klasslarini ishlatmang.
- **Kartalar va panellar.** Sirt `--surface` (`#FFFFFF`), chegara `1px solid var(--border)` (`#E5E5EA`). Interaktiv kartaning chegarasi hover holatida `#D1D1D6` (`var(--border-hover)`) bo‘lsin. Xira katta soyalar (`shadow-xl`, `shadow-2xl`) va qorong‘i o‘yin uslubidagi gradientlar taqiqlanadi.
- **Brend va asosiy tugma.** Yagona brend aksent rangi `--accent` (`#2F80ED`) ni ishlating (`#007AFF` yoki `orange-*` aralashtirmang). Asosiy tugmada `font-bold text-white`, hover holatida `--accent-hover` (`#1F6FD0`) bo‘lsin.
- **Texnik sirtlar.** Avtomobil tanlash paneli, so‘rov banneri va footerda `#1D1D1F` fon, oq matn va oq kiritish maydonlarini ishlating. Maydon ichidagi qiymat `#1D1D1F` (`text-slate-900`) rangida o‘qilsin.
- **Texnik qiymatlar.** Har bir OEM kodi, VIN, yil hamda UZS va USD narxiga `font-mono tabular-nums` (`JetBrains Mono`) qo‘llang. Bu qoida kiritish maydonlari, kartalar, jadvallar, tafsilotlar va ikkilamchi narxga ham tegishli.
- **Shakl va Tailwind v3 qoidalari.** Karta, maydon va tugma burchaklari 4–6 px (`rounded` yoki `rounded-md`) bo‘lsin (`rounded-3xl` / `rounded-t-3xl` taqiqlanadi). Loyiha Tailwind v3.4 da ishlaydi — `shadow-xs`, `shadow-2xs`, `outline-hidden` kabi Tailwind v4 klasslarini ishlatmang (`shadow-sm`, `outline-none` ishlating).
- **Xabarlar va yuklanish.** Brauzerning `alert()`, `confirm()`, `prompt()` funksiyalarini ishlatmang — `sonner` toast va maxsus tasdiqlash modallaridan foydalaning. Spinnerlarda `animate-spin`, skeletonlarda `animate-pulse` bo‘lsin.

### Amalda tekshirish

Katalog sahifasini o‘zgartirganda avval `src/app/globals.css` va `tailwind.config.ts` dagi tokenlarni, so‘ng tegishli komponentning lokal klasslarini tekshiring. Narxni ko‘rsatishda mavjud `PriceDisplay` va `CurrencyContext` oqimidan foydalaning.

Brauzerda mobil (`390×844`) va desktop (`1440×900`) o‘lchamida oching. Karta chegarasi, asosiy tugma kontrasti (`text-white`), `font-mono tabular-nums` shrifti hamda qorong‘i tizim mavzusida ham sahifa foni kunduzgi rangda qolishini tasdiqlang.
