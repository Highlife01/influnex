# Spec: Ön Ödemeli Kampanya Bütçesi & Banka Havalesi Dağıtım Sistemi — V1

Status: implemented

## Objective

Markaların (reklamverenlerin) müşteri kaybı yaşamadan hem tek bir peşin banka havalesi / EFT / FAST ile kampanya bütçesini güvence altına alıp birden fazla influencer / UGC üreticisine alt siparişler hâlinde paylaştırabilmesini, hem de dileyen markaların önce ücretsiz ilan açıp sonradan fonlamaya geçebilmesini sağlamak; kullanılmayan bütçenin site içi cüzdana dönüşmeden markanın geldiği IBAN'a iade edilmesini ve yayıncı IBAN/vergi statüsüyle ödeme dağıtım döngüsünün uçtan uca tamamlanmasını sağlamak.

### Kullanıcı Hikâyesi (Örnek: 10.000 TL Kampanya)
1. Reklamveren 10.000 TL bütçeli bir nakit kampanya oluşturur. Kampanya hemen yayına çıkmaz; `PAYMENT_PENDING` (`Bütçe Ödemesi Bekleniyor`) ve `status: "IN_REVIEW"` durumunda kalır.
2. Ekranda şirket banka bilgileri (`COMPANY_LEGAL_TITLE`, `COMPANY_BANK_NAME`, `COMPANY_BANK_IBAN` — yalnızca `BANK_TRANSFER_LIVE_ENABLED=true` ise) ve benzersiz kampanya kodu (`CMP-2026-xxxxxx`) gösterilir.
3. Reklamveren açıklamaya `CMP-2026-xxxxxx` yazarak 10.000 TL'yi gönderir; panelden **Banka İşlem Referans Numarasını** ve iade durumunda kullanılacak **Gönderici IBAN** bilgisini bildirir (`PAYMENT_REVIEW`).
4. Süperadmin banka ekstresinden 10.000 TL'nin geldiğini doğrular ve kampanyayı onaylar (`FUNDED`). Kampanya `OPEN` olur ve `/tr/kampanyalar` ile yayıncı panelinde **"Bütçesi Onaylı / Garantili"** rozetiyle yayına açılır.
5. Yayıncılar kampanyaya teklif verir; reklamveren teklifleri onayladıkça (ör. A: 4.000 TL, B: 3.500 TL, C: 2.500 TL) ana bütçeden düşülür (`remainingAmountMinorUnits` azalır) ve her biri için otomatik olarak **`PAID`** (ödemesi hazır) durumunda ayrı bir alt sipariş (`INF-2026-xxxxxx`) oluşur.
6. Her alt siparişin içeriği onaylanıp yayınlandığında (`COMPLETED`), kendi bedeli üzerinden **%85 net hakediş / %15 platform komisyonu** tahakkuk eder (ör. 3.400 TL, 2.975 TL, 2.125 TL) ve Süperadmin bu hakedişleri yayıncıların kayıtlı IBAN'larına gönderir (`PAYOUT_COMPLETED`).
7. Kampanya kapatıldığında veya süresi dolduğunda harcanmayan kalan bakiye varsa (ör. 1.500 TL), tutar **site içi cüzdan bakiyesi olarak tutulmaz**; `CLOSED_REFUND_PENDING` durumuna alınır ve Süperadmin tarafından reklamverenin geldiği IBAN'a iade edilip iade referansıyla `CLOSED_SETTLED` kapatılır.

## Assumptions (Varsayımlar)
1. **Doğrudan Paket Siparişleri (`DIRECT_SERVICE`)** mevcut tekil ödeme akışıyla (`PAYMENT_PENDING -> PAYMENT_REVIEW -> PAID -> ...`) çalışmaya devam eder.
2. **Nakit dışı kampanyalar (`PRODUCT`, `EXPERIENCE`)** banka havalesi içermediğinden ön ödeme zorunluluğu olmadan `OPEN` olarak yayınlanır (`fundingModel: "NON_CASH_BARTER"`).
3. **Mevcut eski `OPEN` kampanyalar** (`fundingModel` alanı olmayan kayıtlar) geriye dönük uyumluluk için `POSTPAID_PER_ORDER` olarak işlem görmeye devam eder.
4. **6493 Sayılı Kanun uyumu:** Platformda kullanıcılar arası transfer edilebilen serbest "cüzdan bakiyesi" tutulmaz; yatırılan para yalnızca ilgili `CMP-...` kampanyasının alt siparişlerine bağlanır, kalan kısım başka kampanyaya aktarılmaz ve yalnızca markanın geldiği IBAN'a iade edilir.
5. **Tüm para alanları tam sayı kuruş (`minorUnits`)** olarak saklanır; platform komisyonu her alt siparişte `1500 BPS` (%15) ve üretici hakedişi `8500 BPS` (%85) olarak hesaplanır.

## Tech Stack
- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 4
- **Backend & DB:** Firebase Auth + Firestore (`influnex-db`, Firebase Admin SDK)
- **Validation & Accounting:** Zod (`zod ^4.6.7`) + `src/lib/finance/commission.ts`
- **Testing:** Vitest (`node` environment, `tests/helpers/fakeAdmin.ts`) + Playwright (`e2e/`)

## Commands
- Tip kontrolü / lint: `npm.cmd run typecheck`
- Tüm birim & entegrasyon testleri: `npm.cmd test`
- Tek test dosyası: `npx.cmd vitest run tests/prepaidCampaignBudget.test.ts`
- Üretim derlemesi: `npm.cmd run build`
- Uçtan uca testler: `npm.cmd run test:e2e`

## Project Structure
```text
src/lib/types/domain.ts                  → Campaign, Order, PrivateCreatorProfile, Ledger tipleri
src/lib/validators/schemas.ts            → Kampanya ödeme bildirimi, iade ve yayıncı IBAN Zod şemaları
src/lib/finance/commission.ts            → 1500/8500 BPS komisyon ve fark kontrolleri
src/lib/finance/bankTransferConfig.ts    → Şirket IBAN / unvan okuma (BANK_TRANSFER_LIVE_ENABLED kontrollü)
src/lib/orders/repository.ts             → Atomik Firestore işlemleri, sayaçlar (CMP-YYYY-XXXXXX), mükerrer bank ref
src/lib/campaigns/prepaidBudget.ts       → Ön ödemeli kampanya bütçe durum makinesi & muhasebe kuralları
src/app/api/v1/campaigns/route.ts        → Yeni nakit kampanyalarda PREPAID başlatma ve CMP kodu üretimi
src/app/api/v1/campaigns/[id]/funding/route.ts → Marka dekont/IBAN bildirimi, kalan bütçe iade talebi, Admin onay/iade
src/app/api/v1/proposals/route.ts        → Kalan bütçe denetimi (teklif tutarı <= remainingAmountMinorUnits)
src/app/api/v1/orders/route.ts           → PREPAID kampanyadan teklif kabulünde atomik bütçe düşümü + PAID alt sipariş
src/app/api/v1/creators/payout-info/route.ts → Yayıncı gizli IBAN ve vergi durumu kaydı (TR IBAN mod-97 doğrulamalı)
src/app/api/v1/admin/workspace/route.ts  → Admin kampanya bütçe onayı, iade ve yayıncı IBAN görünürlüğü
src/components/dashboard/                → Reklamveren IBAN/bütçe takip, Yayıncı IBAN, Admin onay/iade arayüzleri
src/app/[locale]/kampanyalar/page.tsx    → "Bütçesi Onaylı / Garantili" rozeti ve kalan bütçe gösterimi
tests/                                   → Vitest entegrasyon ve atomik transaction testleri
```

## Code Style
Tüm sunucu yazmaları atomik Firestore transaction içinde önkoşullu yapılmalı, tüm tutarlar kuruş (`minorUnits`) tam sayısı olmalı ve hata durumunda `503`/`409` dönülmelidir:

```typescript
// Deducts an accepted proposal from a funded campaign and creates a PAID sub-order atomically.
if (campaign.fundingModel === "PREPAID") {
  if (campaign.fundingStatus !== "FUNDED" || campaign.status !== "OPEN") {
    throw new OrderConflictError("CAMPAIGN_NOT_FUNDED");
  }
  if (campaign.remainingAmountMinorUnits < proposal.priceMinorUnits) {
    throw new OrderConflictError("INSUFFICIENT_CAMPAIGN_BUDGET");
  }
}
```

## Testing Strategy
- **Birim ve API Entegrasyon Testleri (`tests/`):** `tests/helpers/fakeAdmin.ts` bellek içi Firestore transaction simülasyonuyla:
  - Ön ödemeli kampanya açılışı (`IN_REVIEW` + `PAYMENT_PENDING`, `CMP-YYYY-XXXXXX` kodu)
  - Marka referans + gönderici IBAN bildirimi ve mükerrer `bankTransactionRef` reddi (hem `influnex_orders` hem `influnex_campaigns` genelinde)
  - Eksik/fazla tutar reddi (`evaluateBankTransferAmount`) ve tam tutar admin onayında `FUNDED` + `OPEN` + `CAMPAIGN_BUDGET_COLLECTED` defter kaydı
  - Çoklu yayıncı teklif onayında (4.000 + 3.500 + 2.500 = 10.000 TL) atomik `remainingAmountMinorUnits` düşümü ve eşzamanlı bütçe aşımı çakışmasında (`409`) ikinci isteğin reddi
  - Alt siparişin doğrudan `PAID` açılması, tamamlanınca %85/%15 tahakkuku ve `PAYMENT_COLLECTED` çift sayımının engellenmesi
  - Kampanya kapatma → harcanmayan kalan tutar için `CLOSED_REFUND_PENDING` → admin iade referansıyla `CLOSED_SETTLED` + `CAMPAIGN_BUDGET_REFUNDED` defter kaydı
  - Yayıncı TR IBAN doğrulama ve gizli veri izolasyonu (`enforcePublicProfileDataIsolation`)
- **Doğrulama:** Her faz sonunda `npm.cmd run typecheck`, `npm.cmd test` ve son adımda `npm.cmd run build` çalıştırılır.

## Boundaries
- **Always:**
  - Tüm yeni koleksiyon/belgelerde `tenantId: "influnex"` ve `influnex_` ön eki koru.
  - Tüm para hesaplarını `minorUnits` (kuruş) cinsinden yap ve `invalidateLiveStoreCache()` çağır.
  - `BANK_TRANSFER_LIVE_ENABLED=true` ve gerçek şirket IBAN/unvanı yoksa uydurma IBAN gösterme.
  - Her başarılı mutasyonu `recordApiMutationAudit` ile `influnex_adminAuditLogs`'a yaz.
  - Kişisel IBAN bilgilerini asla `influnex_publicCreatorProfiles` içine veya loglara yazma (`maskIban`).
- **Ask First:**
  - `firestore.rules`, `cloudbuild.yaml`, `.env.example` veya üretim Secret Manager değerlerinin değiştirilmesi.
  - Üretimdeki mevcut canlı kampanyaların toplu veri göçü (migration).
- **Never:**
  - İstemciden gelen komisyon, hakediş veya onaylanmış bakiye tutarına güvenme.
  - Harcanmayan bütçeyi başka kampanyada harcanabilir "site içi cüzdan bakiyesi"ne dönüştürme.
  - Finansal defter kayıtlarını (`influnex_financialLedger`) veya siparişleri silme.

## Success Criteria
1. Reklamveren nakit kampanya oluşturduğunda kampanya `CMP-YYYY-XXXXXX` koduyla `PAYMENT_PENDING` / `IN_REVIEW` olarak oluşur; ödeme onaylanmadan `/tr/kampanyalar` ve yayıncı listesinde görünmez.
2. Reklamveren panelinde yalnızca `BANK_TRANSFER_LIVE_ENABLED=true` iken gerçek şirket IBAN/unvanı ve `CMP-...` açıklama kodu gösterilir; dekont referansı ve iade IBAN'ı gönderildiğinde kampanya `PAYMENT_REVIEW` olur ve aynı referans başka sipariş/kampanyada kullanılamaz.
3. Süperadmin gelen tutarı onayladığında kampanya `FUNDED` + `OPEN` durumuna geçer, `fundedAmountMinorUnits === remainingAmountMinorUnits === budgetMinorUnits` olur, `influnex_financialLedger` içine `CAMPAIGN_BUDGET_COLLECTED` yazılır ve vitrinde **"Bütçesi Onaylı / Garantili"** rozeti görünür.
4. Onaylanan her teklif için kampanyanın `remainingAmountMinorUnits` değerinden teklif tutarı atomik düşülür ve alt sipariş doğrudan `PAID` açılır; kalan bütçeyi aşan onay/teklif `409` döner.
5. Her alt sipariş tamamlandığında kendi bedelinin %85'i yayıncı hakedişi / %15'i platform komisyonu olarak muhasebeleşir ve Süperadmin yayıncının kayıtlı IBAN'ına ödeme yapıp referans girebilir.
6. Kampanya kapatıldığında `remainingAmountMinorUnits > 0` ise bütçe `CLOSED_REFUND_PENDING` olur; Süperadmin iade banka referansı girdiğinde `CLOSED_SETTLED` olarak kapanır ve `CAMPAIGN_BUDGET_REFUNDED` defter kaydı oluşur.
7. `npm.cmd run typecheck`, `npm.cmd test` ve `npm.cmd run build` hatasız geçer.

## Out of Scope (Deferred — V2)
- Banka Açık Bankacılık / sanal hesap API'si ile otomatik dekontsuz havale eşleştirme (V2)
- Kredi kartı / iyzico / PayTR Pazaryeri otomatik split-payment entegrasyonu (V2)
- GİB e-Arşiv / e-Fatura otomatik kesim entegrasyonu (V2)

## Resolved Product Decisions ("Müşteri Kaçmasın, Para Kazanılsın")
1. **Çift Modlu / Sıfır Sürtünmeli Kampanya Açılışı:** Nakit kampanya (`PAID`, `UGC`, `HYBRID`, `AFFILIATE`) oluştururken marka ister **"Ön Ödemeli Garantili (`PREPAID`)"** (önerilen, vitrinde "Bütçesi Garantili" rozetli), ister **"Önce Ücretsiz Yayınla (`POSTPAID_PER_ORDER`)"** seçer. Ödeme bekleyen bir `PREPAID` kampanyası tek tıkla ücretsiz ilana çevrilebilir; açık bir `POSTPAID_PER_ORDER` kampanyası da sonradan ön ödemeliye yükseltilebilir.
2. **Teklif Bütçe Denetimi:** `FUNDED` `PREPAID` kampanyalarda kalan bütçeden yüksek teklif başvuru anında ve onay anında engellenir; yayıncılara `Kalan Garantili Bütçe` açıkça gösterilir.
3. **Alt Sipariş İptali:** `PREPAID` kampanyadan ayrılmış bir alt sipariş henüz ödeme dağıtılmadan iptal/iade (`REFUNDED`) edilirse ve kampanya hâlâ `OPEN` durumundaysa tutar otomatik olarak `remainingAmountMinorUnits` havuzuna geri döner (`CAMPAIGN_ALLOCATION_RELEASED`); böylece marka beklemeden başka bir yayıncıyla iş birliği yapabilir.
4. **Yayıncı IBAN & Vergi Statüsü:** Yayıncılar kendi panellerinden TR IBAN (mod-97 doğrulamalı), banka hesap sahibi adı ve vergi durumunu (`193 GVK Mükerrer 20/B İstisna` veya `Şirket / Şahıs Faturası`) kaydeder. Kayıtta zorunlu tutularak üye kaybı yaratılmaz; sipariş geldiğinde hatırlatılır ve yalnızca üretici + Süperadmin görür.
5. **Şirket IBAN Yapılandırması:** `BANK_TRANSFER_LIVE_ENABLED=true` ve şirket bilgileri girilene kadar uydurma IBAN gösterilmez; açık yapılandırma uyarısı + doğrudan destek/WhatsApp (`0551 454 94 32`) kanalı sunulur.
