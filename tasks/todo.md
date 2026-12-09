# Tasks: Ön Ödemeli Kampanya Bütçesi & IBAN Dağıtım Sistemi

## Task 1: Domain Types, TR IBAN Validator & Bank Details Config
- **Acceptance:**
  - `CampaignRecord`, `ProposalRecord`, `OrderRecord`, `FinancialLedgerEntry` tipleri ön ödemeli kampanya ve bütçe alanlarını destekler.
  - `validateTurkishIban` TR IBAN uzunluk, format ve Mod-97 doğrulamasını yapar; `maskIban` maskeler.
  - `GET /api/v1/payments/bank-details` yalnızca `BANK_TRANSFER_LIVE_ENABLED === "true"` ve geçerli `COMPANY_BANK_IBAN` + `COMPANY_LEGAL_TITLE` tanımlıysa IBAN bilgisi döner.
- **Verify:** `npx.cmd vitest run tests/bankConfigAndIban.test.ts`
- **Files:** `src/lib/types/domain.ts`, `src/lib/finance/iban.ts`, `src/lib/finance/bankTransferConfig.ts`, `src/app/api/v1/payments/bank-details/route.ts`, `tests/bankConfigAndIban.test.ts`
- **Status:** [x]

## Task 2: Creator Private Payout Info (IBAN & Tax Status) API
- **Acceptance:**
  - `GET`/`POST /api/v1/creators/payout-info` yalnızca `CREATOR` / `ADMIN` kimliğiyle çalışır; TR IBAN Mod-97 doğrulaması yapar.
  - Bilgiler yalnızca `influnex_privateCreatorProfiles` içine yazılır; `influnex_publicCreatorProfiles` içine sızmaz.
  - `GET /api/v1/admin/workspace` yayıncı IBAN, banka, hesap sahibi ve vergi statüsü özetini Süperadmin için döner.
- **Verify:** `npx.cmd vitest run tests/creatorPayoutInfoApi.test.ts`
- **Files:** `src/lib/validators/schemas.ts`, `src/app/api/v1/creators/payout-info/route.ts`, `src/app/api/v1/admin/workspace/route.ts`, `tests/creatorPayoutInfoApi.test.ts`
- **Status:** [x]

## Task 3: Prepaid Campaign Creation, Code Counter, Bank Ref & Mode Switch
- **Acceptance:**
  - Nakit kampanyalar `fundingModel: "PREPAID"` ile açıldığında `CMP-YYYY-XXXXXX` kodu alır, `fundingStatus: "PAYMENT_PENDING"` ve `status: "IN_REVIEW"` olarak kaydedilir (vitrinde görünmez).
  - `"POSTPAID_PER_ORDER"` ve nakit dışı (`PRODUCT`/`EXPERIENCE`) kampanyalar doğrudan `OPEN` açılır; ödeme bekleyen `PREPAID` tek tıkla `POSTPAID_PER_ORDER` olabilir veya açık kampanya `PREPAID`'e geçebilir.
  - `POST /api/v1/campaigns/[id]/funding` marka referans + gönderici IBAN bildirimi, admin onay (`FUNDED` + `OPEN` + `CAMPAIGN_BUDGET_COLLECTED` defter kaydı) ve ret işlemlerini yürütür; mükerrer `bankTransactionRef` reddedilir.
- **Verify:** `npx.cmd vitest run tests/prepaidCampaignBudget.test.ts`
- **Files:** `src/lib/campaigns/prepaidBudget.ts`, `src/lib/orders/repository.ts`, `src/app/api/v1/campaigns/route.ts`, `src/app/api/v1/campaigns/[id]/funding/route.ts`, `src/lib/data/liveStore.ts`, `tests/prepaidCampaignBudget.test.ts`
- **Status:** [x]

## Checkpoint: After Tasks 1-3
- [x] `npm.cmd run typecheck` passes
- [x] `npm.cmd test` passes

## Task 4: Proposal Budget Cap, Atomic Sub-Order Allocation (PAID) & Refund Release
- **Acceptance:**
  - `FUNDED` `PREPAID` kampanyalara kalan bütçeden yüksek teklif verilmesi `409` ile engellenir.
  - Teklif kabulünde atomik transaction içinde `remainingAmountMinorUnits` düşülür, alt sipariş doğrudan `PAID` açılır ve `allocatedAmountMinorUnits` güncellenir; eşzamanlı bütçe aşımı `409` döner.
  - `PREPAID` alt sipariş tamamlandığında %85/%15 muhasebeleşir ve çift `PAYMENT_COLLECTED` yazılmaz; alt sipariş iptal/iade (`REFUNDED`) edilirse ve ana kampanya hâlâ `OPEN` ise tutar kalan bütçeye geri eklenir.
- **Verify:** `npx.cmd vitest run tests/prepaidCampaignBudget.test.ts tests/orderIntegrity.test.ts`
- **Files:** `src/app/api/v1/proposals/route.ts`, `src/app/api/v1/orders/route.ts`, `src/lib/orders/stateMachine.ts`, `src/lib/orders/repository.ts`, `src/app/api/v1/orders/[id]/route.ts`, `tests/prepaidCampaignBudget.test.ts`
- **Status:** [x]

## Task 5: Campaign Closing & Leftover Budget Refund to Sender IBAN
- **Acceptance:**
  - Marka veya admin kampanyayı kapatıp kalan tutarın iadesini isteyebilir (`CLOSED_REFUND_PENDING`); aktif iş bekleyen alt sipariş varsa kalan bütçe kilitlenir ve yeni teklif kapanır.
  - Admin iade banka referansı girdiğinde `CLOSED_SETTLED` olur ve `CAMPAIGN_BUDGET_REFUNDED` (`DEBIT`) defter kaydı yazılır; kalan tutar `0` ise doğrudan `CLOSED_SETTLED` kapanır.
  - Kampanya kapatma sonrası muhasebe denkliği (`Collected === Completed + Held + Refunded`) testle kanıtlanır.
- **Verify:** `npx.cmd vitest run tests/prepaidCampaignBudget.test.ts`
- **Files:** `src/lib/campaigns/prepaidBudget.ts`, `src/app/api/v1/campaigns/[id]/funding/route.ts`, `tests/prepaidCampaignBudget.test.ts`
- **Status:** [x]

## Task 6: Dashboard & Public Showcase UI Integration
- **Acceptance:**
  - Reklamveren paneli: Ön ödemeli / ücretsiz açılış seçimi, şirket IBAN & `CMP-` talimat kartı, dekont + gönderici IBAN formu, kalan bütçe ilerleme çubuğu, mod değiştirme ve kalan bütçe iade talebi.
  - Yayıncı paneli: TR IBAN + hesap sahibi + vergi statüsü (`20/B İstisna` / `Şirket`) kayıt formu, açık kampanyalarda **"Bütçesi Garantili"** rozeti ve kalan bütçe bilgisi.
  - Admin paneli & `/kampanyalar`: Kampanya ödeme onay/ret, kalan bütçe iade tamamlama butonları, yayıncı IBAN/vergi bilgisi görünümü ve kamuya açık sayfada rozet.
- **Verify:** `npm.cmd run typecheck` & `npm.cmd run build`
- **Files:** `src/components/dashboard/dashboardTypes.ts`, `src/components/dashboard/RoleDashboard.tsx`, `src/components/dashboard/AdvertiserCockpitView.tsx`, `src/components/dashboard/CreatorStudioView.tsx`, `src/components/dashboard/AdminCampaignsSection.tsx`, `src/components/dashboard/AdminLedgerSection.tsx`, `src/app/[locale]/kampanyalar/page.tsx`
- **Status:** [x]

## Task 7: Docs & Full Verification Checkpoint
- **Acceptance:**
  - `PAYMENT-FLOW.md`, `API.md`, `DATABASE.md` ve `CHANGELOG.md` güncel akışı yansıtır.
  - `npm.cmd run typecheck`, `npm.cmd test` ve `npm.cmd run build` eksiksiz geçer.
- **Verify:** `npm.cmd run typecheck; npm.cmd test; npm.cmd run build`
- **Files:** `PAYMENT-FLOW.md`, `API.md`, `DATABASE.md`, `CHANGELOG.md`
- **Status:** [x]
