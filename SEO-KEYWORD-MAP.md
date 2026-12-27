# InfluNex — Anahtar Kelime ve Sayfa Eşleme Haritası (`SEO-KEYWORD-MAP.md`)

> **Veri Doğruluğu Notu:** Dış anahtar kelime aracı / GSC arama hacmi API erişimi bulunmadığı için **hiçbir arama hacmi, sıralama veya rekabet skoru uydurulmamıştır**. Aşağıdaki eşleştirme gerçek ürün sayfaları, arama niyetleri ve yamyamlaşma (cannibalization) önleme kurallarına göre hazırlanmıştır.

| URL (Kanoniği) | Arama Niyeti | Birincil Odak Konu | İkincil / Long-Tail Kavramlar | Cannibalization Notu |
| --- | --- | --- | --- | --- |
| `/tr` | Marka & Ticari | Influencer ve UGC içerik üretici pazaryeri | türkiye influencer platformu, %85 üretici payı, markalar için influencer | Genel kategori terimleri alt dizine bırakılır |
| `/tr/influencer` | Ticari / Keşif | Influencer keşfet ve filtrele | şehir bazlı influencer, instagram tiktok youtube üretici bul | Filtreli URL'ler (`?city=`, `?sort=`) `noindex, follow` |
| `/tr/ugc` | Ticari | UGC içerik üreticileri | ugc reklam videosu, meta ads ugc, tiktok ads içerik üreticisi | `/tr/influencer` ile çakışmaz; marka reklam videosuna odaklı |
| `/tr/model-cast` | Ticari | Model, marka yüzü ve cast havuzu | katalog modeli, fotomodel, reklam filmi cast, lookbook model | `/tr/reklam-yuzu` marka elçiliğine odaklanırken burası genel cast/model havuzudur |
| `/tr/reklam-yuzu` | Ticari | Reklam yüzü & marka yüzü | sezonluk marka yüzü, lansman yüzü, kurumsal reklam yüzü | `marka-yuzu` kategorisine özel; `/tr/model-cast`'tan net ayrıştırılmış |
| `/tr/kampanyalar` | Ticari / Üretici | Açık marka kampanyaları | influencer kampanya başvurusu, ücretli iş birliği ilanları | Üretici talep niyeti |
| `/tr/influencer-reklam-fiyatlari` | Bilgilendirici / Karşılaştırma | Influencer reklam fiyatları (canlı paket verisi) | reels reklam ücreti, tiktok tanıtım fiyatı, ugc video fiyatı | Gerçek aktif paketlerden min/medyan/maks |
| `/tr/karsilastirma` | Karşılaştırma | InfluNex vs ajanslar ve DM | influencer ajans komisyonu, komisyonsuz marka üyeliği | Rakip kıyas ve farklılaşma |
| `/tr/marka-tarama` | Araç / Lead | Ücretsiz marka tarama & brief aracı | web sitesinden kampanya brief oluşturma | Ücretsiz araç niyeti |
| `/tr/nasil-calisir` | Bilgilendirici | Marka ve influencer çalışma süreci | ödeme güvencesi, revizyon ve teslim adımları | Dönüşüm öncesi güven |
| `/tr/sozluk` | Bilgilendirici / GEO | Influencer & UGC sözlüğü | ugc nedir, #reklam mevzuatı, etkileşim oranı (ER) | Tanım/featured snippet odaklı |
| `/tr/hakkimizda` | Kurumsal / E-E-A-T | InfluNex kurumsal ve şirket bilgileri | Peteks Moda Tasarım Tekstil, iletişim ve doğrulama | E-E-A-T güven merkezi |
| `/tr/blog` & `/tr/blog/[slug]` | Bilgilendirici | Rehber makaleler | influencer seçimi, #reklam kuralları, kampanya ölçümü | Bilgilendirici long-tail |
| `/tr/influencer/[sehir]` | Yerel Ticari | `<İl>` influencer ve içerik üreticileri | adana influencer, istanbul influencer, izmir ugc | Sadece kalite kapısını (`>= 3` gerçek profil) geçen iller indekslenir |
| `/tr/influencer/[sehir]/[kategori]` | Yerel + Sektör | `<İl>` `<Kategori>` influencer | adana otomotiv influencer, istanbul moda içerik üreticisi | Sadece `>= 3` onaylı profil varsa `index, follow` |
| `/tr/influencer/[kullanici]` | Navigasyonel | `<Ad Soyad>` (`@kullanici`) profil ve medya kiti | `<Ad Soyad>` iş birliği, `<Ad Soyad>` reels fiyatı | Kullanıcı adı değişiminde `301` |
| `/en/*` | Uluslararası Ticari | İngilizce karşılıklar | hire turkish creators, ugc turkey, models cast turkey | `tr-TR` / `en` / `x-default` karşılıklı hreflang |
