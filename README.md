# UymaUy — MVP (HTML, CSS, JavaScript)

UymaUy ko'chmas mulk platformasining backendsiz, faqat HTML/CSS/JS'da yozilgan ishlaydigan MVP nusxasi.
U uchta saytdan iborat va ular bitta ma'lumotlar bazasini ishlatadi. Baza brauzerning `localStorage` xotirasida saqlanadi.

| Sayt | Fayl | Kim uchun |
|---|---|---|
| Portal (uymauy.uz) | `index.html` | Uy qidiruvchilar va xususiy sotuvchilar |
| Agentlik CRM | `crm.html` | Agentlik xodimlari |
| Superadmin paneli | `admin.html` | Platforma administratori |

Demo ma'lumotlar Buxoroda joylashgan: 3 ta agentlik, 35 ta e'lon, mijozlar, bitimlar, vazifalar va portal so'rovlari.

## Ishga tushirish

O'rnatish yoki yig'ish (build) shart emas.

```bash
# 1-usul: istalgan statik server (tavsiya etiladi)
python -m http.server 8080
# keyin brauzerda: http://localhost:8080

# 2-usul: Node bo'lsa
npx serve .
```

`index.html` faylini ikki marta bosib ochsa ham ishlaydi. Lekin ba'zi brauzerlar `file://` sahifalari orasida xotirani bo'lishmaydi, shuning uchun server orqali ochgan ma'qul.
Xarita (Leaflet + OpenStreetMap) uchun internet kerak. Internet bo'lmasa, xarita o'rnida xabar chiqadi, qolgan hamma narsa ishlayveradi.

GitHub Pages'ga joylash: repo → Settings → Pages → Branch `main`, papka `/ (root)`.

## Demo hisoblar

| Joy | Login | Parol | Rol |
|---|---|---|---|
| CRM | `demo` | `demo12345` | Buxoro Uy-Joy — egasi (hamma ruxsat) |
| CRM | `demo_dir` | `demo12345` | direktor |
| CRM | `demo_op` | `demo12345` | operator |
| CRM | `demo_ag` | `demo12345` | agent (faqat o'z yozuvlari) |
| CRM | `rival` | `demo12345` | Ark Realty — egasi (boshqa agentlik) |
| CRM | `kogon` | `demo12345` | Kogon Invest — egasi |
| Superadmin | `admin` | `admin12345` | superadmin |
| Portal | istalgan telefon | SMS kod ekranda chiqadi | `(90) 111-22-33` hisobida tayyor ma'lumot bor |

## Imkoniyatlar

**Portal**
- Bosh sahifa: qidiruv, TOP va yangi e'lonlar, tumanlar, agentliklar.
- Qidiruv: bitim, tur, tuman, xona, narx, maydon va kalit so'z bo'yicha filtr; saralash; sahifalash; xaritada ko'rish.
- E'lon sahifasi: galereya, parametrlar, xarita, telefonni ko'rsatish, agentga xabar yuborish (CRM'ga so'rov bo'lib tushadi), ipoteka kalkulyatori, o'xshash e'lonlar.
- Agentliklar ro'yxati va har bir agentlik sahifasi.
- "Uy narxi": o'xshash e'lonlar bo'yicha baholash (IQR bilan chetki qiymatlar olib tashlanadi).
- SMS kod bilan kirish (demo: kod ekranda chiqadi).
- Kabinet: sevimlilar, so'rovlar, o'z e'lonlarim (moderatsiyaga boradi), TOPga chiqarish (Payme/Click taqlidi), profil.

**CRM** (har bir agentlik faqat o'z ma'lumotini ko'radi)
- Bosh sahifa: ko'rsatkichlar, vazifalarim, yangi so'rovlar, voronka.
- E'lonlar: ro'yxat va filtr; yaratish va tahrirlash (rasm yuklash, xaritada belgilash, tavsifni avtomatik yozish); portalga yuborish, moderatsiya, TOP (balansdan), sotildi, arxiv.
- Uy egasining telefoni va narxi faqat ruxsati bor xodimga yoki e'lon agentiga ko'rinadi.
- Mijozlar: talab va byudjet, mos e'lonlar (0–100 ball va sabablar), izohlar tarixi, takror telefonni tekshirish. Ruxsat bo'lmasa telefon yashiriladi.
- So'rovlar: portaldan kelganlar, bir bosishda mijozga aylantirish.
- Bitimlar: kanban (sudrab o'tkazish). "Yutildi" bosqichida e'lon sotilgan bo'ladi va mijoz holati yangilanadi.
- Vazifalar: kechikkan, bugungi va keyingi vazifalar.
- Hisobot: oylar bo'yicha komissiya, xodimlar samaradorligi.
- Xodimlar: qo'shish va tahrirlash, rollar va ruxsatlar jadvali. Xodim faqat o'zida bor ruxsatlarni bera oladi.
- Balans: to'ldirish, tarif almashtirish, tranzaksiyalar. Tarif faol e'lonlar sonini cheklaydi.
- Sozlamalar va profil (parolni o'zgartirish).
- 5 marta noto'g'ri parol kiritilsa, kirish 5 daqiqaga bloklanadi.

**Superadmin**
- Moderatsiya navbati: tasdiqlash, yoki sabab ko'rsatib rad etish.
- Barcha e'lonlar, e'lonni bloklash.
- Agentliklar: yaratish (egasining hisobi bilan birga), o'chirish va tiklash (ma'lumot o'chmaydi), balansni tuzatish, parolni tiklash.
- Portal foydalanuvchilari, moliya, platforma sozlamalari (moderatsiya, limitlar, TOP narxi, kurs, tariflar).
- Audit jurnali, JSON zaxira nusxa (eksport va import), demo holatga qaytarish.

Bir tabda o'zgargan ma'lumot boshqa tabda o'zi yangilanadi. Masalan, superadmin e'lonni tasdiqlasa, ochiq CRM va portal sahifalari yangilanadi.

## Tuzilma

```
index.html, crm.html, admin.html
assets/
  css/base.css      umumiy: ranglar, shriftlar, tugmalar, formalar, modal
  css/portal.css    portal ko'rinishi
  css/app.css       CRM va superadmin: yon menyu, kanban, jadvallar
  js/core.js        ma'lumotlar bazasi, demo ma'lumotlar, ruxsatlar, router, yordamchilar
  js/shell.js       CRM va superadmin qobig'i va kirish sahifasi
  js/portal.js      portal sahifalari
  js/crm.js         CRM sahifalari
  js/admin.js       superadmin sahifalari
  img/photos/       demo rasmlar
  fonts/            Onest va Unbounded (SIL OFL)
```

Kutubxona va yig'ish vositasi yo'q. Faqat xarita uchun Leaflet CDN'dan yuklanadi.
Sahifalar hash-router bilan ishlaydi (`#/qidiruv`, `#/e/12`), shuning uchun istalgan statik hostingda ishlaydi.

## Cheklovlar (MVP)

- Server yo'q: ma'lumotlar faqat shu brauzerda saqlanadi. Boshqa kompyuterga o'tkazish uchun superadmin → Ma'lumotlar → JSON zaxira.
- Parollar ochiq saqlanadi va kirish brauzerda tekshiriladi. Bu faqat namoyish uchun, haqiqiy xavfsizlik emas.
- SMS, Payme va Click taqlid qilinadi.
- Yuklangan rasmlar kichraytirilib localStorage'ga yoziladi (taxminan 5 MB chegara), shuning uchun juda ko'p rasm yuklab bo'lmaydi.
