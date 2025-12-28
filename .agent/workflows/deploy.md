---
description: Deploy to Vercel and push updates
---

# Deploy & Update Workflow

## İlk Deployment (Sadece 1 Kez)

### 1. Vercel Hesabı Aç
- https://vercel.com adresine git
- GitHub hesabınla giriş yap (ücretsiz)

### 2. Projeyi GitHub'a Push Et
```bash
# Eğer git repo yoksa:
git init
git add .
git commit -m "Initial commit"

# GitHub'da yeni repo oluştur, sonra:
git remote add origin https://github.com/KULLANICI-ADINIZ/history-map-explorer.git
git push -u origin main
```

### 3. Vercel'de Import Et
1. Vercel dashboard'a git
2. "Add New Project" → "Import Git Repository" tıkla
3. GitHub repo'nu seç
4. **Environment Variables** ekle:
   - `VITE_SUPABASE_URL` = (Supabase project URL'iniz)
   - `VITE_SUPABASE_ANON_KEY` = (Supabase anon key'iniz)
5. "Deploy" tıkla
6. ✅ 2-3 dakikada deployment tamamlanır!

---

## Güncelleme Atma (Her Seferinde)

### Yöntem 1: Otomatik (Önerilen)
```bash
# Değişiklikleri commit et
git add .
git commit -m "Yeni özellik eklendi"

# GitHub'a push et
git push

# ✅ Vercel otomatik olarak deploy eder! (30 saniye)
```

### Yöntem 2: Manuel (Acil Durumlar)
```bash
# Build al
npm run build

# Vercel CLI ile deploy et (ilk seferde kurulum gerekir)
npx vercel --prod
```

---

## Build Kontrol (Deploy Öncesi Test)

```bash
# Production build oluştur
npm run build

# Build'i local test et
npm run preview

# Açılan adresi tarayıcıda test et (genelde http://localhost:4173)
```

---

## Sorun Giderme

### Build Hatası Alırsam?
- **TypeScript hatası**: `npm run build` sonuçlarına bak, hataları düzelt
- **Environment variables**: Vercel dashboard → Settings → Environment Variables kontrol et
- **Logs**: Vercel dashboard → Deployments → Son deployment → "View Function Logs"

### Site Yavaş Açılıyor?
- Vercel'in ücretsiz planı global CDN kullanır, ilk yükleme 2-3 saniye sürebilir
- Supabase free tier limit: 500MB database, 2GB bandwidth/ay

---

## Önerilen Workflow

```bash
# Değişiklik yap
# Test et: localhost:3000

# Build test
npm run build
npm run preview

# Sorun yoksa Git'e gönder
git add .
git commit -m "Açıklama"
git push

# Vercel otomatik deploy eder!
# Deploy durumunu görmek için: https://vercel.com/dashboard
```

---

## Hızlı Referans

| Komut | Ne Yapar |
|-------|----------|
| `npm run dev` | Geliştirme sunucusu (localhost:3000) |
| `npm run build` | Production build oluşturur |
| `npm run preview` | Build'i test et |
| `git push` | GitHub'a gönder → Vercel otomatik deploy |
| `npx vercel` | Direkt Vercel'e deploy (GitHub bypass) |

---

**İPUCU:** Her push'ta otomatik deployment olur. Bu yüzden sadece **main** branch'e push et, test için ayrı branch kullan!
