# Xarita va Yandex Maps sozlamasi

## Hozirgi implementatsiya

Buyer katalogidagi xarita do‘kon pinlari va mahsulot ro‘yxatini `/api/map` dan, tanlangan do‘konning to‘liq inventarini `/api/map/stores/{sellerId}` dan oladi. Ikkala endpoint ham Prisma orqali PostgreSQL’dagi `User` va `Listing` bog‘lanishlarini o‘qiydi. Saqlangan sotuvchi koordinatasi `seller_pin`, manzil/hududdan olingan markaz esa `market_estimate` sifatida qaytadi.

Xaritadagi ko‘rinadigan tile’lar Leaflet va Carto Light tiles orqali chiqadi. Yandex bilan hozir URL deeplink/navigatsiya ishlatiladi; Yandex Maps JavaScript API xaritaning tile provider’i sifatida ulanmagan. Deeplink’lar API kalit talab qilmaydi.

## Yandex Maps JavaScript API ulash

Agar Yandex xarita layer’ini app ichida ishlatish kerak bo‘lsa:

1. Yandex Maps Developer Dashboard’da **JavaScript API 3.0** mahsulotini ulang va shu mahsulot uchun API key yarating.
2. Key’ning HTTP Referer chekloviga production domenini, lokal sinov uchun `localhost` domenini qo‘shing. JS API 3.0 referer cheklovini talab qiladi.
3. Key’ni `.env` ga `NEXT_PUBLIC_YANDEX_MAPS_API_KEY` nomi bilan qo‘ying. Bu browser’da ishlatiladigan, domen bilan cheklangan public key; secret/API token sifatida ko‘rmang.
4. Sahifada JS API’ni `https://api-maps.yandex.ru/v3/?apikey=<KEY>&lang=uz_UZ` orqali yuklang va `ymaps3.ready` tugagach xaritani yarating.
5. Key faollashishiga 15 daqiqagacha vaqt bering. To‘g‘ri domen refereri, HTTPS va dashboard’dagi API mahsulot ruxsatini tekshiring.

Kalit yo‘qligi sababli Yandex JS API kodiga uydirma qiymat qo‘yilmadi; hozirgi Leaflet/Carto xarita va Yandex navigatsiya linklari mustaqil ishlaydi.
