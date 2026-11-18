---
name: web-design-guidelines
description: Apply the AvtoPoisk daylight catalog rules when designing, editing, or reviewing its Next.js and Tailwind interfaces on the web or in Telegram Mini App.
---

# AvtoPoisk web design guidelines

### Kunduzgi katalog dizayni

- **Fon va matn.** Veb va Telegram Mini App katalogida tizim mavzusidan qat’i nazar yorug‘ rejimni qo‘llang. Sahifa foni `#F4F5F7`, asosiy matn `#0F172A`, ikkilamchi matn `#475569`.
- **Kartalar va panellar.** Sirt `#FFFFFF`, chegara `1px solid #E2E8F0`. Interaktiv kartaning chegarasi hover holatida `#CBD5E1` bo‘lsin (`hover:border-[#CBD5E1]`). Xira katta soyalar (`shadow-xl`) va qorong‘i o‘yin uslubidagi gradientlar taqiqlanadi.
- **Brend va asosiy tugma.** Autodoc Safety Orange `#EA580C` rangini ishlating. Asosiy tugmada `font-bold text-white`, hover holatida fon `#C2410C` bo‘lsin.
- **Texnik sirtlar.** Avtomobil tanlash paneli va bannerlarda Deep Slate Steel `#0F172A` fon, oq matn va oq kiritish maydonlarini ishlating. Maydon ichidagi qiymat `#0F172A` rangida o‘qilsin.
- **Texnik qiymatlar.** Har bir OEM kodi, VIN, yil hamda UZS va USD narxiga `font-mono tabular-nums` qo‘llang. Bu qoida kiritish maydonlari, kartalar, jadvallar, tafsilotlar va ikkilamchi narxga ham tegishli.
- **Shakl.** Karta, maydon va tugma burchaklari 4–6 px (`rounded` yoki `rounded-md`) bo‘lsin. `rounded-3xl` taqiqlanadi. Bosh sahifaga bezak sifatida 3D WebGL canvas joylashtirmang.

### Amalda tekshirish

Katalog sahifasini o‘zgartirganda avval `src/app/globals.css` va `tailwind.config.ts` dagi ranglarni, so‘ng tegishli komponentning lokal klasslarini tekshiring. Narxni ko‘rsatishda mavjud `PriceDisplay` va `CurrencyContext` oqimidan foydalaning.

Brauzerda mobil va desktop o‘lchamida oching. Karta chegarasi va asosiy tugmaning hover rangini, texnik qiymatlarning hisoblangan shriftini va `font-variant-numeric` qiymatini tekshiring. Qorong‘i tizim mavzusida ham sahifa foni kunduzgi rangda qolishini tasdiqlang.
