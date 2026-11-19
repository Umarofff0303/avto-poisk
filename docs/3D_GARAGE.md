# AvtoPoisk 3D garaj

Bosh sahifadagi **3D garaj** havolasi `/garage` sahifasini ochadi. Three.js sahnasi shu yo‘lga kirilganda `next/dynamic` orqali, SSR o‘chirilgan holda yuklanadi; oddiy katalog WebGL yuklanishini kutmaydi. Garaj uchun dark premium va ko‘k aksentlar ishlatilgan, katalogning kunduzgi dizayni saqlangan.

## Avtomobil va moslik

Ko‘rsatiladigan haqiqiy model — **Ferrari 458 Italia**, muallif **vicent091036**, litsenziya **CC BY 4.0**. Manba, litsenziya dalillari va o‘zgartirishlar [model README faylida](../public/models/ferrari-458/README.md) keltirilgan; kredit garajda ham ko‘rsatiladi.

Bu katalog bo‘ylab yurish uchun vizual namuna. `CarSelector` orqali tanlangan Chevrolet yoki boshqa avtomobil `CatalogContext` dagi ehtiyot qism moslik filtrini o‘zgartiradi; Ferrari modeli boshqa avtomobilga aylantirilmaydi. Qism tanlanganda eski matnli qidiruv tozalanadi, tanlangan avtomobil saqlanadi va `/?zone=<toifa>#catalog-results` ochiladi. URL toifalari `parsePartZone` orqali tekshiriladi.

## Fayllar va boshqaruv

| Fayl | Vazifasi |
| --- | --- |
| `src/app/garage/page.tsx` | Sahifa, model krediti, katalogga o‘tish va kechiktirilgan import |
| `src/components/3d/SpatialConfigurator.tsx` | Canvas, studio yoritish, soya, yuklanish va xatolik holatlari |
| `src/components/3d/CarAssembly.tsx` | Haqiqiy GLB, PBR materiallar, mesh bosilishi va belgilar |
| `src/components/3d/CameraRig.tsx` | Orbit, zoom, boshlang‘ich ko‘rinishga qaytish |
| `src/components/3d/ConfiguratorHUD.tsx` | Kuzov ranglari, toifalar, moslik avtomobili va detal so‘rovi |
| `src/lib/vehicle-studio.ts` | `VEHICLE_MODEL_URL`, mesh-toifa xaritasi va hotspot koordinatalari |
| `src/lib/part-zones.ts` | Umumiy toifalar va xavfsiz katalog havolalari |

Sichqoncha yoki bir barmoq bilan aylantirish, ikki barmoq yoki boshqaruv tugmalari bilan zoom ishlaydi. **360°** tugmasi avtomatik aylantirishni yoqadi; qo‘lda boshqarish uni to‘xtatadi. **Belgilar** fazoviy toifa tugmalarini ko‘rsatadi. Kamera tiklanganda oldingi aylanish inersiyasi tozalanadi.

Mesh bosilishi modelning haqiqiy nomlari bo‘yicha ishlaydi: kuzov, g‘ildirak, disk, shina, tormoz va faralar. Muhim istisnolar: asl modeldagi `brakes` — orqa stop-chiroq; `brake` esa g‘ildirak tormozi. `glass` oynalar va fara qopqoqlarini birlashtirgani uchun old faralar bosilgan koordinata orqali ajratiladi. Dvigatel va osma mexanizmlari bu modelda alohida batafsil qismlar sifatida mavjud emas: ular nomlangan hotspot va oddiy toifa tugmalari orqali ochiladi. Soxta mexanik geometriya qo‘shilmagan.

## Modelni tayyorlash va almashtirish

Ishlaydigan model: `public/models/ferrari-458/ferrari-optimized.glb`. Asl Draco siqilgan `ferrari.glb` ham shu papkada saqlanadi. O‘zgartirilgan faylni loyiha ildizidan qayta yaratish:

```bash
npm ci
node scripts/prepare-vehicle-model.cjs
```

Skript Draco’ni oldindan ochadi, ishlatilmagan UV’larni olib tashlaydi, normal va indekslarni ixchamlaydi; asl uchburchaklar, koordinatalar va tugun transformatsiyalari saqlanadi. `draco3d` mavjud lockfile orqali o‘rnatiladi. Brauzerda `useGLTF(url, false, false)` ishlatiladi: tashqi decoder, CDN yoki Worker kerak emas. Bu konvertor aynan saqlangan Ferrari manbasiga moslangan; teksturali yoki boshqa tuzilmadagi modelga o‘zgarishsiz qo‘llanmasin.

Modelni almashtirish uchun:

1. Mos litsenziyali, imkon qadar barcha resurslari ichiga joylangan GLB’ni `public/models/<avtomobil>/` ichiga qo‘ying; muallif, manba, litsenziya va o‘zgartirishlarni yozing.
2. `VEHICLE_MODEL_URL` ni yangilang. Materiallar va mesh nomlarini `CarAssembly` hamda `getVehiclePartZone` bilan moslang.
3. O‘lchov, +Y yuqori yo‘nalishi, −Z old tomon va Y≈0 yer sathini tekshiring. Kamera masofalari, fara koordinata sharti va barcha hotspotlarni yangi modelga moslang.
4. Garaj sarlavhasi/krediti va `public/images/car-3d/ferrari-studio.png` o‘rnidagi statik fallback rasmini yangilang. Fallback haqiqiy model renderi bo‘lsin.

Faqat fayl URL’ini almashtirish qismlarni to‘g‘ri tanlash uchun yetarli emas.

## Tezlik va xatolik holatlari

Sahna `frameloop="demand"` bilan faqat zarur paytda chiziladi. Garaj ko‘rinmay qolganda yoki brauzer yashirilganda render to‘xtaydi. Mobil DPR — 1, desktop chegarasi — 1.5; environment 128/256, contact shadow 256/512 piksel. Environment va yumshoq soya `frames={1}` bilan hisoblanadi. `alpha: true` contact shadow render target’ining shaffofligi uchun saqlanadi. Hotspotlarda to‘liq modelga har kadrda occlusion raycast ishlatilmaydi. Drei komponentlari alohida modullardan import qilinadi (`Html` — `web/Html`).

Yuklanayotganda animatsiya va holat matni bor. WebGL2 mavjud bo‘lmasa, kontekst yo‘qolsa, model xato bersa yoki yuklanish 45 soniyadan oshsa, statik rasm, tushunarli xabar va **Qayta yuklash** chiqadi. Qayta urinish GLTF keshini tozalab, sahnani qayta yaratadi. Pastdagi HTML toifa tugmalari va detal so‘rovi WebGL holatidan mustaqil qoladi.

## Tekshirish

```bash
npx tsc --noEmit
npm test
npm run build
```

Brauzerda desktop va mobil o‘lchamlarda orbit, zoom, reset, rang, mesh/hotspot bosilishi, katalogga o‘tish, Back va filtr tozalashni tekshiring. GLB so‘rovini bloklab hamda WebGL2’ni o‘chirib fallback va qayta urinishni sinang. Haqiqiy Telegram qurilmalarida pinch-zoom, ilovadan chiqib qaytish va sust tarmoqni alohida tekshirish zarur. Bu qo‘llanma yakuniy test natijalarini tasdiqlovchi hisobot emas.
