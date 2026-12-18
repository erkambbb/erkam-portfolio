# Erkam Bilal Bal • Hangar 01

İHA hangarında geçen Türkçe ve İngilizce kişisel portfolyo. Beş proje aynı izometrik sahnede yer alır. Site Node.js 22 ile çalışır ve npm bağımlılığı yoktur.

## Çalıştırma

```sh
npm run start
```

Yerel önizleme [127.0.0.1 bağlantı noktası 4183](http://127.0.0.1:4183/) üzerinden açılır. Dosyaları değiştirdikten sonra sunucuyu yeniden başlatın.

- `npm test` ülke ve dil davranışını, herkese açık dosyaları, proje eşleşmelerini ve geometriyi denetler.
- `npm run portable` tüm görselleri, yazı tiplerini ve 3D modeli içeren `outputs/Erkam-Bilal-Bal.html` dosyasını üretir. Çevrimdışı çalışır. Dış bağlantıları açmak için internet gerekir.
- `npm run build` sunucu için `dist/server/index.js` çıktısını üretir. Worker yalnızca `public/` içeriğini sunar.
- İlk ziyaret için sunucudan gelen ülke kodu TR ise Türkçe, bilinen diğer ülkelerde İngilizce seçilir. Ülke bilgisi yoksa cihazın saat diline ve gerektiğinde tarayıcı diline bakılır. Dil düğmeleriyle seçilen tercih önceliklidir. Sunucuyu denemek için `PREVIEW_COUNTRY=DE npm run start` kullanılabilir.

## Etkileşimler

- Hangarı sürükleyerek döndürün. Alt çubuktaki küp başlangıç açısına geri döner. Klavyede sol ve sağ oklar, +, − ve 0 aynı işlevleri görür.
- Bir projeye gitmek için nesnesini, etiketini veya Projeler listesindeki satırı seçin. Esc ile uçuş sırasında geçişi iptal edebilirsiniz. ÇiPOS masaüstü ve mobil ekranlarında yalnızca örnek veriler bulunur.
- Ses efektleri varsayılan olarak kapalıdır. Cihazdaki hareket azaltma ayarı otomatik hareketleri ve geçişleri kapatır. WebGL 2 veya DecompressionStream desteklenmiyorsa aynı kamera açısından alınan Blender görseliyle proje etiketleri çalışmaya devam eder.

## Model ve kaynaklar

[Hangar-01.blend](model/Hangar-01.blend) düzenlenebilir Blender 5.3 sahnesidir. Monitör görselleri ve [DejaVu Sans Bold](model/DejaVu-License.txt) dosyada paketlidir. Model, Kovan için tasarlanmış temsili bir İHA içerir.

- `model/hangar.py` bağımsız bir Blender işlemi içinde sahneyi programatik olarak kurar. İstasyon ve hareketli parça kimliklerini geometriye ekler.
- `model/light.cpp` ışık ve gölge görünürlüğünü geometriye işler. Web dosyası 18 baytlık köşe kayıtları ve üçgen indeksleri içerir.
- `public/scene.js` WebGL 2 çizimini, ekran dokularını ve seçilen üçgenin tespitini yapar. `public/site.js` kamerayı, etiketleri, geçişleri, dili ve diyalogları yönetir.
- `public/index.html` Türkçe metinlerle İngilizce karşılıklarını ve proje hedeflerini içerir. Monitörlerin proje sırası ZekPen’s, FilmLocate, Çözüm İşitme ve ÇiPOS şeklindedir.

### Modeli yeniden üretme

Linux üzerinde Blender 5.3, DejaVu Sans Bold, OpenMP destekli g++, gzip ve FFmpeg kullanılır. Font farklı konumdaysa `HANGAR_FONT` değişkenine TTF yolunu verin. Komutları depo kökünde çalıştırın.

```sh
blender --background --factory-startup -noaudio --python-exit-code 1 --python model/hangar.py -- --studio
g++ -O3 -std=c++17 -fopenmp model/light.cpp -o outputs/light
outputs/light
gzip -n -9 -c outputs/mesh.bin > public/assets/hangar.bin
ffmpeg -loglevel error -y -i outputs/studio.png -c:v libwebp -quality 92 public/assets/studio.webp
npm test
```

Yeni Blender dosyası `outputs/Hangar-01.blend` konumuna yazılır. Modelde yaptığınız değişiklikleri korumak için üretim betiğini güncelleyin. Betik sahneyi sıfırdan kurar ve `model/Hangar-01.blend` dosyasını değiştirmez.
