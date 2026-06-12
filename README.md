# YouTube Gönderi Planlayıcı Chrome Eklentisi

YouTube içerik üreticileri için ay/gün bazlı gönderi türü planlama takvimi sunan Chrome Side Panel eklentisi.

## Özellikler

- 📅 **Aylık Takvim Görünümü** - iOS tarzı smooth geçişler
- ✏️ **Düzenleme Modu** - Tekli ve çoklu gün seçimi
- 👁️ **Görüntüleme Modu** - Detay ekranı ve navigasyon
- 💾 **Kalıcı Veri** - Tüm planlamalar tarayıcıda saklanır
- 🎨 **Dark/Glassmorphism** - Modern ve göz yormayan tasarım

## Kurulum

### 1. İkon Dosyalarını Ekleyin

`icons` klasörüne aşağıdaki boyutlarda ikonlar ekleyin:
- `icon16.png` (16x16 piksel)
- `icon48.png` (48x48 piksel)
- `icon128.png` (128x128 piksel)

**Basit ikon oluşturma:**
- Online araçlar: https://favicon.io/ veya https://www.canva.com/
- Kırmızı arka plan üzerine beyaz takvim sembolü önerilir

### 2. Chrome'a Yükleyin

1. Chrome'da `chrome://extensions/` adresine gidin
2. Sağ üst köşeden **Geliştirici modu**nu aktif edin
3. **Paketlenmemiş öğe yükle** butonuna tıklayın
4. Bu klasörü seçin

### 3. İlk Kurulum

1. Eklenti ikonuna tıklayın
2. YouTube kanal linkinizi girin (örn: `https://www.youtube.com/@KanalAdınız`)
3. **Kaydet** butonuna basın
4. **Gönderi Panelini Aç** butonuna tıklayın

## Kullanım

### Düzenleme Modu

1. Sağ üst köşedeki **kalem ikonuna** tıklayın
2. Gelecek günlere tıklayarak gönderi türü atayın
3. **Çoklu seçim** için ikinci ikona basın ve birden fazla gün seçin
4. Seçili günlere toplu atama yapın

### Görüntüleme Modu

1. Kalem ikonuna tekrar basarak görüntüleme moduna geçin
2. Herhangi bir güne tıklayarak detayları görün
3. Önceki/Sonraki butonlarıyla günler arası geçiş yapın

### Gönderi Türleri

- 📸 **Resim** - Slayt/resim gönderileri
- 🎬 **Gif** - Animasyonlu içerikler
- 📊 **Resim Anket** - Görselli anketler
- ❓ **Test Sorusu** - Soru/cevap anketleri
- 🎵 **Oynatma Listesi** - Playlist paylaşımları
- ❌ **Yok** - Atamayı temizle

## Teknik Detaylar

- **Manifest:** V3
- **Framework:** Vanilla JavaScript
- **Depolama:** chrome.storage.local
- **API:** Chrome Side Panel API

## Dosya Yapısı

```
youtube-post-scheduler/
├── manifest.json
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── sidepanel/
│   ├── sidepanel.html
│   ├── sidepanel.css
│   └── sidepanel.js
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## Lisans

MIT License - Kişisel ve ticari kullanım için ücretsizdir.
