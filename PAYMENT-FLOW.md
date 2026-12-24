# InfluNex — Sipariş ve Banka Havalesi Akışı (PAYMENT-FLOW.md)

## 1. 6493 Sayılı Kanun Uyumluluğu ve Ticari Model

- İlk sürümde kredi kartı, sanal POS, dijital cüzdan veya kullanıcılar arası bakiye transferi **bulunmaz**.
- Ödemeler yalnızca **Banka Havalesi / EFT / FAST** ile şirket banka hesabına yapılır.
- `BANK_TRANSFER_LIVE_ENABLED=true` ve gerçek şirket IBAN/unvan bilgileri tanımlanmadan ödeme ekranında uydurma IBAN gösterilmez; açıkça konfigürasyon uyarısı sunulur.

## 2. 15 Durumlu Sipariş State Machine

```mermaid
stateDiagram-v2
    [*] --> PAYMENT_PENDING
    PAYMENT_PENDING --> PAYMENT_REVIEW : Reklamveren Banka Referansı ve Dekont Dosyası Bildirir
    PAYMENT_PENDING --> CANCELLED : İptal / Süre Aşımı
    PAYMENT_REVIEW --> PAID : Admin Banka Hareketini Onaylar
    PAYMENT_REVIEW --> PAYMENT_PENDING : Eksik/Hatalı Dekont Reddi
    PAID --> IN_PROGRESS : Influencer İşi Başlatır
    IN_PROGRESS --> CONTENT_SUBMITTED : Influencer İçeriği Teslim Eder
    CONTENT_SUBMITTED --> REVISION_REQUESTED : Reklamveren Revizyon İster
    REVISION_REQUESTED --> CONTENT_SUBMITTED : Influencer Yeni Revizyon Gönderir
    CONTENT_SUBMITTED --> CONTENT_APPROVED : Reklamveren İçeriği Onaylar
    CONTENT_APPROVED --> PUBLISHED : Sponsorlu Yayın Bağlantısı (#reklam) Doğrulanır
    PUBLISHED --> COMPLETED : Sipariş Tamamlanır
    COMPLETED --> PAYOUT_PENDING : %85 Hakediş Kaydı Oluşur
    PAYOUT_PENDING --> PAYOUT_COMPLETED : Admin Banka Transferini Yapar
    PAID --> DISPUTED : Uyuşmazlık Açılır
    IN_PROGRESS --> DISPUTED : Uyuşmazlık Açılır
    CONTENT_SUBMITTED --> DISPUTED : Uyuşmazlık Açılır
    DISPUTED --> REFUND_PENDING : İade Kararı
    REFUND_PENDING --> REFUNDED : Banka İadesi Tamamlanır
```

## 3. Dekont ve Mükerrer Transfer Kontrolleri

- Marka ödemeyi bildirmek için **hem** banka işlem referansını **hem** dekont dosyasını (PDF/JPG/PNG, en fazla 5 MB) gönderir. Yalnızca biri yeterli değildir.
- Dekont yüklemek ödemenin onaylandığı anlamına gelmez (`PAYMENT_REVIEW`).
- Yönetici banka ekstresinden gerçek tutarı, tarihi, dekont dosyasını ve **Banka İşlem Referans Numarasını (`bankTransactionRef`)** kontrol ederek onaylar.
- Aynı `bankTransactionRef` numarasının birden fazla siparişte kullanılması backend tarafından kesin olarak engellenir.
- Yönetici, markanın bildirdiği referansı onaylar; referans veya dekont dosyası yoksa ödeme onaylanamaz. Sistem referans üretmez.
- Dekont dosyası `influnex/private/receipts/{advertiserId}/{siparisVeyaKampanyaId}/` altında özel kalır; yalnızca marka sahibi ve yönetici açabilir.

## 4. Kayıt Bütünlüğü

- **Tek doğruluk kaynağı Firestore'dur.** Her geçiş `src/lib/orders/repository.ts` içindeki `applyOrderTransition` ile yapılır: sipariş, olay kaydı (`influnex_orderEvents`) ve defter kayıtları (`influnex_financialLedger`) tek işlemde yazılır.
- **Koşullu yazma:** Geçiş, siparişin okunduğu andaki durumda kalmış olması şartıyla kaydedilir. İki istek aynı siparişi aynı anda ilerletemez; ikincisi `409` alır.
- **Defter kaydı bir kez yazılır:** Aynı `idempotencyKey` ile ikinci kayıt reddedilir.
- **Yazılamayan işlem başarılı sayılmaz:** Firestore hatasında API `503` döner ve bellekte sipariş kalmaz.
- **Sipariş kodu** `influnex_counters/orders_<yıl>` sayacından verilir; elle girilen yönetici kayıtları da aynı sayacı kullanır.
- **Yayıncı siparişi kendi tamamlayamaz.** Canlı bağlantı bildirimi siparişi `PUBLISHED` yapar; `COMPLETED` adımını marka veya yönetici atar ve %85 hakediş o anda tahakkuk eder.
- **Hakediş ödemesi** (`PAYOUT_COMPLETED`) bankadaki ödeme işlem referansı girilmeden ve yayıncının gizli IBAN kaydı olmadan kaydedilemez.
- **Sipariş silinmez.** Ödenmemiş sipariş iptal edilir (`CANCELLED`); ödemesi onaylanmış sipariş yalnızca uyuşmazlık / iade adımlarıyla kapanır.
- **Elle girilen yönetici kayıtları** (`sourceType: "ADMIN_MANUAL"`) yalnızca sırayla ilerler: `PAYMENT_REVIEW → PAID → COMPLETED → PAYOUT_COMPLETED`. Bu işlem iş akışındaki bir siparişin üzerine yazamaz.

## 5. Ön Ödemeli Kampanya Bütçesi ve Çoklu Dağıtım (`PREPAID`)

- Nakit kampanyalarda marka iki modelden birini seçebilir: **Ön Ödemeli Garantili Bütçe (`PREPAID`)** veya **Önce Ücretsiz İlan Aç (`POSTPAID_PER_ORDER`)**. Ürün/deneyim takası (`PRODUCT`, `EXPERIENCE`) nakit havale gerektirmez (`NON_CASH_BARTER`).
- Çoklu yayıncı paketleri aynı tek kanaldan yürür. Örnek: 10 kişilik reklam paketi, kişi başı 3.000 TL ise marka 30.000 TL’yi bir kez şirket hesabına yatırır; onaylanan her yayıncı kendi payını alır, kullanılmayan tutar iade edilir. 3.000 TL yayıncıya dayatılan fiyat değildir; kampanya bütçesinin örnek bölüşümüdür. Hazır paketlerin tamamı `src/lib/campaigns/campaignPacks.ts` içindedir; toplam bütçe kişi sayısı × kişi başı tutardan hesaplanır, ana sayfa kartı ve panel ön doldurması aynı listeyi okur.
- `PREPAID` kampanyalar `influnex_counters/campaigns_<yıl>` sayacından `CMP-YYYY-XXXXXX` kodu alır ve `PAYMENT_PENDING` / `IN_REVIEW` olarak açılır; ödeme onayı gelene kadar vitrinde listelenmez (marka dilerse beklemeden `SWITCH_TO_POSTPAID` ile ücretsiz ilana çevirebilir).
- Reklamveren havale yapıp `bankTransactionRef` + dekont dosyası + iade için `senderIban` + `senderName` bildirdiğinde kampanya `PAYMENT_REVIEW` olur. Mükerrer banka referansı hem `influnex_orders` hem `influnex_campaigns` genelinde reddedilir.
- Yönetici banka hareketini onayladığında (`APPROVE_FUNDING`) kampanya `FUNDED` + `OPEN` durumuna geçer, `influnex_financialLedger` içine `CAMPAIGN_BUDGET_COLLECTED` yazılır ve vitrinde **"✓ Bütçesi Garantili"** rozetiyle görünür.
- Onaylanan her teklif atomik Firestore transaction içinde kampanyanın `remainingAmountMinorUnits` tutarından düşülür ve doğrudan `PAID` alt sipariş (`INF-YYYY-XXXXXX`, `fundingSource: "CAMPAIGN_PREPAID_BUDGET"`) oluşturur. Alt sipariş tamamlandığında %85/%15 tahakkuku oluşur; çift `PAYMENT_COLLECTED` yazılmaz.
- **Takipçi Ağırlıklı Otomatik Havuz Dağıtımı (`FOLLOWER_POOL`):** `PREPAID` ve `FUNDED` kampanyalarda marka `POST /api/v1/campaigns/[id]/distribute` ucuyla seçtiği onaylı üreticilere (veya bekleyen başvurulara) bütçeyi tek seferde dağıtabilir. Her UGC katılımcısına önce sabit `poolUgcAddonMinorUnits` eklenir, kalan erişim havuzu sunucudaki onaylı `totalFollowers` değerlerinin karekökü ($\sqrt{F}$) ve tek yayıncı tavan sınırı (`poolMaxCreatorSharePercent`, varsayılan `%25`) gözetilerek bölünür; her alt sipariş brüt tutarından `%85` yayıncı / `%15` platform komisyonu ayrılır ve tamamı tek Firestore transaction içinde `PAID` alt sipariş olarak oluşur.
- Kampanya açıkken bir `PREPAID` alt sipariş iade (`REFUNDED`) edilirse tutar otomatik olarak `remainingAmountMinorUnits` havuzuna geri döner (`CAMPAIGN_ALLOCATION_RELEASED`).
- Kampanya kapatıldığında (`CLOSE_AND_REQUEST_REFUND`) harcanmayan bakiye site içi cüzdanda tutulmaz; `CLOSED_REFUND_PENDING` olur ve yönetici markanın geldiği IBAN'a iade referansıyla `CLOSED_SETTLED` kapatır (`CAMPAIGN_BUDGET_REFUNDED`).
