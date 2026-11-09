# Dersaadet 1900'ler

1900'lerin başındaki İstanbul'un üç boyutlu modeli ve üzerinde 50 kamu malı tarihi fotoğraf.
Statik sitedir; derleme adımı yoktur. Vercel'de `aitarih` projesi bu klasörü (`dersaadet/`) kök dizin olarak yayınlar.

- `index.html`, `app.js`: arayüz ve 3D sahne (three.js r128, CDN'den)
- `data.js`: kıyı, arazi, yapı yoğunluğu ve anıt konumları (30 m ve 60 m ızgaralar)
- `photos.js`: fotoğraf künyeleri, konumlar ve hikayeler
- `photos.json`: aynı fotoğraflar, ana AI Tarih uygulamasındaki `HistoryPhoto` şemasına yakın biçimde (içe aktarma için)

Kaynaklar sitedeki "Kaynaklar ve yöntem" panelinde listelenir. Fotoğraflar Wikimedia Commons'tan canlı yüklenir.
