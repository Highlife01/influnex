# AGENTS.md — InfluNex

Bu dosya, depoda çalışan yapay zekâ ajanları (Copilot, Cursor vb.) içindir. Ayrıntı için ilgili belgeye gidin: [ARCHITECTURE.md](./ARCHITECTURE.md), [DATABASE.md](./DATABASE.md), [API.md](./API.md), [PAYMENT-FLOW.md](./PAYMENT-FLOW.md), [COMMISSION-POLICY.md](./COMMISSION-POLICY.md), [SECURITY.md](./SECURITY.md), [TESTING.md](./TESTING.md), [DEPLOYMENT.md](./DEPLOYMENT.md).

## Proje

InfluNex, markaları influencer ve UGC içerik üreticileriyle buluşturan bir pazaryeridir (`https://www.influnex.com.tr`). Yayıncı paket fiyatını kendisi belirler, marka o fiyatı öder, iş tamamlanınca yayıncı bedelin %85'ini alır.

- Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 4
- Firebase Auth, Firestore (adlandırılmış veritabanı `influnex-db`), Firebase Admin SDK
- Doğrulama: zod. Test: Vitest ve Playwright.
- Üretim: Cloud Run servisi `influnex-web` (`us-central1`), önünde Firebase Hosting sitesi `influnex`. Firebase projesi: `karacateknik-b202f`.

## Komutlar

| Amaç | Komut |
| --- | --- |
| Tip kontrolü (`lint` de aynı komuttur) | `npm run typecheck` |
| Tüm birim/entegrasyon testleri | `npm test` |
| Tek test dosyası | `npx vitest run tests/brandScan.test.ts` |
| Üretim derlemesi | `npm run build` |
| Geliştirme sunucusu | `npm run dev` |
| Uçtan uca testler | `npm run test:e2e` |

- `npm run dev` önce `scripts/auto-pull.cjs` çalıştırır: çalışma ağacı temizse `git pull --rebase origin main` yapar.
- Vitest `node` ortamında çalışır ve yalnızca `src/**/*.test.ts` ile `tests/**/*.test.ts` dosyalarını toplar. DOM veya bileşen testi altyapısı yoktur; arayüz davranışını tarayıcıda doğrulayın.
- Playwright kendi sunucusunu başlatmaz. `PLAYWRIGHT_BASE_URL` verin ya da uygulamayı `localhost:3000` üzerinde önceden çalıştırın. Canlı Firestore verisi isteyen testler `E2E_LIVE_DATA=1` verilmedikçe atlanır.
- API testlerinde bellek içi Firestore için `tests/helpers/fakeAdmin.ts` kullanın; davranışı saklanan belgeye bakarak doğrulayın.

## Dizin yapısı

- `src/app/[locale]/` — `tr` ve `en` sayfaları. Paneller `(dashboard)` rota grubundadır: `/tr/yayinci/panel`, `/tr/reklamveren/panel`, `/tr/yonetim`. Giriş ve kayıt `(auth)` grubundadır.
- `src/app/api/v1/` — REST uçları. Yazma işlemleri `src/lib/security/apiGuard.ts` ile kimlik ve rol doğrular.
- `src/components/dashboard/` — `RoleDashboard.tsx` tüm panel durumunu ve kayıt fonksiyonlarını tutar; `CreatorStudioView`, `AdvertiserCockpitView` ve `Admin*Section` bileşenleri yalnızca sunum yapar.
- `src/lib/data/liveStore.ts` — Firestore okumaları (koleksiyon başına 45 sn önbellek). Canlı okumalar yalnızca Firestore'dan gelir. `marketplaceStore.ts` paketle gelen örnek kataloğu tutar; bu katalog canlı sayfalarda, API'lerde ve siparişte kullanılmaz.
- `src/lib/orders/` — `stateMachine.ts` geçiş kurallarını, `repository.ts` Firestore'a yazımı yapar.
- `src/lib/finance/` — komisyon hesabı (`commission.ts`) ve TL tutar girişi (`tlAmountInput.ts`).
- `src/lib/validators/schemas.ts` — sunucu tarafı zod şemaları ve tutar sınırları.
- `firestore.rules`, `storage.rules` — istemci yazma kuralları.
- `tests/` — API ve iş kuralı testleri (Firebase Admin `vi.mock` ile taklit edilir). `e2e/` — Playwright.

## Uyulması gereken kurallar

### Para

- Sunucuda ve Firestore'da tutarlar tam sayı kuruştur ve alan adı `...MinorUnits` ile biter. Arayüz durumu TL tutar (`priceTl`, `budgetTl`); dönüşüm `Math.round(tl * 100)`.
- TL tutarı alınan her alanda `src/components/TlAmountInput.tsx` kullanın. `type="number"` ve `step` kullanmayın: `step` yuvarlak olmayan tutarları tarayıcıda reddeder, `type="number"` ise "2.500" yazımını 2,5 olarak okur.
- Sınırlar `src/lib/finance/tlAmountInput.ts` içindedir ve `schemas.ts` ile aynı kalmalıdır: paket/teklif en az 100 TL, kampanya bütçesi en az 500 TL, üst sınır 5.000.000 TL. Bunu `tlAmountInput.test.ts` denetler.
- Geçersiz tutarı sessizce düzeltmeyin (`Math.max(...)` ile alt sınıra çekmek gibi). `tlAmountError` ile kullanıcıya görünür bir hata gösterin.

### Gerçek veri

- Herkese açık sayfalar yalnızca Firestore'daki gerçek profilleri gösterir: `searchLiveCreators(...)` örnek kataloğu hiçbir koşulda karıştırmaz.
- Uydurma varsayılan değer yazmayın (fiyat, etkileşim oranı, puan, doğrulama rozeti). Bilinmeyen değer `0` veya `null` olur ve arayüz bunu "Fiyat eklenmedi" veya "—" olarak gösterir.
- Bir yayıncının başlangıç fiyatı, en ucuz aktif paketinden türetilir (`liveStore.ts`).

### Veri izolasyonu ve güvenlik

- Koleksiyonlar `influnex_` ön ekini taşır ve her belgede `tenantId: "influnex"` bulunur (`src/lib/firebase/isolation.ts`). Firestore kuralları bunu zorunlu kılar.
- Kişisel veriler (IBAN, kimlik, telefon) herkese açık profil belgesine yazılmaz; `enforcePublicProfileDataIsolation` bunu denetler.
- Sunucuda Firestore'a yazdıktan sonra `invalidateLiveStoreCache()` çağırın.
- Firestore yazımı başarısız olursa hata dönün (`5xx`); hatayı yutup başarılı yanıt vermeyin.
- Herkese açık profil belgesine (`influnex_publicCreatorProfiles`) istemciden yazılmaz; `/api/auth/profile` ve `/api/v1/creators/me` kullanılır.
- Kullanıcı metni içeren JSON-LD'yi `<JsonLd>` bileşeniyle yazın; `JSON.stringify` çıktısını doğrudan `<script>` içine koymayın.
- Başarılı her API yazma işlemini `recordApiMutationAudit` ile kaydedin.

### Sipariş

- İş akışındaki bir siparişin durumunu yalnızca `applyOrderTransition` (`src/lib/orders/repository.ts`) değiştirir; belgeye doğrudan `status` yazmayın. Yazım, siparişin okunduğu andaki durumda kalmış olması şartına bağlıdır. Yöneticinin elle girdiği kayıtlar (`sourceType: "ADMIN_MANUAL"`) yalnızca `/api/v1/admin/workspace` içinde, sırayla ilerler.
- Sipariş kodu `allocateNextOrderCode()` ile alınır; istemcide veya bellekte üretilmez.
- Banka ve hakediş referansları kullanıcının girdiği değerdir; yerine değer üretmeyin.
- Sipariş silinmez; ödenmemiş sipariş `CANCELLED` olur.
- `.env.local` ve `outreach/` (kişisel veri içerir) Git'e girmez. Gizli anahtar commit etmeyin.

### Dil ve commit

- Arayüz metni önce Türkçedir; iki dilli sayfalarda `locale === "tr" ? ... : ...` kalıbı kullanılır. Kod yorumları İngilizcedir.
- Commit biçimi: `tür(kapsam): özet`, örneğin `fix(pricing): ...`.

## Yayına alma

GitHub Actions (`.github/workflows/ci-cd.yml`) tip kontrolü, test, bağımlılık denetimi (`npm audit --omit=dev --audit-level=high`), derleme ve Playwright testlerini çalıştırır. `main` dalına push yayına almaz.

```powershell
gcloud builds submit --config cloudbuild.yaml --project karacateknik-b202f .
```

- Bu komut çalışma ağacını yükler, Docker imajını derler ve Cloud Run'a yayınlar (yaklaşık 4-5 dakika). Commit edilmemiş değişiklikler de yayına gider; önce commit edip push yapın.
- Başlamadan önce süren bir build olmadığını doğrulayın: `gcloud builds list --project karacateknik-b202f --ongoing`.
- Sonrasında doğrulayın: `gcloud run services describe influnex-web --region us-central1 --project karacateknik-b202f` çıktısında yeni revizyon %100 trafik almalıdır.
- `firebase deploy --only hosting` yalnızca `firebase.json` değiştiğinde gerekir. Firestore kuralları ayrıca `firebase deploy --only firestore` ile yüklenir.

## Aynı depoda birden fazla ajan

Bu çalışma ağacında aynı anda birden fazla ajan çalışabilir.

- Düzenlemeye başlamadan ve commit etmeden önce `git status` ile `git log -3` çıktısına bakın; size ait olmayan değişiklikleri geri almayın veya üzerine yazmayın.
- Başkasının düzenliyor olabileceği bir dosyayı silip yeniden oluşturmayın; yerinde düzenleyin.
- `git add -A` yerine yalnızca kendi dosyalarınızı yol vererek ekleyin.
- Geçici doğrulama dosyalarını iş bitince silin.
