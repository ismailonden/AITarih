# 🔑 API Anahtarları Kurulum Rehberi

Bu uygulama iki farklı AI servisi kullanıyor:
1. **Gemini AI** - Fotoğraf analizi için
2. **DeepAI** - Fotoğraf renklendirme için

## 📝 Adım 1: Gemini API Anahtarı Alma (ÜCRETSİZ)

### 1.1 Google AI Studio'ya Giriş Yapın
- **Link**: https://aistudio.google.com/app/apikey
- Google hesabınızla giriş yapın

### 1.2 API Anahtarı Oluşturun
1. Sayfada "**Create API Key**" butonuna tıklayın
2. Açılan pencerede "**Create API key in new project**" seçin
3. API anahtarınız otomatik oluşturulacak
4. 🔐 **Anahtarı kopyalayın** (sadece bir kez gösterilir!)

### 1.3 Günlük Limitler (Ücretsiz Plan)
- ✅ Günde **1,500 istek**
- ✅ Dakikada **15 istek**
- ✅ Çoğu kullanım için yeterli!

---

## 🎨 Adım 2: DeepAI API Anahtarı Alma

### 2.1 DeepAI'ye Kayıt Olun
- **Link**: https://deepai.org/dashboard
- Email ile kayıt olun (ücretsiz)

### 2.2 Dashboard'dan API Anahtarını Alın
1. Giriş yaptıktan sonra **Dashboard** sayfasına gidin
2. Sayfanın üst kısmında **API Key** görünecek
3. 🔐 **Anahtarı kopyalayın**

### 2.3 Ücretsiz Plan Limitleri
- ⚠️ **Günlük limit çok düşük** (genelde 5-10 istek)
- 💳 **402 hatası alıyorsanız**: Günlük limitiniz dolmuş demektir
- ⏰ **Çözüm**: Yarın tekrar deneyin veya ücretli plana geçin

**Not**: DeepAI ücretsiz planı çok sınırlıdır. Bu uygulamada günde **maksimum 5 renklendirme** yapma limiti koyulmuştur.

---

## ⚙️ Adım 3: .env Dosyasını Yapılandırın

### 3.1 .env Dosyasını Açın
Proje klasöründeki `.env` dosyasını bir metin editörü ile açın.

### 3.2 API Anahtarlarınızı Ekleyin
```env
VITE_SUPABASE_URL=https://zlpbhffejusmcefdnbci.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Gemini AI API Key
VITE_GEMINI_API_KEY=AIzaSy...buraya_gemini_anahtarınızı_yapıştırın

# DeepAI API Key  
VITE_DEEPAI_API_KEY=quickstart-...buraya_deepai_anahtarınızı_yapıştırın
```

### 3.3 Dosyayı Kaydedin
- **Ctrl + S** ile kaydedin
- Tırnak işareti **KULLANMAYIN**
- Boşluk **BIRAKMAYIN**

---

## 🚀 Adım 4: Uygulamayı Yeniden Başlatın

### 4.1 Geliştirme Sunucusunu Yeniden Başlatın
Terminalde şu komutları çalıştırın:

```bash
# Ctrl + C ile mevcut sunucuyu durdurun
# Sonra yeniden başlatın:
npm run dev
```

### 4.2 Tarayıcıyı Yenileyin
- **F5** veya **Ctrl + R** ile sayfayı yenileyin
- Artık AI özellikleri çalışmalı! 🎉

---

## 🐛 Sorun Giderme

### ❌ "404 hatası" alıyorsanız:
- **Neden**: Gemini API anahtarı yanlış veya geçersiz
- **Çözüm**: API anahtarınızı kontrol edin ve yeniden alın

### 💳 "402 hatası" alıyorsanız:
- **Neden**: DeepAI ücretsiz limitiniz dolmuş
- **Çözüm**: 
  - Yarın tekrar deneyin
  - Veya yeni bir DeepAI hesabı açın
  - Veya ücretli plana geçin

### 🔑 "API anahtarı yapılandırılmadı" uyarısı:
- **Neden**: .env dosyasında anahtarlar yok
- **Çözüm**: Adım 3'ü tekrar kontrol edin

### 🌐 "İnternet bağlantısı hatası":
- **Neden**: İnternet bağlantınız yok
- **Çözüm**: İnternet bağlantınızı kontrol edin

---

## 💡 İpuçları

1. **API Anahtarlarını Kimseyle Paylaşmayın** 🔐
   - Bu anahtarlar sizin hesabınıza bağlı
   - Başkaları kullanırsa limitiniz hızla tükenir

2. **DeepAI Limitine Dikkat Edin** ⏰
   - Günde sadece 5 renklendirme yapabilirsiniz
   - Bu uygulama bunu otomatik kontrol eder

3. **Gemini API Çok Cömert** 🎁
   - Günde 1,500 istek normalden çok fazla
   - Rahatça kullanabilirsiniz!

4. **.env Dosyasını Git'e Eklemeyin** 🚫
   - `.gitignore` dosyası bunu zaten engelliyor
   - Güvenlik için önemli!

---

## 📞 Yardım

Sorunlar devam ederse:
1. Console'u açın (**F12** > Console)
2. Hata mesajlarını kontrol edin
3. API anahtarlarının doğru kopyalandığından emin olun
4. Sunucuyu yeniden başlatın

**Başarılar!** 🚀
