# InfluNex — Sipariş ve Banka Havalesi Akışı (PAYMENT-FLOW.md)

## 1. 6493 Sayılı Kanun Uyumluluğu ve Ticari Model

- İlk sürümde kredi kartı, sanal POS, dijital cüzdan veya kullanıcılar arası bakiye transferi **bulunmaz**.
- Ödemeler yalnızca **Banka Havalesi / EFT / FAST** ile şirket banka hesabına yapılır.
- `BANK_TRANSFER_LIVE_ENABLED=true` ve gerçek şirket IBAN/unvan bilgileri tanımlanmadan ödeme ekranında uydurma IBAN gösterilmez; açıkça konfigürasyon uyarısı sunulur.

## 2. 15 Durumlu Sipariş State Machine

```mermaid
stateDiagram-v2
    [*] --> PAYMENT_PENDING
    PAYMENT_PENDING --> PAYMENT_REVIEW : Reklamveren Banka Referansı Bildirir veya Dekont Yükler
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

- Dekont yüklemek ödemenin onaylandığı anlamına gelmez (`PAYMENT_REVIEW`).
- Yönetici banka ekstresinden gerçek tutarı, tarihi ve **Banka İşlem Referans Numarasını (`bankTransactionRef`)** kontrol ederek onaylar.
- Aynı `bankTransactionRef` numarasının birden fazla siparişte kullanılması backend tarafından kesin olarak engellenir.
- Yönetici, markanın bildirdiği referansı onaylar; referans yoksa ödeme onaylanamaz. Sistem referans üretmez.

## 4. Kayıt Bütünlüğü

- **Tek doğruluk kaynağı Firestore'dur.** Her geçiş `src/lib/orders/repository.ts` içindeki `applyOrderTransition` ile yapılır: sipariş, olay kaydı (`influnex_orderEvents`) ve defter kayıtları (`influnex_financialLedger`) tek işlemde yazılır.
- **Koşullu yazma:** Geçiş, siparişin okunduğu andaki durumda kalmış olması şartıyla kaydedilir. İki istek aynı siparişi aynı anda ilerletemez; ikincisi `409` alır.
- **Defter kaydı bir kez yazılır:** Aynı `idempotencyKey` ile ikinci kayıt reddedilir.
- **Yazılamayan işlem başarılı sayılmaz:** Firestore hatasında API `503` döner ve bellekte sipariş kalmaz.
- **Sipariş kodu** `influnex_counters/orders_<yıl>` sayacından verilir; elle girilen yönetici kayıtları da aynı sayacı kullanır.
- **Yayıncı siparişi kendi tamamlayamaz.** Canlı bağlantı bildirimi siparişi `PUBLISHED` yapar; `COMPLETED` adımını marka veya yönetici atar ve %85 hakediş o anda tahakkuk eder.
- **Hakediş ödemesi** (`PAYOUT_COMPLETED`) bankadaki ödeme işlem referansı girilmeden kaydedilemez.
- **Sipariş silinmez.** Ödenmemiş sipariş iptal edilir (`CANCELLED`); ödemesi onaylanmış sipariş yalnızca uyuşmazlık / iade adımlarıyla kapanır.
- **Elle girilen yönetici kayıtları** (`sourceType: "ADMIN_MANUAL"`) yalnızca sırayla ilerler: `PAYMENT_REVIEW → PAID → COMPLETED → PAYOUT_COMPLETED`. Bu işlem iş akışındaki bir siparişin üzerine yazamaz.
