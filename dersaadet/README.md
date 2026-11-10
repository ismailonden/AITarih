# Dersaadet 1900'ler

1900'lerin başındaki İstanbul'un üç boyutlu modeli ve üzerinde 95 tarihi fotoğraf ile 18 dönem filmi. Sokak seviyesinde yürünebilen caddeler, binilebilen dört tramvay hattı ve 1910'larla bugünü karşılaştıran "Bugün" katmanı.
Statik sitedir; derleme adımı yoktur. Vercel'de `aitarih` projesi bu klasörü (`dersaadet/`) kök dizin olarak yayınlar.

- `index.html`, `app.js`: arayüz ve 3D sahne (three.js r128, CDN'den)
- `data.js`: kıyı, arazi, yapı yoğunluğu ve anıt konumları (30 m ve 60 m ızgaralar)
- `roads.js`: OpenStreetMap'ten dönem dokusuna göre ayıklanmış yol ağı (`ROADS`) ve ayrıntılı cadde ile tramvay güzergahları (`ROUTES`), metre cinsinden
- `photos.js`, `photos_more.js`: fotoğraf ve video künyeleri, konumlar ve hikayeler
- `photos.json`: aynı fotoğraf ve videolar (`type: photo|video`), ana AI Tarih uygulamasındaki `HistoryPhoto` şemasına yakın biçimde (içe aktarma için)

Kaynaklar sitedeki "Kaynaklar ve yöntem" panelinde listelenir. Fotoğraflar Wikimedia Commons'tan canlı yüklenir.
