export interface GlossaryTerm {
  slug: string;
  termTr: string;
  termEn: string;
  categoryTr: string;
  categoryEn: string;
  shortAnswerTr: string;
  shortAnswerEn: string;
  detailTr: string;
  detailEn: string;
  relatedPathTr?: string;
  relatedPathEn?: string;
  relatedLabelTr?: string;
  relatedLabelEn?: string;
}

export const INFLUENCER_GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    slug: "ugc-icerik-ureticisi",
    termTr: "UGC İçerik Üreticisi (User-Generated Content)",
    termEn: "UGC Creator (User-Generated Content)",
    categoryTr: "İçerik Modeli",
    categoryEn: "Content Model",
    shortAnswerTr:
      "UGC içerik üreticisi, ürün veya hizmeti kendi profilinde yayınlamak zorunda olmadan markanın kendi sosyal medya ve reklam hesaplarında kullanması için doğal görünümlü video ve fotoğraf üreten içerik uzmanıdır.",
    shortAnswerEn:
      "A UGC creator produces authentic, native-looking product videos and photos for a brand's own organic social feeds and paid ads without needing to publish them on their own personal account.",
    detailTr:
      "Klasik influencer pazarlamasında erişim (takipçi kitlesi) satın alınırken, UGC iş birliklerinde yüksek dönüşüm sağlayan reklam kreatifi satın alınır. Paket kartlarında ücretli reklamlarda (Meta/TikTok Ads) yeniden kullanım izni ve süresi açıkça belirtilir.",
    detailEn:
      "While influencer collaborations rent an audience, UGC packages focus on conversion-focused ad creatives, hook variations, and explicit licensing for Meta or TikTok paid campaigns.",
    relatedPathTr: "/tr/ugc",
    relatedPathEn: "/en/ugc-creators",
    relatedLabelTr: "UGC Üreticilerini Keşfet",
    relatedLabelEn: "Explore UGC Creators",
  },
  {
    slug: "reklam-etiketi-mevzuati",
    termTr: "#reklam ve #işbirliği Mevzuatı (Ticaret Bakanlığı)",
    termEn: "#reklam / #işbirliği Ad Disclosure Compliance",
    categoryTr: "Yasal Uyum",
    categoryEn: "Compliance",
    shortAnswerTr:
      "Türkiye Cumhuriyeti Ticaret Bakanlığı Reklam Kurulu kılavuzuna göre ücret, ücretsiz ürün, konaklama veya herhangi bir menfaat karşılığında yapılan tüm sosyal medya paylaşımlarında tüketicinin ilk bakışta göreceği #reklam veya #işbirliği açıklaması zorunludur.",
    shortAnswerEn:
      "Under Turkish Ministry of Trade advertising guidelines, every sponsored, gifted, or compensated social post must clearly show #reklam or #işbirliği disclosures at first glance before final completion.",
    detailTr:
      "InfluNex sipariş akışında üretici yayını teslim ederken sponsorlu yayın beyanını işaretler ve paylaşım bağlantısını ekler; markalar da yayının mevzuata uygunluğunu doğrulamadan ödeme çözülmez.",
    detailEn:
      "InfluNex enforces explicit sponsor disclosure confirmation when creators submit a published URL prior to escrow payout release.",
    relatedPathTr: "/tr/blog/ticaret-bakanligi-reklam-etiketi-ve-mevzuat-kurallari",
    relatedPathEn: "/en/blog/ticaret-bakanligi-reklam-etiketi-ve-mevzuat-kurallari",
    relatedLabelTr: "Mevzuat Rehberi",
    relatedLabelEn: "Disclosure Guide",
  },
  {
    slug: "etkilesim-orani",
    termTr: "Etkileşim Oranı (Engagement Rate / ER)",
    termEn: "Engagement Rate (ER)",
    categoryTr: "Metrik & Analiz",
    categoryEn: "Analytics",
    shortAnswerTr:
      "Etkileşim oranı, bir içerik üreticisinin son paylaşımlarında aldığı beğeni, yorum, kaydetme ve paylaşım toplamının takipçi veya görüntülenme sayısına oranını gösterir.",
    shortAnswerEn:
      "Engagement Rate measures how actively an audience interacts (likes, comments, saves, shares) relative to total followers or average views.",
    detailTr:
      "Yalnızca yüksek takipçi sayısı yüksek satış anlamına gelmez; niş kategorilerde %3–%8 arası organik etkileşime sahip mikro üreticiler genellikle çok daha verimli dönüşüm üretir.",
    detailEn:
      "High follower counts alone do not guarantee conversions; micro-creators with 3%–8% genuine engagement in a specific vertical often outperform broad celebrity accounts.",
  },
  {
    slug: "barter-urun-karsiligi",
    termTr: "Barter (Ürün Karşılığı İş Birliği)",
    termEn: "Product Barter Collaboration",
    categoryTr: "İş Birliği Modeli",
    categoryEn: "Collaboration Model",
    shortAnswerTr:
      "Barter iş birliği, nakit ödeme yerine markanın ürününü içerik üreticisine bedelsiz göndermesi karşılığında inceleme, kutu açılışı veya deneyim videosu üretildiği modeldir.",
    shortAnswerEn:
      "A product barter collaboration exchanges complimentary physical products shipped to a creator for authentic unboxing, review, or lifestyle content instead of cash fees.",
    detailTr:
      "InfluNex kampanya türleri arasında PRODUCT olarak işaretlenir ve bütçe kutularında nakit ödeme vaat ediyormuş gibi gösterilmez; ürün sevkiyat şartları brief içinde netleştirilir.",
    detailEn:
      "InfluNex isolates PRODUCT barter campaigns from cash payout metrics so creators and brands have unambiguous expectations before shipping.",
    relatedPathTr: "/tr/kampanyalar",
    relatedPathEn: "/en/campaigns",
    relatedLabelTr: "Açık Kampanyalar",
    relatedLabelEn: "Open Campaigns",
  },
  {
    slug: "deneyim-kampanyasi",
    termTr: "Deneyim (Experience) Kampanyası",
    termEn: "Venue / Experience Collaboration",
    categoryTr: "İş Birliği Modeli",
    categoryEn: "Collaboration Model",
    shortAnswerTr:
      "Restoran, otel, kafe, klinik veya etkinlik işletmelerinin şehir bazlı içerik üreticilerini yerinde ağırlayarak mekan deneyimi içerikleri oluşturduğu iş birliği modelidir.",
    shortAnswerEn:
      "An Experience campaign invites local creators to visit a restaurant, hotel, clinic, or event venue in person to capture authentic atmosphere and service content.",
    detailTr:
      "81 il bazlı şehir filtreleri sayesinde İstanbul, Adana, Ankara, İzmir ve Antalya gibi şehirlerde doğrudan yerel üreticilere ulaşılabilir.",
    detailEn:
      "Province-level filters across all 81 Turkish cities help hospitality and local retail brands match quickly with creators based nearby.",
  },
  {
    slug: "whitelisting-paid-ads-izni",
    termTr: "Paid Ads Kullanım İzni / Spark Ads / Whitelisting",
    termEn: "Paid Ads Usage License & Whitelisting",
    categoryTr: "Lisans & Reklam",
    categoryEn: "Licensing",
    shortAnswerTr:
      "Üreticinin hazırladığı videonun veya kendi hesabında paylaştığı içeriğin marka tarafından Meta Ads veya TikTok Spark Ads reklam bütçesiyle sponsorlu reklam olarak çıkılması iznidir.",
    shortAnswerEn:
      "Paid Ads reuse permission grants the advertiser explicit license rights to promote a creator's deliverable as paid social creative in Meta Ads or TikTok Spark Ads.",
    detailTr:
      "Kullanım süresi (ör. 30 gün / 90 gün), yayın kanalı ve coğrafya kapsamı InfluNex hizmet paketlerinde ve sipariş snapshot'ında yazılı olarak kilitlenir.",
    detailEn:
      "Every InfluNex order locks channel scope, duration, geography, and paid ads reuse permissions inside an immutable order snapshot.",
  },
  {
    slug: "emanet-odeme-korumasi",
    termTr: "Emanet Havuzu (Escrow) ve Banka Referanslı Ödeme",
    termEn: "Escrow Protection & Bank Reference Matching",
    categoryTr: "Ödeme & Güvenlik",
    categoryEn: "Payments",
    shortAnswerTr:
      "Reklamverenin ödediği tutarın içerik teslim edilip onaylanana kadar güvence altında tutulması ve iş tamamlanınca %85 payın yayıncıya aktarılması sistemidir.",
    shortAnswerEn:
      "Escrow holds advertiser funds safely until deliverables meet the agreed scope and #reklam disclosure requirements, then releases 85% to the creator.",
    detailTr:
      "Her banka havalesi/FAST dekont referansı tekil bir işlem kilidiyle eşleştirilir; aynı dekont ikinci kez kullanılamaz ve ödenmemiş/teslim edilmemiş iptallerde markaya kesintisiz iade yapılır.",
    detailEn:
      "Each bank transfer reference is atomically locked per transaction to prevent double-crediting, and unfulfilled cancelled orders return 100% with zero platform fee.",
    relatedPathTr: "/tr/influencer-reklam-fiyatlari",
    relatedPathEn: "/en/influencer-reklam-fiyatlari",
    relatedLabelTr: "Ücret & Kazanç Hesaplayıcı",
    relatedLabelEn: "Rate & Earnings Calculator",
  },
  {
    slug: "yuzde-85-yayinci-payi",
    termTr: "Şeffaf %85 / %15 Pazaryeri Modeli",
    termEn: "Transparent 85% / 15% Marketplace Split",
    categoryTr: "Fiyatlandırma",
    categoryEn: "Pricing",
    shortAnswerTr:
      "Yayıncının paket fiyatını kendisinin belirlediği, reklamverenin ekranda gördüğü fiyata hiçbir ek komisyon ödemediği ve iş bitince bedelin %85'inin yayıncıya kaldığı gelir paylaşımıdır.",
    shortAnswerEn:
      "Creators define their own package price, brands pay exactly that price with zero added surcharges, and creators keep 85% upon completed delivery.",
    detailTr:
      "InfluNex'te abonelik, listeleme ücreti, jeton veya ek marka faturası uygulanmaz; platformun %15 hizmet bedeli yayıncının belirlediği fiyatın içindedir.",
    detailEn:
      "There are zero subscriptions, listing fees, or extra brand invoices; the 15% marketplace service fee is baked into the creator's listed price.",
  },
  {
    slug: "takipci-bazli-havuz-dagitimi",
    termTr: "Takipçi Bazlı Ön Ödemeli Bütçe Dağıtımı",
    termEn: "Follower-Weighted Prepaid Budget Distribution",
    categoryTr: "Kampanya Stratejisi",
    categoryEn: "Campaign Strategy",
    shortAnswerTr:
      "Reklamverenin önceden fonladığı kampanya bütçesinin, seçilen birden çok içerik üreticisine takipçi erişim payına orantılı (ve isteğe bağlı sabit UGC çekim bonusu ile) tek seferde dağıtılmasıdır.",
    shortAnswerEn:
      "Pre-funded campaign budgets can be split proportionally across multiple creators by follower weight, plus optional fixed UGC production bonuses per creator.",
    detailTr:
      "Ön ödemeli bütçe ile dağıtılan siparişler otomatik PAID aşamasından başlar; kullanılmayan havuz bakiyesi yeni üreticilere yönlendirilebilir veya iade talep edilebilir.",
    detailEn:
      "Orders funded from a prepaid campaign pool start in protected PAID status immediately, saving manual per-order bank transfers.",
  },
  {
    slug: "veri-dogrulama-kaynagi",
    termTr: "API_VERIFIED vs ADMIN_VERIFIED vs USER_DECLARED",
    termEn: "Metric Verification Attribution Levels",
    categoryTr: "Güven & Veri",
    categoryEn: "Trust & Data",
    shortAnswerTr:
      "Her profildeki takipçi sayısının resmi platform bağlantısıyla (API_VERIFIED), yönetici analiziyle (ADMIN_VERIFIED) veya yayıncının kendi beyanıyla (USER_DECLARED) girildiğini belirten şeffaflık etiketidir.",
    shortAnswerEn:
      "Transparency attribution showing whether follower metrics come from official platform checks (API_VERIFIED), moderator audit (ADMIN_VERIFIED), or self-declaration (USER_DECLARED).",
    detailTr:
      "InfluNex hiçbir beyan verisini doğrulanmış gibi sunmaz; yayıncı doğrulanmış takipçi sayısını sonradan elle değiştirirse sistem doğrulama etiketini otomatik olarak USER_DECLARED durumuna düşürür.",
    detailEn:
      "If a creator manually edits a verified follower metric later, the backend automatically downgrades attribution back to USER_DECLARED.",
  },
  {
    slug: "siparis-anlik-goruntusu",
    termTr: "Sipariş Anlık Görüntüsü (Order Snapshot)",
    termEn: "Immutable Order Snapshot",
    categoryTr: "Sözleşme & Süreç",
    categoryEn: "Process",
    shortAnswerTr:
      "Sipariş oluşturulduğu anda paket fiyatı, teslim günü, revizyon hakkı, kullanım lisansı ve komisyon hesabının sonradan değiştirilemeyecek şekilde sabitlenen dijital sözleşme kaydıdır.",
    shortAnswerEn:
      "An immutable snapshot of agreed price, delivery timeline, revision quota, license scope, and payout calculation captured at checkout.",
    detailTr:
      "Yayıncı sipariş açıldıktan sonra profilindeki paket fiyatını değiştirse bile mevcut sipariş o anki kilitli koşullar üzerinden tamamlanır.",
    detailEn:
      "Even if package prices update later, active orders honor the exact terms locked at creation time.",
  },
  {
    slug: "nano-ve-mikro-influencer",
    termTr: "Nano (1K–10K) & Mikro (10K–100K) Influencer",
    termEn: "Nano & Micro Influencers",
    categoryTr: "Üretici Segmenti",
    categoryEn: "Creator Tier",
    shortAnswerTr:
      "Nano influencer'lar genellikle 1.000–10.000, mikro influencer'lar ise 10.000–100.000 takipçi aralığında yüksek topluluk güveni ve uygun maliyetle yerel veya niş dönüşüm sağlayan üreticilerdir.",
    shortAnswerEn:
      "Nano (1K–10K) and micro (10K–100K) creators deliver strong community trust, lower CPM, and high conversion efficiency for local and vertical campaigns.",
    detailTr:
      "Tek yüksek bütçeli isim yerine 5–10 nano/mikro üreticiye takipçi ağırlıklı bütçe dağıtmak marka bilinirliği ve içerik çeşitliliğini artırır.",
    detailEn:
      "Distributing a campaign budget across 5–10 nano or micro creators often produces more reusable ad assets and stronger engagement than a single macro placement.",
  },
  {
    slug: "marka-tarama-brief",
    termTr: "Ücretsiz Marka Tarama ve Otomatik Brief",
    termEn: "Free Brand Scan & Automated Brief",
    categoryTr: "Yapay Zekâ Aracı",
    categoryEn: "AI Tool",
    shortAnswerTr:
      "Reklamverenlerin üye olmadan web sitelerini taratarak ürün/sektör bağlamına uygun hazır kampanya brief'i ve önerilen influencer listesi alabildiği ücretsiz InfluNex aracıdır.",
    shortAnswerEn:
      "A free signup-free InfluNex tool that analyzes a brand website safely and drafts a tailored campaign brief with matching creator profiles.",
    detailTr:
      "SSRF korumalı tarama yalnızca kamuya açık marka bilgisini analiz eder ve açık kampanya olarak yayınlanmadan önce marka onayı bekler.",
    detailEn:
      "SSRF-protected scanning strictly inspects public metadata and waits for explicit advertiser confirmation before publishing.",
    relatedPathTr: "/tr/marka-tarama",
    relatedPathEn: "/en/brand-scan",
    relatedLabelTr: "Marka Taramayı Dene",
    relatedLabelEn: "Try Brand Scan",
  },
  {
    slug: "siparis-kodu-inf",
    termTr: "Tekil Sipariş Kodu (INF-YYYY-NNNNNN)",
    termEn: "Atomic Order Code (INF-YYYY-NNNNNN)",
    categoryTr: "Denetim & Takip",
    categoryEn: "Audit Trail",
    shortAnswerTr:
      "Her sipariş için sunucudaki atomik sayaç tarafından üretilen, banka dekontu açıklamalarında ve denetim kayıtlarında kullanılan tekil takip kodudur.",
    shortAnswerEn:
      "A sequential atomic identifier generated server-side for every order, used to match bank transfers cleanly and audit state transitions.",
    detailTr:
      "İstemci veya bellek içi sayaç kullanılmaz; böylece eşzamanlı siparişlerde asla numara çakışması oluşmaz.",
    detailEn:
      "Allocated inside a Firestore transaction to prevent race-condition duplicates across concurrent orders.",
  },
];
