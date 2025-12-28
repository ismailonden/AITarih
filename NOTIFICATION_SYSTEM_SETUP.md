# 🔔 Bildirim Sistemi ve Kullanıcı Paneli - Kurulum Kılavuzu

## 📋 Tamamlanan Özellikler

### 1. 🔔 **Bildirim Sistemi**

#### **Supabase Kurulumu**
1. Supabase Dashboard'a gidin
2. SQL Editor'ü açın
3. `supabase_notifications_setup.sql` dosyasındaki tüm SQL kodunu çalıştırın

Bu şunları oluşturacak:
- ✅ `notifications` tablosu
- ✅ `comments` tablosu (yoksa)
- ✅ `likes` tablosu (yoksa)
- ✅ Otomatik bildirim trigger'ları
- ✅ RLS (Row Level Security) politikaları

#### **Bildirim Tipleri**
- 🆕 **new_user** - Yeni kullanıcı kaydı (Admin'lere)
- 📸 **new_photo** - Yeni fotoğraf yükleme (Admin'lere)
- ✅ **photo_approved** - Fotoğraf onaylandı (Kullanıcıya)
- ❌ **photo_rejected** - Fotoğraf reddedildi (Kullanıcıya)
- 💬 **comment** - Fotoğrafa yorum yapıldı (Fotoğraf sahibine)
- ❤️ **like** - Fotoğraf beğenildi (Fotoğraf sahibine)

#### **Otomatik Bildirimler**
Trigger'lar sayesinde şu durumlarda otomatik bildirim gönderilir:
- Yeni kullanıcı kayıt olduğunda → Tüm admin'lere
- Yeni fotoğraf yüklendiğinde → Tüm admin'lere
- Fotoğraf onaylandığında/reddedildiğinde → Yükleyen kullanıcıya
- Fotoğrafa yorum yapıldığında → Fotoğraf sahibine
- Fotoğraf beğenildiğinde → Fotoğraf sahibine

### 2. 👤 **Kullanıcı Dashboard'u**

#### **Özellikler:**
- ✅ **İstatistikler:**
  - Total Photos (Approved/Pending ayrımı ile)
  - Total Views (Ortalama görüntülenme)
  - Total Likes (Ortalama beğeni)
  - Total Comments (Ortalama yorum)
  
- ✅ **Fotoğraf Yönetimi:**
  - Tüm fotoğrafları tablo olarak görüntüleme
  - Durum göstergeleri (Approved/Pending/Rejected)
  - Görüntülenme, beğeni, yorum sayıları
  - Fotoğraf detayına gitme
  - Düzenleme butonu

- ✅ **Navigasyon:**
  - Ana haritaya dönüş
  - Admin paneline erişim (admin ise)
  - Logout

### 3. 🔔 **Notification Bell Component**

#### **Özellikler:**
- ✅ Real-time bildirimler (Supabase Realtime)
- ✅ Okunmamış bildirim sayacı
- ✅ Dropdown panel
- ✅ Bildirim tipleri için farklı ikonlar
- ✅ Zaman gösterimi (Just now, 5m ago, vb.)
- ✅ Tıklanabilir bildirimler (ilgili sayfaya yönlendirme)
- ✅ "Mark as read" fonksiyonu
- ✅ "Mark all as read" butonu

#### **Kullanım Yerleri:**
- ✅ Admin Panel (Header)
- ✅ Ana Sayfa (Header - giriş yapan kullanıcılar için)

---

## 🚀 Kurulum Adımları

### 1. **Supabase SQL Kurulumu**

```bash
# 1. Supabase Dashboard'a gidin
# 2. SQL Editor'ü açın
# 3. supabase_notifications_setup.sql dosyasını açın
# 4. Tüm içeriği kopyalayıp SQL Editor'e yapıştırın
# 5. "Run" butonuna tıklayın
```

### 2. **Dosyaları Kontrol Edin**

Yeni oluşturulan dosyalar:
```
src/
├── components/
│   ├── NotificationBell.tsx     ✅ Yeni
│   ├── EditPhotoModal.tsx       ✅ Mevcut
│   └── Toast.tsx                ✅ Mevcut
├── pages/
│   ├── UserDashboard.tsx        ✅ Yeni
│   ├── Admin.tsx                ✅ Güncellendi
│   └── Home.tsx                 ✅ Güncellendi
App.tsx                          ✅ Güncellendi
supabase_notifications_setup.sql ✅ Yeni
```

### 3. **Uygulamayı Çalıştırın**

```bash
npm run dev
```

---

## 📱 Kullanım Kılavuzu

### **Kullanıcı Olarak:**

1. **Giriş Yapın**
   - Ana sayfada "GİRİŞ YAP" butonuna tıklayın
   - Email ve şifre ile giriş yapın

2. **Dashboard'a Erişin**
   - Sağ üstteki profil resminize tıklayın
   - Veya direkt `/dashboard` adresine gidin

3. **Bildirimleri Görüntüleyin**
   - Sağ üstteki zil ikonuna tıklayın
   - Okunmamış bildirimler amber renkte gösterilir
   - Bildirime tıklayarak ilgili sayfaya gidin

4. **Fotoğraf Yükleyin**
   - Ana sayfada "Ekle" butonuna tıklayın
   - Haritadan konum seçin
   - Fotoğraf bilgilerini doldurun
   - Yükleyin (Onay bekleyecek)

5. **Bildirim Alın**
   - Fotoğrafınız onaylandığında bildirim alırsınız
   - Fotoğrafınıza yorum yapıldığında bildirim alırsınız
   - Fotoğrafınız beğenildiğinde bildirim alırsınız

### **Admin Olarak:**

1. **Admin Paneline Gidin**
   - Sağ üstteki "ADMIN" butonuna tıklayın
   - Veya `/admin` adresine gidin

2. **Bildirimleri Görüntüleyin**
   - Header'daki zil ikonuna tıklayın
   - Yeni kullanıcı kayıtlarını görün
   - Yeni fotoğraf yüklemelerini görün

3. **Kullanıcıları Onaylayın**
   - Users sayfasına gidin
   - Pending kullanıcıları onaylayın
   - Bildirim otomatik olarak gönderilir

4. **Fotoğrafları Yönetin**
   - Photos sayfasına gidin
   - Pending fotoğrafları onaylayın/reddedin
   - Kullanıcıya otomatik bildirim gider

---

## 🎯 Test Senaryoları

### **Senaryo 1: Yeni Kullanıcı Kaydı**
1. Yeni bir kullanıcı kayıt olsun
2. Admin hesabıyla giriş yapın
3. Zil ikonuna tıklayın
4. "New User Registration" bildirimi görünmeli
5. Bildirime tıklayın → Users sayfasına yönlendirilmeli

### **Senaryo 2: Fotoğraf Onaylama**
1. Admin olarak pending fotoğrafı onaylayın
2. Fotoğrafı yükleyen kullanıcı olarak giriş yapın
3. Zil ikonuna tıklayın
4. "Photo Approved" bildirimi görünmeli
5. Bildirime tıklayın → Fotoğraf detayına gitmeli

### **Senaryo 3: Yorum Bildirimi**
1. Bir fotoğrafa yorum yapın
2. Fotoğraf sahibi olarak giriş yapın
3. Zil ikonuna tıklayın
4. "New Comment" bildirimi görünmeli
5. Bildirime tıklayın → Fotoğraf detayına gitmeli

### **Senaryo 4: Beğeni Bildirimi**
1. Bir fotoğrafı beğenin
2. Fotoğraf sahibi olarak giriş yapın
3. Zil ikonuna tıklayın
4. "New Like" bildirimi görünmeli

---

## 🔧 Teknik Detaylar

### **Real-time Subscriptions**
```typescript
// NotificationBell.tsx içinde
const subscription = supabase
    .channel('notifications')
    .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${currentUser.id}`
    }, (payload) => {
        // Yeni bildirim geldiğinde otomatik güncelleme
    })
    .subscribe();
```

### **Trigger Örneği**
```sql
-- Yeni kullanıcı kaydında admin'lere bildirim
CREATE TRIGGER trigger_notify_admins_new_user
    AFTER INSERT ON profiles
    FOR EACH ROW
    WHEN (NEW.status = 'pending')
    EXECUTE FUNCTION notify_admins_new_user();
```

### **RLS Politikaları**
```sql
-- Kullanıcılar sadece kendi bildirimlerini görebilir
CREATE POLICY "Users can view own notifications" ON notifications
    FOR SELECT USING (auth.uid() = user_id);

-- Admin'ler tüm bildirimleri görebilir
CREATE POLICY "Admins can view all notifications" ON notifications
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
        )
    );
```

---

## 📊 Database Schema

### **notifications**
```sql
id          UUID PRIMARY KEY
user_id     UUID REFERENCES profiles(id)
type        VARCHAR(50)  -- 'new_user', 'new_photo', 'comment', 'like', etc.
title       VARCHAR(255)
message     TEXT
link        VARCHAR(500) -- URL to navigate
read        BOOLEAN DEFAULT FALSE
created_at  TIMESTAMP DEFAULT NOW()
metadata    JSONB        -- Extra data
```

### **comments**
```sql
id          UUID PRIMARY KEY
photo_id    UUID REFERENCES photos(id)
user_id     UUID REFERENCES profiles(id)
content     TEXT
created_at  TIMESTAMP DEFAULT NOW()
```

### **likes**
```sql
id          UUID PRIMARY KEY
photo_id    UUID REFERENCES photos(id)
user_id     UUID REFERENCES profiles(id)
created_at  TIMESTAMP DEFAULT NOW()
UNIQUE(photo_id, user_id)
```

---

## 🎨 UI/UX Özellikleri

### **Notification Bell**
- 🔴 Kırmızı badge (okunmamış sayısı)
- 🎨 Tip bazlı renkli ikonlar
- ⏰ Akıllı zaman gösterimi
- 🔗 Tıklanabilir linkler
- ✅ Mark as read animasyonu

### **User Dashboard**
- 📊 Gradient istatistik kartları
- 📸 Detaylı fotoğraf tablosu
- 🎯 Durum göstergeleri
- 📈 Ortalama hesaplamaları
- 🚀 Hızlı navigasyon

---

## 🐛 Sorun Giderme

### **Bildirimler Gelmiyor**
1. Supabase SQL'in çalıştırıldığından emin olun
2. Trigger'ların oluşturulduğunu kontrol edin:
   ```sql
   SELECT * FROM pg_trigger WHERE tgname LIKE '%notify%';
   ```
3. RLS politikalarını kontrol edin
4. Browser console'da hata var mı kontrol edin

### **Real-time Çalışmıyor**
1. Supabase Dashboard > Settings > API
2. Realtime'ın enabled olduğundan emin olun
3. `notifications` tablosu için Realtime açık mı kontrol edin

### **Dashboard Yüklemiyor**
1. `/dashboard` route'unun App.tsx'e eklendiğinden emin olun
2. UserDashboard.tsx dosyasının doğru import edildiğini kontrol edin

---

## ✅ Checklist

- [ ] Supabase SQL çalıştırıldı
- [ ] Notifications tablosu oluşturuldu
- [ ] Trigger'lar oluşturuldu
- [ ] RLS politikaları aktif
- [ ] NotificationBell component çalışıyor
- [ ] UserDashboard sayfası açılıyor
- [ ] Ana sayfada notification bell görünüyor
- [ ] Admin panelinde notification bell görünüyor
- [ ] Real-time bildirimler geliyor
- [ ] Bildirimler okunuyor olarak işaretlenebiliyor

---

## 🎉 Sonuç

Artık tam teşekküllü bir bildirim sisteminiz ve kullanıcı dashboard'unuz var!

**Özellikler:**
- ✅ Real-time bildirimler
- ✅ Otomatik trigger'lar
- ✅ Kullanıcı istatistikleri
- ✅ Fotoğraf yönetimi
- ✅ Modern UI/UX

**Kullanıcı Deneyimi:**
- Kullanıcılar kendi istatistiklerini görebilir
- Fotoğraflarını yönetebilir
- Bildirimleri takip edebilir
- Admin'ler tüm aktiviteleri izleyebilir

Başka bir özellik eklemek ister misiniz? 🚀
