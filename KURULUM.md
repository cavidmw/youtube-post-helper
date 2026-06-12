# 🚀 Kurulum ve Test Talimatları

## Chrome'a Yükleme

### Adım 1: Geliştirici Modunu Aktif Edin
1. Chrome tarayıcınızı açın
2. Adres çubuğuna `chrome://extensions/` yazın ve Enter'a basın
3. Sağ üst köşedeki **Geliştirici modu** anahtarını açın

### Adım 2: Eklentiyi Yükleyin
1. **Paketlenmemiş öğe yükle** butonuna tıklayın
2. Bu klasörü seçin: `C:\Users\Cavid\Desktop\Gönderi kassad vnd`
3. Eklenti yüklendi! ✓

## İlk Kullanım

### Adım 3: Kanal Linkini Kaydedin
1. Chrome toolbar'ında eklenti ikonuna tıklayın
2. YouTube kanal linkinizi girin
   - Örnek: `https://www.youtube.com/@Кави`
   - Veya: `https://www.youtube.com/channel/UCxxxxxxxxx`
3. **Kaydet** butonuna basın

### Adım 4: Gönderi Panelini Açın
1. **Gönderi Panelini Aç** butonuna tıklayın
2. YouTube gönderi sayfanız açılacak
3. Sağ tarafta Side Panel otomatik açılacak

## Özellikler ve Kullanım

### 📝 Düzenleme Modu
- Sağ üstteki **kalem ikonuna** tıklayın
- Gelecek günlere tıklayarak gönderi türü atayın
- Modal açılır, istediğiniz türü seçin

### 🔢 Çoklu Seçim
- Düzenleme modundayken **çoklu seçim ikonuna** basın
- Birden fazla güne tıklayın (yeşil vurgu)
- **Seçilenlere Ata** butonuna basın
- Tüm seçili günlere aynı türü atayın

### 👁️ Görüntüleme Modu
- Kalem ikonuna tekrar basarak görüntüleme moduna geçin
- Herhangi bir güne tıklayın
- Detay ekranı açılır
- **Önceki/Sonraki Gün** butonlarıyla gezinin

### 📅 Ay Navigasyonu
- Sol/sağ ok butonlarıyla aylar arası geçiş
- Smooth animasyonlar
- Geçmiş günler soluk ve pasif
- Bugün kırmızı çerçeve ile vurgulu

### 🎨 Gönderi Türleri
1. **Resim** - Slayt/resim gönderileri
2. **Gif** - Animasyonlu içerikler
3. **Resim Anket** - Görselli anketler
4. **Test Sorusu** - Soru/cevap anketleri
5. **Oynatma Listesi** - Playlist paylaşımları
6. **Yok** - Atamayı temizle

## Test Senaryoları

### ✅ Test 1: Tekli Gün Atama
1. Düzenleme moduna geçin
2. Yarının tarihine tıklayın
3. "Resim" seçin
4. Takvimde kırmızı resim ikonu görünmeli

### ✅ Test 2: Çoklu Gün Atama
1. Çoklu seçim modunu aktif edin
2. 5 farklı güne tıklayın
3. "Seçilenlere Ata" butonuna basın
4. "Gif" seçin
5. Tüm seçili günlerde gif ikonu görünmeli

### ✅ Test 3: Görüntüleme ve Navigasyon
1. Görüntüleme moduna geçin
2. Atama yaptığınız bir güne tıklayın
3. Detay ekranında gönderi türü görünmeli
4. "Sonraki Gün" butonuna basın
5. Smooth geçiş olmalı

### ✅ Test 4: Veri Kalıcılığı
1. Birkaç güne atama yapın
2. Side panel'i kapatın
3. Tekrar açın
4. Tüm atamalar korunmuş olmalı

### ✅ Test 5: Ay Değiştirme
1. Sağ ok butonuna basın
2. Gelecek aya geçin
3. Smooth animasyon olmalı
4. Gelecek ay günleri aktif olmalı

## Sorun Giderme

### Side Panel Açılmıyor
- YouTube'un `/posts` sayfasında olduğunuzdan emin olun
- Sayfayı yenileyin (F5)
- Eklentiyi devre dışı bırakıp tekrar aktif edin

### Veriler Kayboldu
- `chrome://extensions/` sayfasında eklentinin aktif olduğunu kontrol edin
- Chrome'u yeniden başlatın
- Eklentiyi kaldırıp tekrar yükleyin (veriler silinir)

### İkonlar Görünmüyor
- `icons` klasöründe 3 PNG dosyası olmalı
- Eklentiyi kaldırıp tekrar yükleyin

## Geliştirme Notları

### Dosya Yapısı
```
youtube-post-scheduler/
├── manifest.json          # Eklenti yapılandırması
├── popup/                 # İlk kurulum ekranı
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── sidepanel/            # Ana takvim arayüzü
│   ├── sidepanel.html
│   ├── sidepanel.css
│   └── sidepanel.js
└── icons/                # Eklenti ikonları
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

### Veri Yapısı (chrome.storage.local)
```javascript
{
  "channelUrl": "https://www.youtube.com/@KanalAdı",
  "posts": {
    "2026-04-28": "resim",
    "2026-04-29": "gif",
    "2026-05-01": "resim-anket"
  }
}
```

### Özelleştirme
- Renkler: `sidepanel.css` içinde CSS değişkenleri
- Gönderi türleri: `sidepanel.js` içinde `POST_TYPES` objesi
- Animasyon süreleri: CSS `transition` ve `animation` değerleri

## Destek

Herhangi bir sorun yaşarsanız:
1. Chrome DevTools Console'u açın (F12)
2. Hata mesajlarını kontrol edin
3. `chrome://extensions/` sayfasında eklenti detaylarına bakın

---

**Başarılar! 🎉**
