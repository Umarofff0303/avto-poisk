# AvtoPoisk Doimiy Qoidasi: Git & Auto-Deployment Protokoli

> Ushbu qoida loyiha davomida qat'iy saqlanishi shart va hech qachon buzilmasligi kerak!

1. **Tushunarli va Qaytarib Olishga Qulay Commit Xabarlari**: Har bir Git commit uchun aniq, batafsil va tushunarli izoh yoziladi.
2. **GitHub Push -> AWS EC2 Avtomatik Yangilanish**: Har safar GitHub `main` tarmog'iga push qilinganda, GitHub Actions yoki `./scripts/deploy-sync.sh` orqali AWS EC2 (`13.239.85.220`) serveri avtomatik `git pull` qilib, zero-downtime rejimida yangilanadi.
3. **Ushbu pipeline buzilmasin**: Loyiha davomida ushbu avtomatlashtirilgan jarayon va deploy qoidalariga tegilmaydi va saqlanadi.
