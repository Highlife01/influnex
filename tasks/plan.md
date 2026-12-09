# Implementation Plan: Ön Ödemeli Kampanya Bütçesi & Banka Havalesi Dağıtım Sistemi

Source spec: [SPEC-prepaid-campaign-budget.md](../spec/SPEC-prepaid-campaign-budget.md)

## Overview
InfluNex'te reklamverenlerin hem ön ödemeli garantili kampanya (`PREPAID` — `CMP-YYYY-XXXXXX`, tek havale ile çoklu yayıncıya bütçe dağıtımı ve kalan tutar iadesi) hem de ücretsiz ilan açıp teklif gelince ödeme (`POSTPAID_PER_ORDER`) modelleri arasında sürtünmesiz geçiş yapabilmesini; ayrıca yayıncı IBAN/vergi statüsü ve şirket havale talimatlarının eksiksiz çalışmasını sağlamak.

## Architecture Decisions
1. **Teklif / Alt Sipariş Atomik Transaction:** `PREPAID` kampanyadan teklif kabulü, kampanya belgesini kilitleyen `OrderWritePrecondition` içinde yürütülür (`remainingAmountMinorUnits >= priceMinorUnits`). Alt sipariş doğrudan `PAID` açılır ve `fundingSource: "CAMPAIGN_PREPAID_BUDGET"` taşır; tamamlandığında `PAYMENT_COLLECTED` ikinci kez yazılmaz.
2. **Kampanya + Sipariş Mükerrer Banka Referansı Koruması:** `checkDuplicateBankRefInFirestore` hem `influnex_orders` hem `influnex_campaigns` (`fundingBankTransactionRef`) üzerinde çalışır.
3. **Alt Sipariş İadesinin Havuza Dönüşü:** `PREPAID` alt siparişin `REFUND_PENDING -> REFUNDED` kapanışında ana kampanya hâlâ `OPEN` & `FUNDED` ise tutar `remainingAmountMinorUnits`'e geri eklenir; aksi halde kampanya iade muhasebesinde kalır.
4. **TR IBAN Mod-97 & Gizlilik:** Yayıncı ve gönderici IBAN'ları `validateTurkishIban` ile doğrulanır, yalnızca gizli koleksiyonlarda (`influnex_privateCreatorProfiles`, `influnex_campaigns` özel alanları / `influnex_advertiserProfiles`) tutulur ve asla `influnex_publicCreatorProfiles` veya loglara yazılmaz.
5. **Şirket Banka Bilgisi Güvenliği:** `GET /api/v1/payments/bank-details` yalnızca `BANK_TRANSFER_LIVE_ENABLED === "true"` ve gerçek `COMPANY_BANK_IBAN` / `COMPANY_LEGAL_TITLE` varsa IBAN döndürür; yoksa `configured: false` uyarısı verir.

## Task List
Detaylı kontrol listesi ve kabul kriterleri [todo.md](./todo.md) içindedir:
1. Alan tipleri, TR IBAN mod-97 doğrulayıcı ve şirket banka talimatı API'si
2. Yayıncı gizli IBAN + vergi statüsü API'si ve panel entegrasyonu
3. Ön ödemeli kampanya (`CMP-YYYY-XXXXXX`), dekont bildirimi, mod değişimi ve admin onayı
4. Bütçe kontrollü teklif verme, atomik alt sipariş dağıtımı (`PAID`) ve iptal iadesi havuza dönüşü
5. Kampanya kapatma ve kullanılmayan kalan tutarın markanın geldiği IBAN'a iadesi
6. Reklamveren, Yayıncı, Admin ve `/kampanyalar` arayüz entegrasyonu
7. Dokümantasyon güncellemesi ve tam doğrulama (`typecheck`, `test`, `build`)
