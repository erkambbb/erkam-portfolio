# Erkam Bilal Bal

Türkçe ve İngilizce kişisel portfolyo. Node.js 22 ile çalışır, paket kurulumu gerektirmez.

## Önizleme

```sh
npm run start
```

Yerel adres [127.0.0.1 bağlantı noktası 4183](http://127.0.0.1:4183/). Önizlemeyi belirli bir ülkeden denemek için `PREVIEW_COUNTRY=TR npm run start` veya `PREVIEW_COUNTRY=DE npm run start` kullanılabilir. Tarayıcıda daha önce dil seçildiyse bu tercih önceliklidir. Yeni ziyaretçi davranışını ayrı bir tarayıcı profilinde görebilirsiniz.

## Etkileşimler

Portreye dokunduğunuzda fotoğraf renklenir ve kâğıt uçak yeniden havalanır. Projeler arasında kaydırarak veya üstteki küçük görselleri seçerek gezebilirsiniz. Bir projeyi açarken kısa uçuş animasyonu sırasında Esc tuşuyla geçişi iptal edebilirsiniz. ÇiPOS seçildiğinde örnek verilerle hazırlanan masaüstü ve mobil ekranlar açılır.

Ekran yüksekliği projeyi tek seferde göstermeye yetmiyorsa veya cihazda hareket azaltma açıksa projeler alt alta gösterilir.

## İçerik ve yayın

* `public/index.html` içindeki Türkçe metinlerin İngilizce karşılığı aynı öğenin `data-en` veya `data-label` niteliğinde duruyor.
* Görseller ve lisanslarıyla birlikte yazı tipleri `public/assets/` içinde. ÇiPOS görsellerindeki tüm kayıtlar deneme verisi.
* `public/style.css` düzeni, `public/site.js` paralaks hareketlerini, dil seçimini ve proje geçişlerini yönetiyor. Azaltılmış hareket tercihi animasyonları kapatıyor.
* `npm test` projeyi derleyip dil, kaynak dosyaları ve bağlantı hedefleri için testleri çalıştırır. `npm run build` tek başına derleme yapar.
* Derleme `worker/index.js` ile herkese sunulacak dosyaları birleştirir. Sites için çıktı `dist/server/index.js` dosyasıdır. Düzenleme yaparken kaynak dosyaları kullanın.
* Sunucunun verdiği ülke kodu TR ise ilk ziyaret Türkçe, diğer bilinen ülkelerde İngilizce açılır. Ülke bilgisi yoksa cihazın saat diline, gerekirse tarayıcı diline bakılır. Konum izni istenmez.

## Tek dosya

`npm run portable` komutu, görselleri ve yazı tiplerini de içeren `outputs/Erkam-Bilal-Bal.html` dosyasını üretir. Bu dosyayı tarayıcıda açmak için sunucu gerekmez. Çevrim dışı sürümde ülke bilgisi olmadığı için otomatik dil seçimi cihazın saat dilini kullanır. Dış bağlantıları açmak için internet gerekir.
