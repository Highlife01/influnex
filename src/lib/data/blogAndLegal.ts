/**
 * INFLUNEX EDITORIAL BLOG / GEO KNOWLEDGE BASE & COMPREHENSIVE MARKETPLACE LEGAL DOCUMENTS
 * - 12 Editorial Blog & GEO Guides
 * - Full Marketplace Legal & KVKK Governance Clauses (Delivery/acceptance, revisions, delay, cancellation,
 *   defective content, brand safety, #reklam disclosure, 3rd-party music/IP rights, exclusivity,
 *   usage channel/duration/geography, archiving, dispute resolution, platform liability limits,
 *   and KVKK data controller, retention periods, recipient groups, and application channels).
 */

import { COMPANY_INFO } from "@/lib/config/contact";

export interface EditorialBlogPost {
  id: string;
  slug: string;
  titleTr: string;
  titleEn: string;
  summaryTr: string;
  summaryEn: string;
  contentTr: string[];
  contentEn: string[];
  categorySlug: string;
  authorName: string;
  publishedAt: string;
  updatedAt: string;
  status: "PUBLISHED" | "DRAFT";
  indexable: boolean;
  readingMinutes?: number;
  tldrTr?: string;
  tldrEn?: string;
  faqs?: Array<{
    questionTr: string;
    answerTr: string;
    questionEn: string;
    answerEn: string;
  }>;
  relatedPaths: Array<{ label: string; href: string }>;
}

export interface LegalDocumentRecord {
  slug: string;
  titleTr: string;
  titleEn: string;
  version: string;
  lastUpdated: string;
  requiresLegalApprovalBanner: boolean;
  sectionsTr: Array<{ heading: string; body: string }>;
}

export const EDITORIAL_BLOG_POSTS: EditorialBlogPost[] = [
  {
    id: "post_01",
    slug: "influencer-reklami-nasil-verilir",
    titleTr: "Türkiye'de Influencer Reklamı Nasıl Verilir? Adım Adım Marka Rehberi",
    titleEn: "How to Run Influencer Marketing Campaigns in Türkiye",
    summaryTr: "Doğru influencer seçimi, bütçe planlaması, Ticaret Bakanlığı #reklam etiketi yükümlülüğü ve güvenli sipariş yönetimi rehberi.",
    summaryEn: "Step-by-step guide to choosing creators, planning budgets, disclosure compliance, and order management.",
    contentTr: [
      "Markanız için influencer reklamı verirken ilk adım, hedef kitlenizin bulunduğu sosyal medya platformunu (Instagram, TikTok, YouTube) ve içerik türünü (Reels, Story, YouTube inceleme veya UGC reklam videosu) netleştirmektir.",
      "Sadece takipçi sayısına odaklanmak yerine influencer'ın kategori uygunluğu, etkileşim oranı ve veri doğrulama kaynağı (API doğrulamalı, yönetici doğrulamalı veya kullanıcı beyanlı) incelenmelidir.",
      "InfluNex üzerinde reklamveren üyeliği ve kampanya oluşturma tamamen ücretsizdir. Doğrudan influencer profilinden hizmet seçerek veya açık kampanya ilanı yayınlayıp teklif toplayarak sipariş oluşturabilirsiniz.",
      "Ticaret Bakanlığı düzenlemeleri uyarınca tüm sponsorlu paylaşımlarda tüketicinin ilk bakışta fark edebileceği #reklam veya #işbirliği ibaresinin yer alması yasal zorunluluktur.",
    ],
    contentEn: [
      "The first step when launching an influencer campaign for your brand is deciding which channel fits your audience best (Instagram, TikTok, YouTube) and choosing the right deliverable format (Reels, Story, YouTube integration, or UGC ad creative).",
      "Instead of focusing solely on follower count, evaluate category relevance, engagement quality, and metric attribution—every InfluNex creator profile explicitly discloses whether stats are API-verified, admin-verified, or self-declared.",
      "Joining InfluNex and publishing a campaign brief are completely free for brands. You can order a fixed-price service package directly or invite creators to submit proposals on your brief.",
      "Under Turkish advertising regulations, all sponsored publications must include visible #reklam or #işbirliği disclosures verified prior to completion.",
    ],
    categorySlug: "e-ticaret",
    authorName: "InfluNex Editoryal Ekibi",
    publishedAt: "2026-11-15T10:00:00.000Z",
    updatedAt: "2026-11-24T10:00:00.000Z",
    status: "PUBLISHED",
    indexable: true,
    relatedPaths: [
      { label: "Influencer Keşfet", href: "/tr/influencer" },
      { label: "Instagram Reels Hizmetleri", href: "/tr/hizmetler/instagram-reels" },
      { label: "Influencer Reklam Fiyatları", href: "/tr/influencer-reklam-fiyatlari" },
    ],
  },
  {
    id: "post_02",
    slug: "influencer-fiyatlari-nasil-hesaplanir",
    titleTr: "Influencer Reklam Fiyatı Nasıl Belirlenir? Yayıncı ve Marka Ne Kazanır?",
    titleEn: "How Influencer Prices Work for Creators and Brands",
    summaryTr: "Reels, TikTok, YouTube ve UGC fiyatını yayıncı belirler. Marka bu bedeli öder, yayıncı iş bitince %85'ini alır.",
    summaryEn: "Creators set Reels, TikTok, YouTube, and UGC prices. Brands pay that price. Creators keep 85% when the job is done.",
    contentTr: [
      "Influencer reklam ücretleri; içerik formatı (Story, Reels, YouTube entegre tanıtım), prodüksiyon süresi, ortalama görüntülenme, dikey uzmanlık (örneğin otomotiv veya yazılım) ve içerik kullanım haklarına (organik paylaşım vs. ücretli reklam izni) göre belirlenir.",
      "InfluNex'te abonelik, jeton veya ek fatura yoktur. Yayıncı paket fiyatını kendisi yazar. Reklamveren bu fiyatı öder. İş tamamlanınca yayıncı bedelin %85'ini alır.",
      "Örneğin 10.000 TL'lik bir pakette marka 10.000 TL öder. Yayıncıya 8.500 TL kalır. Ayrıntılı ticari şartlar komisyon politikasında yer alır.",
    ],
    contentEn: [
      "Influencer rates reflect content format (Story, Reels, TikTok, YouTube dedicated integration), production effort, average reach, niche expertise, and usage rights (organic posting vs. paid ad licensing).",
      "InfluNex has zero subscriptions, zero tokens, and zero surprise invoices. Creators write their own package price, brands pay that exact price, and creators keep 85% upon job completion.",
      "For example, on a TRY 10,000 package the brand pays TRY 10,000 in total and the creator earns TRY 8,500 net gross payout. Full terms are published in our commission policy.",
    ],
    categorySlug: "is-dunyasi",
    authorName: "InfluNex Editoryal Ekibi",
    publishedAt: "2026-11-16T10:00:00.000Z",
    updatedAt: "2026-11-24T10:00:00.000Z",
    status: "PUBLISHED",
    indexable: true,
    relatedPaths: [
      { label: "Influencer Reklam Fiyatları Hesaplayıcı", href: "/tr/influencer-reklam-fiyatlari" },
      { label: "Nasıl Çalışır?", href: "/tr/nasil-calisir" },
    ],
  },
  {
    id: "post_03",
    slug: "ugc-icerik-ureticileri-nasil-calisir",
    titleTr: "UGC İçerik Üreticisi Nedir? UGC ile Influencer Arasındaki Farklar",
    titleEn: "What is a UGC Creator? Differences Between UGC and Influencers",
    summaryTr: "Markaların kendi sosyal medya ve Meta/TikTok Ads reklamlarında kullandığı UGC (User Generated Content) videolarının çalışma modeli.",
    summaryEn: "How brands work with UGC creators for organic social channels and paid Meta/TikTok ad creatives.",
    contentTr: [
      "UGC (User Generated Content) içerik üreticileri, hazırladıkları ürün deneyim videolarını kendi profillerinde yayınlamak yerine markanın kendi sosyal medya hesaplarında veya ücretli reklamlarında (Meta Ads, TikTok Ads) kullanması için teslim eden içerik uzmanlarıdır.",
      "Klasik influencer iş birliğinde temel değer influencer'ın kendi takipçi kitlesine erişmek iken, UGC iş birliğinde temel değer yüksek dönüşüm sağlayan doğal reklam kreatifi ve kullanım haklarıdır.",
      "InfluNex üzerinde her hizmet kartında Yayın Kanalı, Süre, Coğrafya, Münhasırlık ve Ücretli Reklamlarda (Paid Ads) Yeniden Kullanım İzni ayrı satırlarda belirtilir.",
    ],
    contentEn: [
      "UGC (User-Generated Content) creators produce authentic product experience videos designed for the brand's own channels and paid Meta/TikTok ad accounts rather than requiring publication on the creator's personal feed.",
      "While influencer posts leverage audience reach, UGC focuses on high-converting ad creative, hook variation, and explicit commercial licensing.",
      "Every InfluNex service card clearly displays usage channel, license duration, geography, exclusivity, and paid ads reuse permission before an order begins.",
    ],
    categorySlug: "ugc-icerik-uretimi",
    authorName: "InfluNex Editoryal Ekibi",
    publishedAt: "2026-11-17T10:00:00.000Z",
    updatedAt: "2026-11-24T10:00:00.000Z",
    status: "PUBLISHED",
    indexable: true,
    relatedPaths: [
      { label: "UGC İçerik Üreticileri", href: "/tr/ugc" },
      { label: "İstanbul UGC Üreticileri", href: "/tr/ugc/istanbul" },
    ],
  },
  {
    id: "post_04",
    slug: "otomotiv-sektorunde-influencer-pazarlamasi",
    titleTr: "Otomotiv Sektöründe Influencer Pazarlaması ve Reels Stratejileri",
    titleEn: "Influencer Marketing Strategies in the Automotive Industry",
    summaryTr: "Oto bakım, servis, aksesuar ve bayi tanıtımlarında bölgesel ve ulusal otomotiv içerik üreticileriyle çalışma rehberi.",
    summaryEn: "Working with regional and national automotive creators for car care, dealerships, and accessories.",
    contentTr: [
      "Otomotiv sektöründe izleyiciler teknik doğruluk ve gerçek uygulama görmek ister. Araç üzerinde yapılan canlı testler, öncesi/sonrası detaylandırma videoları ve sürüş izlenimleri en yüksek kaydetme ve paylaşım oranına ulaşır.",
      "Özellikle Adana, İstanbul, Ankara ve Bursa gibi otomotiv ticaretinin güçlü olduğu şehirlerde yerel içerik üreticileriyle çalışmak doğrudan bayi ve servis trafiğine katkı sağlar.",
    ],
    contentEn: [
      "Automotive audiences look for hands-on technical clarity and real-world demonstrations. Before-and-after detailing clips, maintenance walkarounds, and real road impressions drive strong saves and shares.",
      "Collaborating with regional creators across major automotive hubs such as Istanbul, Adana, Ankara, and Bursa converts online views directly into showroom and service visits.",
    ],
    categorySlug: "otomotiv",
    authorName: "InfluNex Editoryal Ekibi",
    publishedAt: "2026-11-18T10:00:00.000Z",
    updatedAt: "2026-11-24T10:00:00.000Z",
    status: "PUBLISHED",
    indexable: true,
    relatedPaths: [
      { label: "Otomotiv Influencer'ları", href: "/tr/influencer/otomotiv" },
      { label: "Adana Otomotiv Influencer'ları", href: "/tr/influencer/adana/otomotiv" },
    ],
  },
  {
    id: "post_05",
    slug: "influencer-dolandiriciligi-ve-dikkat-edilmesi-gerekenler",
    titleTr: "Influencer Dolandırıcılığı Nasıl Anlaşılır? Güvenli İş Birliği Rehberi",
    titleEn: "How to Spot Fake Influencers & Run Safe Collaborations",
    summaryTr: "Sahte takipçi tespiti, veri doğrulama kaynakları, sözleşmesiz ödeme riskleri ve güvenli sipariş akışı.",
    summaryEn: "Detecting fake followers, verifying metric sources, and avoiding unmanaged payment risks.",
    contentTr: [
      "Takipçi sayısı ile ortalama video görüntülenmesi ve yorum kalitesi arasındaki aşırı uyumsuzluk sahte etkileşimin en önemli göstergesidir.",
      "InfluNex üzerinde hiçbir kullanıcının kendi beyan ettiği takipçi verisi doğrulanmış veri gibi sunulmaz; tüm profillerde 'API Üzerinden Doğrulanmış', 'Yönetici Tarafından Doğrulanmış' veya 'Kullanıcı Tarafından Beyan Edilmiş' etiketi ve son güncelleme tarihi şeffafça gösterilir.",
      "Sipariş oluşturulduğunda hizmet fiyatı, teslim süresi, revizyon hakkı ve kullanım şartlarının değiştirilemez anlık görüntüsü (snapshot) kayıt altına alınır.",
    ],
    contentEn: [
      "Large mismatches between follower count, average video views, and genuine comment quality are the clearest signs of artificial audience inflation.",
      "On InfluNex, self-declared numbers are never disguised as verified metrics. Profiles clearly state API_VERIFIED, ADMIN_VERIFIED, or USER_DECLARED attribution alongside update timestamps.",
      "Every order locks an immutable snapshot of price, delivery timeline, revision count, and usage rights, protecting funds in escrow until content is approved and published with #reklam disclosure.",
    ],
    categorySlug: "is-dunyasi",
    authorName: "InfluNex Editoryal Ekibi",
    publishedAt: "2026-11-19T10:00:00.000Z",
    updatedAt: "2026-11-24T10:00:00.000Z",
    status: "PUBLISHED",
    indexable: true,
    relatedPaths: [
      { label: "Nasıl Çalışır?", href: "/tr/nasil-calisir" },
      { label: "Açık Kampanyalar", href: "/tr/kampanyalar" },
    ],
  },
  {
    id: "post_06",
    slug: "on-odemeli-kampanya-butcesi-ve-is-birligi-modelleri",
    titleTr: "Ön Ödemeli Kampanya Bütçesi ve 5 Farklı Influencer İş Birliği Modeli",
    titleEn: "Prepaid Campaign Budgets & 5 Influencer Collaboration Models",
    summaryTr: "Markaların kampanya bütçesini önceden güvenceye alarak çoklu üreticiden teklif topladığı ön ödemeli sistem ile Ücretli, UGC, Barter, Deneyim ve Hibrit modellerin rehberi.",
    summaryEn: "How brands lock prepaid campaign budgets in escrow and collaborate across Paid, UGC, Barter, Experience, and Hybrid/Affiliate models.",
    contentTr: [
      "InfluNex artık markaların yalnızca tekli hizmet paketi satın almasını değil, kampanya bütçesini banka havalesi / EFT / FAST ile önceden güvenceye alarak birden çok üreticiye hızlıca sipariş dağıtabilmesini de destekler.",
      "Markalar kampanya oluştururken hedeflerine uygun 5 farklı modelden birini seçebilir: Sabit Ücretli (PAID), UGC Reklam Videosu (UGC), Ürün Karşılığı / Barter (PRODUCT), Mekan / Deneyim Ziyareti (EXPERIENCE) ve Performans / Satış Ortaklıklı Hibrit (HYBRID / AFFILIATE).",
      "Ön ödemeli kampanya bütçesinde onaylanan tutar kampanya kasasında bloke edilir; reklamveren yayıncı teklifini kabul ettiği anda yeni sipariş otomatik olarak PAID (ödemesi onaylı) aşamasından başlar ve üretici güvenle içeriğe geçer.",
    ],
    contentEn: [
      "InfluNex enables brands not only to purchase standalone packages, but also to pre-fund campaign budgets via verified bank transfer so accepted creator proposals start immediately in protected PAID status.",
      "Advertisers can choose among 5 collaboration models when launching a campaign: fixed-fee PAID posts, usage-licensed UGC videos, PRODUCT barter collaborations, venue EXPERIENCE visits, and HYBRID / AFFILIATE performance partnerships.",
      "Prepaid funds stay safeguarded until deliverables match the locked order snapshot and mandatory advertising disclosures (#reklam / #işbirliği) are verified.",
    ],
    categorySlug: "is-dunyasi",
    authorName: "InfluNex Editoryal Ekibi",
    publishedAt: "2026-12-09T10:00:00.000Z",
    updatedAt: "2026-12-09T10:00:00.000Z",
    status: "PUBLISHED",
    indexable: true,
    relatedPaths: [
      { label: "Açık Kampanyalar", href: "/tr/kampanyalar" },
      { label: "Marka Taraması Başlat", href: "/tr/marka-tarama" },
      { label: "Tahsilat ve Hakediş Politikası", href: "/tr/hukuki/komisyon-politikasi" },
    ],
  },
  {
    id: "post_07",
    slug: "takipci-bazli-butce-dagitimi-ve-coklu-influencer-kampanyasi",
    titleTr: "Takipçi Bazlı Bütçe Dağıtımı Nedir? Çoklu Influencer Kampanyası Nasıl Yönetilir?",
    titleEn: "Follower-Weighted Budget Distribution for Multi-Creator Campaigns",
    summaryTr: "Ön ödemeli 100.000 TL gibi bir marka bütçesini tek tek pazarlık yapmadan onlarca mikro ve makro içerik üreticisine takipçi payına ve UGC bonusuna göre nasıl dağıtırsınız?",
    summaryEn: "How brands allocate a single prepaid budget fairly across multiple creators using follower weighting and optional fixed UGC production bonuses.",
    tldrTr: "Ön ödemeli kampanya havuzunda net dağıtım bütçesi (üreticiye ayrılan %85 pay üzerinden veya marka bütçesi bazlı) seçilen üreticilerin toplam takipçi sayısına orantılı paylaştırılır; ayrıca UGC çekimi isteyen üreticilere sabit çekim bonusu eklenebilir.",
    tldrEn: "In a prepaid campaign pool, net creator budgets are divided proportionally by follower reach across selected creators, with optional fixed UGC production bonuses added per creator.",
    readingMinutes: 4,
    contentTr: [
      "Çoklu influencer kampanyalarında reklamverenlerin en çok zorlandığı nokta, 10 veya 20 farklı üreticiyle ayrı ayrı fiyat pazarlığı yapmak ve bütçeyi adil paylaştırmaktır.",
      "InfluNex ön ödemeli kampanya bütçesi sistemiyle marka tek seferde toplam kampanya bütçesini (örneğin 100.000 TL) güvenceye alır; platform payı ayrıldıktan sonra net dağıtılabilir havuz tutarı, seçilen yayıncıların toplam takipçi sayısındaki oranına göre otomatik paylaştırılır.",
      "Buna ek olarak marka, içerik üreticisinden kendi hesabında yayınlamasına ek olarak ham veya düzenlenmiş UGC reklam videosu çekmesini de istiyorsa sabit bir çekim bonusu (örneğin +1.500 TL) tanımlayabilir; bu bonus da her seçili üreticinin sipariş tutarına eşit olarak eklenir.",
      "Dağıtım onaylandığı anda her üretici için bağımsız INF-YYYY-NNNNNN sipariş kodu açılır ve tüm siparişler doğrudan PAID (ödemesi güvencede) statüsünde başlar.",
    ],
    contentEn: [
      "Managing multi-creator campaigns often stalls when advertisers have to negotiate individual quotes with 10 to 20 creators separately.",
      "With InfluNex prepaid campaign pools, a brand funds one master campaign budget and distributes shares automatically in proportion to each selected creator's follower reach.",
      "If the brand also requests reusable UGC ad video production, a fixed UGC bonus per creator can be stacked automatically alongside each follower-weighted share.",
      "Each generated collaboration starts immediately as an independent, escrow-backed PAID order with an atomic order code.",
    ],
    categorySlug: "is-dunyasi",
    authorName: "InfluNex Editoryal Ekibi",
    publishedAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-13T10:00:00.000Z",
    status: "PUBLISHED",
    indexable: true,
    faqs: [
      {
        questionTr: "Takipçi bazlı havuz dağıtımında minimum kaç TL bütçe gerekir?",
        answerTr: "Kampanya bütçesi alt sınırı 500 TL olup her üreticiye düşen tekil sipariş tutarı minimum 100 TL olacak şekilde dağıtılır.",
        questionEn: "What is the minimum budget for follower-weighted distribution?",
        answerEn: "Campaign budgets start at TRY 500 and each allocated creator order must meet the TRY 100 minimum package threshold.",
      },
      {
        questionTr: "Dağıtımdan sonra kalan bakiye yanar mı?",
        answerTr: "Hayır. Kullanılmayan havuz bakiyesi sonraki onaylı üreticilere dağıtılabilir veya reklamveren talebiyle banka hesabına iade edilir.",
        questionEn: "What happens to leftover prepaid balance?",
        answerEn: "Remaining balance stays available for additional creators or can be refunded cleanly without extra commission.",
      },
    ],
    relatedPaths: [
      { label: "Model & Ajans Karşılaştırması", href: "/tr/karsilastirma" },
      { label: "Açık Kampanyalar", href: "/tr/kampanyalar" },
      { label: "Influencer Sözlüğü", href: "/tr/sozluk" },
    ],
  },
  {
    id: "post_08",
    slug: "ticaret-bakanligi-reklam-etiketi-ve-mevzuat-kurallari",
    titleTr: "Ticaret Bakanlığı #reklam Etiketi ve 2026 Influencer Reklam Kuralları",
    titleEn: "2026 Turkish Ad Disclosure (#reklam / #işbirliği) Compliance Guide",
    summaryTr: "Instagram Reels, Story, TikTok ve YouTube sponsorlu paylaşımlarında Reklam Kurulu cezalarından kaçınmak için doğru etiketleme, gizli reklam yasağı ve sözleşme kontrol listesi.",
    summaryEn: "Practical checklist for #reklam and #işbirliği disclosures across Instagram Reels, TikTok, YouTube, and product barter collaborations.",
    tldrTr: "Ücretli sponsorluk, ücretsiz ürün gönderimi (barter) veya mekan daveti fark etmeksizin tüm iş birliklerinde tüketicinin 'Devamını Gör'e basmadan görebileceği #reklam veya #işbirliği açıklaması zorunludur.",
    tldrEn: "Whether paid, product barter, or hospitality experience, sponsored posts must display #reklam or #işbirliği clearly above the fold before completion.",
    readingMinutes: 4,
    contentTr: [
      "T.C. Ticaret Bakanlığı Reklam Kurulu'nun Sosyal Medya Etkileyicileri Tarafından Yapılan Ticari Reklam ve Haksız Ticari Uygulamalar Hakkında Kılavuzu uyarınca, maddi kazanç, ürün hediyesi, indirim kodu veya ortaklık bağlantısı içeren tüm paylaşımlar açıkça belirtilmek zorundadır.",
      "Etiketler gönderi açıklamasının sonunda kalabalık hashtag grupları arasına gizlenmemeli; Story paylaşımlarında arka planla aynı renkte veya okunmayacak kadar küçük puntoyla yazılmamalıdır.",
      "InfluNex sipariş akışında içerik üreticisi yayını teslim ederken zorunlu reklam açıklamasının yer aldığına dair onay verir; marka yayını inceleyip onayladıktan sonra ödeme serbest bırakılır.",
    ],
    contentEn: [
      "Turkish Ministry of Trade rules mandate unambiguous commercial disclosure on every sponsored post, gifted item unboxing, affiliate link, or hospitality visit.",
      "Disclosures cannot be buried after long hashtag blocks or hidden inside low-contrast Story stickers.",
      "Every InfluNex workflow verifies published disclosure URLs before unlocking escrow payouts.",
    ],
    categorySlug: "is-dunyasi",
    authorName: "InfluNex Editoryal Ekibi",
    publishedAt: "2026-12-13T10:00:00.000Z",
    updatedAt: "2026-12-13T10:00:00.000Z",
    status: "PUBLISHED",
    indexable: true,
    faqs: [
      {
        questionTr: "Ücretsiz ürün (barter) karşılığı videoda da #reklam etiketi şart mı?",
        answerTr: "Evet. Nakit ödeme olmasa bile ücretsiz gönderilen ürün veya sağlanan mekan deneyimi ticari menfaat sayıldığı için açık #reklam / #işbirliği etiketi zorunludur.",
        questionEn: "Does product barter require #reklam disclosure too?",
        answerEn: "Yes. Complimentary products, services, or venue stays count as commercial consideration and require explicit disclosure.",
      },
    ],
    relatedPaths: [
      { label: "Influencer & UGC Sözlüğü", href: "/tr/sozluk" },
      { label: "81 İl Influencer Rehberi", href: "/tr/influencer/turkiye" },
      { label: "Nasıl Çalışır?", href: "/tr/nasil-calisir" },
    ],
  },
];

export const LEGAL_DOCUMENTS: LegalDocumentRecord[] = [
  {
    slug: "kullanim-kosullari",
    titleTr: "Kullanım Koşulları ve Pazaryeri İşleyiş Sözleşmesi",
    titleEn: "Terms of Use & Marketplace Agreement",
    version: "v1.1-PRE-LAUNCH-DRAFT",
    lastUpdated: "2026-11-25",
    requiresLegalApprovalBanner: true,
    sectionsTr: [
      {
        heading: "1. Taraflar, Platformun Hukuki Niteliği ve Sorumluluk Sınırı",
        body: `InfluNex, reklamverenler (Marka/İşletme) ile içerik üreticilerini (Influencer/UGC Üreticisi) bir araya getiren ve ${COMPANY_INFO.displayTitle} (${COMPANY_INFO.taxOffice} Vergi Dairesi, VKN: ${COMPANY_INFO.taxNumber}, ${COMPANY_INFO.addressTr}) bünyesinde faaliyet gösteren dijital bir pazaryeri altyapısıdır. Platform, üretilen içeriğin editoryal görüşlerinden veya üçüncü taraf platform (Instagram, TikTok, YouTube) algoritma değişikliklerinden sorumlu tutulamaz.`,
      },
      {
        heading: "2. Yaş Sınırı (18+) ve Hesap Doğrulama",
        body: "İçerik üreticisi hesabı oluşturabilmek ve hakediş ödemesi alabilmek için 18 yaşını doldurmuş olmak ve kimlik/vergi statüsü doğrulamasını tamamlamak zorunludur. Yanlış rol seçen kullanıcılar hesap panelinden rol değişikliği talebinde bulunabilir.",
      },
      {
        heading: "3. Hizmetin Teslim, İnceleme ve Kabul Kriterleri",
        body: "Üretici, sipariş anında sabitlenen anlık görüntüdeki (Order Snapshot) teslim tarihine ve brief şartlarına uygun taslak içeriği sipariş odasına yükler (CONTENT_SUBMITTED). Reklamveren teslimden itibaren 5 iş günü içinde onay verir (CONTENT_APPROVED), revizyon talep eder (REVISION_REQUESTED) veya gerekçeli uyuşmazlık açar (DISPUTED).",
      },
      {
        heading: "4. Revizyon Hakkı, Gecikme ve Ayıplı İçerik",
        body: "Her hizmet paketinde taahhüt edilen revizyon sayısı sipariş anında sabitlenir. Brief'e açıkça aykırı, teknik olarak bozuk veya yasal reklam etiketi eksik içerikler ayıplı teslim sayılır ve revizyon hakkı düşülmeden düzeltilir. Teslim süresinin mücbir sebep olmaksızın aşılması halinde reklamveren siparişi kesintisiz iptal edebilir.",
      },
      {
        heading: "5. Marka Güvenliği, Müzik ve Üçüncü Taraf Telif Hakları",
        body: "Üretici; içerikte kullandığı müzik, görsel, font ve mekanların ticari/reklam kullanımına uygun telif haklarına sahip olduğunu veya platformun ticari ses kütüphanesini kullandığını taahhüt eder. Üçüncü taraf telif ihlallerinden doğacak sorumluluk içeriği üreten tarafa aittir.",
      },
    ],
  },
  {
    slug: "gizlilik-politikasi",
    titleTr: "Gizlilik ve Veri İzolasyonu Politikası",
    titleEn: "Privacy & Data Isolation Policy",
    version: "v1.1-PRE-LAUNCH-DRAFT",
    lastUpdated: "2026-11-25",
    requiresLegalApprovalBanner: true,
    sectionsTr: [
      {
        heading: "1. 4 Katmanlı Veri İzolasyonu ve Fiziksel Ayrım",
        body: "Herkese açık profil verileri (influnex_publicCreatorProfiles) ile kimlik, telefon, özel e-posta ve IBAN gibi gizli veriler (influnex_privateCreatorProfiles) izole influnex-db veritabanında fiziksel olarak ayrı koleksiyonlarda saklanır.",
      },
      {
        heading: "2. Google OAuth ile Alınan Veriler",
        body: "Google ile giriş yapıldığında yalnızca doğrulanmış e-posta adresi, ad-soyad ve profil fotoğrafı bilgisi alınır. Hiçbir sosyal medya hesabının şifresi istenmez veya saklanmaz.",
      },
      {
        heading: "3. Çerezler ve Analitik",
        body: "Zorunlu oturum çerezleri haricindeki analitik ölçümlerde (GA4) hiçbir zaman ad, telefon, IBAN, e-posta veya özel mesaj içeriği aktarılmaz.",
      },
    ],
  },
  {
    slug: "kvkk-aydinlatma-metni",
    titleTr: "6698 Sayılı KVKK Aydınlatma Metni",
    titleEn: "KVKK & GDPR Data Protection Notice",
    version: "v1.1-PRE-LAUNCH-DRAFT",
    lastUpdated: "2026-11-25",
    requiresLegalApprovalBanner: true,
    sectionsTr: [
      {
        heading: "1. Veri Sorumlusu ve İşleme Amaçları",
        body: `Veri sorumlusu sıfatıyla ${COMPANY_INFO.displayTitle} (InfluNex) tarafından işlenen kişisel verileriniz, 6698 sayılı Kişisel Verilerin Korunması Kanunu Madde 5/2 (c) sözleşmenin kurulması ve ifası ile (ç) hukuki yükümlülüğün yerine getirilmesi hukuki sebeplerine dayanılarak; üyelik, sipariş takibi, faturalandırma ve denetim izi oluşturulması amacıyla işlenmektedir.`,
      },
      {
        heading: "2. Aktarım Alıcı Grupları",
        body: "Kişisel verileriniz yalnızca yasal yükümlülükler kapsamında yetkili kamu kurumlarına (Gelir İdaresi Başkanlığı, Ticaret Bakanlığı), ödeme/banka mutabakatı için anlaşmalı bankalara ve bulut altyapı sağlayıcısına (Google Cloud / Firebase) güvenlik kuralları çerçevesinde aktarılır.",
      },
      {
        heading: "3. Saklama Süreleri ve Hesap Silme Başvuru Kanalı",
        body: "Üyelik ve profil verileri hesap kapatma talebinden itibaren 30 gün içinde silinir veya anonimleştirilir. 213 sayılı Vergi Usul Kanunu ve 6102 sayılı TTK gereği fatura, dekont ve muhasebe defteri (financialLedger) kayıtları 10 yıl süreyle ayrı ve izole olarak saklanır.",
      },
    ],
  },
  {
    slug: "komisyon-politikasi",
    titleTr: "Tahsilat, Bloke ve Hakediş Politikası",
    titleEn: "Payment Hold and Creator Payout Policy",
    version: "v1.1-PRE-LAUNCH-DRAFT",
    lastUpdated: "2026-11-25",
    requiresLegalApprovalBanner: true,
    sectionsTr: [
      {
        heading: "1. Komisyon Hesaplama Tabanı (%15 / 1500 BPS)",
        body: "Platformda abonelik, jeton veya listeleme ücreti yoktur. %15 platform komisyonu, yalnızca başarıyla tamamlanan (COMPLETED) siparişin vergi hariç brüt hizmet bedeli üzerinden kuruş (integer minor units) hassasiyetinde hesaplanır.",
      },
      {
        heading: "2. %85 Üretici Brüt Hakedişi ve Vergi/Stopaj Durumu",
        body: "Tamamlanan sipariş tutarının %85'i (8500 BPS) üretici brüt hakedişidir. Üreticinin vergi mükellefiyet statüsüne (şirket faturası veya bireysel istisna/stopaj belgesi) göre uygulanacak yasal vergi, KDV veya stopaj kesintileri ayrı muhasebe kaleminde yasal mevzuata göre yönetilir.",
      },
      {
        heading: "3. Banka Havalesi/EFT/FAST, Dekont Eşleştirme ve Bloke Süreci",
        body: "1) Reklamveren ödemeyi benzersiz sipariş kodu (Örn: INF-2026-000001) açıklamasıyla şirket banka hesabına gönderir ve dekont yükler (PAYMENT_REVIEW). 2) Yönetici banka hareketini ve tekil banka referans numarasını onayladığında sipariş PAID durumuna geçer ve tutar muhasebe kaydında iş tamamlanana kadar bloke edilir. 3) İçerik teslim edilip onaylandığında ve yayın doğrulandığında (COMPLETED), %85 hakediş üretici ödeme kuyruğuna (PAYOUT_PENDING) aktarılır.",
      },
    ],
  },
  {
    slug: "iptal-ve-iade-politikasi",
    titleTr: "İptal, İade ve Uyuşmazlık Çözüm Prosedürü",
    titleEn: "Cancellation, Refund & Dispute Policy",
    version: "v1.1-PRE-LAUNCH-DRAFT",
    lastUpdated: "2026-11-25",
    requiresLegalApprovalBanner: true,
    sectionsTr: [
      {
        heading: "1. Tam İptal ve %0 Komisyon Kuralı",
        body: "Üretici işe başlamadan (PAID aşamasında) veya teslim süresi aşıldığı için iptal edilen siparişlerde reklamverene ödediği tutarın %100'ü banka hesabına iade edilir; platform bu işlemden hiçbir komisyon kesmez.",
      },
      {
        heading: "2. Kısmi İade ve Uyuşmazlık Hakemliği",
        body: "İçerik teslim edilmiş ancak brief şartlarının bir kısmı eksik kalmışsa taraflar uyuşmazlık (DISPUTED) açabilir. Yönetici; sipariş snapshot'ını, mesaj kayıtlarını ve teslim edilen dosyaları inceleyerek tam iade, kısmi iade veya hakediş onayı kararı verir.",
      },
    ],
  },
  {
    slug: "reklam-mevzuati-ve-kullanim-haklari",
    titleTr: "Ticaret Bakanlığı Reklam Bildirimi ve İçerik Kullanım Hakları",
    titleEn: "Ad Disclosure Compliance & Content Usage Rights",
    version: "v1.1-PRE-LAUNCH-DRAFT",
    lastUpdated: "2026-11-25",
    requiresLegalApprovalBanner: true,
    sectionsTr: [
      {
        heading: "1. Zorunlu #reklam / #işbirliği Bildirimi",
        body: "Ticaret Bakanlığı Sosyal Medya Etkileyicileri Tarafından Yapılan Ticari Reklam ve Haksız Ticari Uygulamalar Rehberi ile 1 Temmuz 2026 düzenlemeleri uyarınca tüm yayınlarda açık ve görünür #reklam veya #işbirliği bildirimi zorunludur. Bu etiket doğrulanmadan sipariş PUBLISHED durumuna geçemez.",
      },
      {
        heading: "2. 6 Boyutlu İçerik Kullanım Hakkı Matrisi ve Arşivleme",
        body: "Her siparişte; 1) Yayın Kanalı, 2) Lisans ve Yayında Kalma Süresi, 3) Organik Paylaşım vs. Ücretli Reklam (Paid Ads) İzni, 4) Coğrafi Kapsam, 5) Kategori Münhasırlığı (Exclusivity) ve 6) Yeniden Kullanım hakları ayrı ayrı tanımlanır. Üretici, taahhüt edilen yayında kalma süresi dolmadan içeriği arşivleyemez veya silemez.",
      },
    ],
  },
];
