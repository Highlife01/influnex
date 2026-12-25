/**
 * INFLUNEX MASTER TAXONOMY & CATALOG
 * - All Initial Influencer Categories (TR & EN names, slugs, descriptions, SEO metadata)
 * - Turkish Cities & Key Regional Hubs
 * - All 12 Service Templates
 */

import type { CategoryRecord, CityRecord, SupportedPlatform } from "../types/domain";
import { INFLUNEX_TENANT_ID } from "../firebase/isolation";
import {
  INITIAL_CATEGORY_OPTIONS,
  INITIAL_CITY_OPTIONS,
  TURKIYE_REGIONS as _TURKIYE_REGIONS,
} from "./catalogOptions";

export const TURKIYE_REGIONS = _TURKIYE_REGIONS;

export interface ServiceTemplateDefinition {
  slug: string;
  slugEn: string;
  nameTr: string;
  nameEn: string;
  platform: SupportedPlatform;
  isUgc: boolean;
  defaultDeliveryDays: number;
  defaultRevisions: number;
  descriptionTr: string;
  descriptionEn: string;
}

const CATEGORY_SEO_COPY: Record<
  string,
  Pick<
    CategoryRecord,
    | "descriptionTr"
    | "descriptionEn"
    | "seoTitleTr"
    | "seoTitleEn"
    | "seoDescriptionTr"
    | "seoDescriptionEn"
  >
> = {
  "cat_otomotiv": {
    "descriptionTr": "Otomobil incelemeleri, test sürüşleri, araç bakım ve otomotiv teknolojileri içerik üreticileri.",
    "descriptionEn": "Car reviews, test drives, vehicle care, and automotive technology creators.",
    "seoTitleTr": "Otomotiv Influencer ve İçerik Üreticileri | InfluNex",
    "seoTitleEn": "Automotive Influencers & Content Creators | InfluNex",
    "seoDescriptionTr": "Türkiye'deki otomotiv influencer'larını ve araç inceleme içerik üreticilerini keşfedin. Şeffaf fiyatlarla Instagram, TikTok ve YouTube reklam iş birliği yapın.",
    "seoDescriptionEn": "Discover automotive influencers and car review creators. Collaborate on Instagram, TikTok, and YouTube with transparent pricing."
  },
  "cat_moda": {
    "descriptionTr": "Kombin önerileri, tekstil, giyim markaları ve stil odaklı moda içerik üreticileri.",
    "descriptionEn": "Outfit styling, apparel brands, and fashion content creators.",
    "seoTitleTr": "Moda Influencer ve Stil İçerik Üreticileri | InfluNex",
    "seoTitleEn": "Fashion Influencers & Style Creators | InfluNex",
    "seoDescriptionTr": "Moda, giyim ve tekstil markanız için Instagram, TikTok ve UGC içerik üreticilerini karşılaştırın; şeffaf paket fiyatıyla güvenli reklam siparişi verin.",
    "seoDescriptionEn": "Compare fashion influencers and UGC creators for apparel brands. Book sponsored Reels, TikTok, and ad videos safely with 85% creator payouts."
  },
  "cat_guzellik": {
    "descriptionTr": "Cilt bakımı, saç bakımı, kişisel bakım rutinleri ve güzellik UGC içerik üreticileri.",
    "descriptionEn": "Skincare, haircare, personal care routines, and beauty UGC creators.",
    "seoTitleTr": "Güzellik ve Kişisel Bakım Influencer'ları | InfluNex",
    "seoTitleEn": "Beauty & Personal Care Influencers | InfluNex",
    "seoDescriptionTr": "Güzellik ve cilt bakımı markaları için gerçek etkileşimli Instagram, TikTok ve UGC içerik üreticileri. Fiyatlar şeffaftır, ek marka ücreti yoktur.",
    "seoDescriptionEn": "Authentic Instagram, TikTok, and UGC beauty creators for skincare and personal care brands. Compare transparent rates with zero hidden markups."
  },
  "cat_kozmetik": {
    "descriptionTr": "Makyaj ürünleri, kozmetik incelemeleri ve uygulama videoları hazırlayan içerik üreticileri.",
    "descriptionEn": "Makeup tutorials, cosmetic product reviews, and beauty application creators.",
    "seoTitleTr": "Kozmetik ve Makyaj Influencer'ları | InfluNex",
    "seoTitleEn": "Cosmetics & Makeup Influencers | InfluNex",
    "seoDescriptionTr": "Kozmetik ürün tanıtımı ve UGC reklam videoları hazırlayan içerik üreticilerini inceleyin. Marka listedeki bedeli öder, yayıncı iş bitince %85 alır.",
    "seoDescriptionEn": "Discover verified creators for cosmetic product reviews, makeup tutorials, and UGC ad creatives with transparent packages and escrow protection."
  },
  "cat_teknoloji": {
    "descriptionTr": "Donanım, yazılım, mobil uygulama, SaaS ve tüketici elektroniği inceleme kanalları.",
    "descriptionEn": "Hardware, software, mobile apps, SaaS, and consumer electronics reviewers.",
    "seoTitleTr": "Teknoloji Influencer'ları ve YouTuber'ları | InfluNex",
    "seoTitleEn": "Technology Influencers & YouTubers | InfluNex",
    "seoDescriptionTr": "Yazılım, SaaS, mobil uygulama ve elektronik ürün tanıtımları için teknoloji influencer'ları ve YouTuber'ları ile şeffaf bütçeyle çalışın.",
    "seoDescriptionEn": "Partner with verified technology influencers and YouTube reviewers for software, mobile apps, and electronics with transparent package pricing."
  },
  "cat_oyun": {
    "descriptionTr": "PC, konsol, mobil oyun yayıncıları ve e-spor içerik üreticileri.",
    "descriptionEn": "PC, console, mobile gaming streamers, and esports content creators.",
    "seoTitleTr": "Oyun Influencer'ları ve Gaming Yayıncıları | InfluNex",
    "seoTitleEn": "Gaming Influencers & Creators | InfluNex",
    "seoDescriptionTr": "Oyun ve oyuncu ekipmanı tanıtımları için YouTube, TikTok ve Instagram oyun yayıncıları. Şeffaf fiyatlar ve emanet ödeme güvencesiyle çalışın.",
    "seoDescriptionEn": "Collaborate with YouTube, TikTok, and Instagram gaming creators for game launches and gaming gear reviews with zero brand surcharges."
  },
  "cat_seyahat": {
    "descriptionTr": "Otel, turizm, destinasyon tanıtımı ve gezi rehberi içerik üreticileri.",
    "descriptionEn": "Hotels, tourism, destination marketing, and travel guide creators.",
    "seoTitleTr": "Seyahat ve Gezi Influencer'ları | InfluNex",
    "seoTitleEn": "Travel & Hospitality Influencers | InfluNex",
    "seoDescriptionTr": "Otel, turizm ve destinasyon tanıtımları için seyahat influencer'larını keşfedin. Deneyim, barter veya bütçeli iş birliklerini doğrudan yönetin.",
    "seoDescriptionEn": "Discover verified travel influencers for hotels, resorts, and destination marketing. Launch experience, barter, or paid campaigns transparently."
  },
  "cat_yemek": {
    "descriptionTr": "Restoran incelemeleri, tarif videoları, şefler ve gastronomi içerik üreticileri.",
    "descriptionEn": "Restaurant reviews, recipe videos, chefs, and gastronomy creators.",
    "seoTitleTr": "Yemek ve Gastronomi Influencer'ları | InfluNex",
    "seoTitleEn": "Food & Gastronomy Influencers | InfluNex",
    "seoDescriptionTr": "Restoran, kafe ve gıda markaları için yemek ve gastronomi influencer'ları ile Reels, TikTok ve mekan çekimi iş birlikleri başlatın.",
    "seoDescriptionEn": "Collaborate with verified food and gastronomy influencers for restaurant visits, recipe videos, and café reviews with transparent pricing."
  },
  "cat_saglikli_yasam": {
    "descriptionTr": "Beslenme, farkındalık, doğal ürünler ve sağlıklı yaşam rutini içerik üreticileri.",
    "descriptionEn": "Nutrition, mindfulness, natural products, and healthy lifestyle creators.",
    "seoTitleTr": "Sağlıklı Yaşam Influencer'ları | InfluNex",
    "seoTitleEn": "Wellness & Healthy Living Influencers | InfluNex",
    "seoDescriptionTr": "Sağlıklı yaşam, beslenme ve doğal ürün tanıtımları için güvenilir içerik üreticilerini inceleyin. Marka listedeki fiyatı öder, yayıncı %85 alır.",
    "seoDescriptionEn": "Browse trusted creators for wellness, nutrition, and natural lifestyle campaigns with transparent rates and bank-verified escrow protection."
  },
  "cat_spor": {
    "descriptionTr": "Antrenör, sporcu, fitness ekipmanı ve aktif yaşam içerik üreticileri.",
    "descriptionEn": "Coaches, athletes, fitness gear, and active lifestyle creators.",
    "seoTitleTr": "Spor ve Fitness Influencer'ları | InfluNex",
    "seoTitleEn": "Sports & Fitness Influencers | InfluNex",
    "seoDescriptionTr": "Spor giyim, spor salonu ve ekipman markaları için fitness ve sağlıklı yaşam influencer'larıyla Reels, TikTok ve UGC reklam videoları oluşturun.",
    "seoDescriptionEn": "Connect with verified fitness influencers and athletes for activewear, gym, and sports gear campaigns backed by escrow protection."
  },
  "cat_ev_dekorasyon": {
    "descriptionTr": "Mobilya, iç mimari, mutfak gereçleri ve ev düzeni içerik üreticileri.",
    "descriptionEn": "Furniture, interior design, kitchenware, and home organization creators.",
    "seoTitleTr": "Ev ve Dekorasyon Influencer'ları | InfluNex",
    "seoTitleEn": "Home & Decor Influencers | InfluNex",
    "seoDescriptionTr": "Mobilya, ev tekstili ve dekorasyon markaları için influencer ve UGC üreticileri. Ürün çekimi ve reklam videolarını şeffaf fiyatla sipariş edin.",
    "seoDescriptionEn": "Hire verified influencers and UGC creators for furniture, home textiles, and decor brands with transparent rates and zero hidden extras."
  },
  "cat_anne_cocuk": {
    "descriptionTr": "Ebeveynlik, bebek ürünleri, eğitici oyuncaklar ve aile yaşamı içerik üreticileri.",
    "descriptionEn": "Parenting, baby products, educational toys, and family lifestyle creators.",
    "seoTitleTr": "Anne, Bebek ve Çocuk Influencer'ları | InfluNex",
    "seoTitleEn": "Mom, Baby & Family Influencers | InfluNex",
    "seoDescriptionTr": "Bebek, çocuk ve aile ürünleri için güvenilir ebeveyn içerik üreticilerini keşfedin. Şeffaf fiyat ve emanet korumalı iş birliği başlatın.",
    "seoDescriptionEn": "Partner with trusted parenting creators for baby, kids, and family brands. Compare transparent package rates and escrow-protected delivery."
  },
  "cat_egitim": {
    "descriptionTr": "Dil öğrenimi, kariyer gelişimi, online kurslar ve akademik içerik üreticileri.",
    "descriptionEn": "Language learning, career growth, online courses, and academic creators.",
    "seoTitleTr": "Eğitim ve Kariyer Influencer'ları | InfluNex",
    "seoTitleEn": "Education & Career Influencers | InfluNex",
    "seoDescriptionTr": "EdTech, online kurs ve eğitim kurumları için eğitim ve kariyer içerik üreticileriyle YouTube, Instagram ve TikTok iş birlikleri yapın.",
    "seoDescriptionEn": "Hire education and career creators for EdTech platforms, online courses, and academic institutions with transparent pricing and escrow."
  },
  "cat_is_dunyasi": {
    "descriptionTr": "Girişimcilik, B2B çözümler, yönetim, kurumsal yazılım ve ticaret içerik üreticileri.",
    "descriptionEn": "Entrepreneurship, B2B solutions, management, and corporate software creators.",
    "seoTitleTr": "İş Dünyası ve Girişimcilik Influencer'ları | InfluNex",
    "seoTitleEn": "Business & Entrepreneurship Influencers | InfluNex",
    "seoDescriptionTr": "B2B markalar, SaaS ve kurumsal çözümler için iş dünyası içerik üreticileriyle şeffaf fiyatlı tanıtım ve UGC video iş birlikleri oluşturun.",
    "seoDescriptionEn": "Work with business and B2B creators for SaaS, management tools, and corporate brand storytelling with zero hidden fees and 85% payout."
  },
  "cat_finans": {
    "descriptionTr": "Finansal okuryazarlık, fintech uygulamaları, ekonomi ve bütçe yönetimi içerik üreticileri.",
    "descriptionEn": "Financial literacy, fintech apps, economy, and budget management creators.",
    "seoTitleTr": "Finans ve Ekonomi İçerik Üreticileri | InfluNex",
    "seoTitleEn": "Finance & Economy Content Creators | InfluNex",
    "seoDescriptionTr": "Fintech ve finansal okuryazarlık projeleri için #reklam mevzuatına uyumlu içerik üreticileriyle şeffaf paketler üzerinden güvenli çalışın.",
    "seoDescriptionEn": "Partner with compliant finance and fintech creators for educational explainers and sponsored campaigns under transparent marketplace terms."
  },
  "cat_gayrimenkul": {
    "descriptionTr": "Konut projeleri, mimari turlar ve gayrimenkul tanıtım içerik üreticileri.",
    "descriptionEn": "Residential projects, architectural tours, and real estate creators.",
    "seoTitleTr": "Gayrimenkul ve Mimari İçerik Üreticileri | InfluNex",
    "seoTitleEn": "Real Estate & Architecture Creators | InfluNex",
    "seoDescriptionTr": "İnşaat, konut ve gayrimenkul projeleri için mimari tur, Reels ve profesyonel video üreten içerik üreticilerini şehir bazında inceleyin.",
    "seoDescriptionEn": "Discover verified creators producing architectural tours, property showcases, and social media ads for real estate projects cleanly."
  },
  "cat_tarim_gida": {
    "descriptionTr": "Modern tarım, agroteknoloji, yerel üreticiler ve gıda tedarik zinciri içerik üreticileri.",
    "descriptionEn": "Modern agriculture, agritech, local producers, and food supply creators.",
    "seoTitleTr": "Tarım ve Gıda Sektörü Influencer'ları | InfluNex",
    "seoTitleEn": "Agriculture & Food Industry Influencers | InfluNex",
    "seoDescriptionTr": "Tarım teknolojileri, tohum, gübre ve yerel gıda üreticileri için sektörel saha influencer'ları ile doğrudan reklam iş birliği başlatın.",
    "seoDescriptionEn": "Connect with agritech and agricultural content creators for farm equipment, food production, and rural brand campaigns transparently."
  },
  "cat_eticaret": {
    "descriptionTr": "Online mağaza dönüşümü, kutu açılımı ve performans odaklı e-ticaret reklam içerikleri.",
    "descriptionEn": "Online store conversions, unboxings, and performance e-commerce ad creators.",
    "seoTitleTr": "E-Ticaret ve Ürün Tanıtım Influencer'ları | InfluNex",
    "seoTitleEn": "E-Commerce & Product Review Influencers | InfluNex",
    "seoDescriptionTr": "E-ticaret satışlarınızı artıracak kutu açılımı, ürün inceleme ve performans odaklı UGC reklam videosu üreten influencer'ları keşfedin.",
    "seoDescriptionEn": "Hire e-commerce product reviewers and UGC ad creators delivering usage-licensed unboxings and high-converting social video creatives."
  },
  "cat_alisveris": {
    "descriptionTr": "Alışveriş deneyimleri, mağaza turları ve tüketici tavsiyeleri içerik üreticileri.",
    "descriptionEn": "Shopping hauls, store tours, and consumer recommendation creators.",
    "seoTitleTr": "Alışveriş ve Tüketici Deneyimi Influencer'ları | InfluNex",
    "seoTitleEn": "Shopping & Consumer Review Influencers | InfluNex",
    "seoDescriptionTr": "Perakende ve mağaza kampanyalarınız için alışveriş deneyimi, indirim ve ürün deneme videoları üreten içerik üreticilerini karşılaştırın.",
    "seoDescriptionEn": "Compare retail and shopping creators producing store tours, haul videos, and consumer recommendations with clear rates and zero extra fees."
  },
  "cat_hayvanlar": {
    "descriptionTr": "Evcil hayvan bakımı, mama, aksesuar ve sevimli dostlar içerik üreticileri.",
    "descriptionEn": "Pet care, pet food, accessories, and animal companions creators.",
    "seoTitleTr": "Evcil Hayvan (Pet) Influencer'ları | InfluNex",
    "seoTitleEn": "Pet & Animal Influencers | InfluNex",
    "seoDescriptionTr": "Petshop, mama, aksesuar ve veteriner ürünleri için evcil hayvan içerik üreticileriyle Instagram, TikTok ve UGC reklam videoları çekin.",
    "seoDescriptionEn": "Work with pet and animal creators for pet food, accessories, and care campaigns with transparent package rates and escrow security."
  },
  "cat_eglence": {
    "descriptionTr": "Mizah, skeç, kültür-sanat ve etkinlik tanıtımı içerik üreticileri.",
    "descriptionEn": "Comedy sketches, arts, culture, and event promotion creators.",
    "seoTitleTr": "Eğlence ve Mizah Influencer'ları | InfluNex",
    "seoTitleEn": "Entertainment & Comedy Influencers | InfluNex",
    "seoDescriptionTr": "Yüksek erişimli viral kampanyalar, skeç ve etkinlik tanıtımları için eğlence ve mizah içerik üreticileriyle doğrudan iş birliği yapın.",
    "seoDescriptionEn": "Collaborate with high-reach entertainment and comedy creators for viral Reels, TikTok sketches, and event promotions with clear pricing."
  },
  "cat_muzik": {
    "descriptionTr": "Müzisyenler, ses ekipmanı incelemeleri ve festival içerik üreticileri.",
    "descriptionEn": "Musicians, audio gear reviewers, and festival creators.",
    "seoTitleTr": "Müzik ve Ses İçerik Üreticileri | InfluNex",
    "seoTitleEn": "Music & Audio Content Creators | InfluNex",
    "seoDescriptionTr": "Festival, etkinlik, enstrüman ve ses teknolojileri markaları için müzik ve audio içerik üreticileriyle şeffaf bütçeli reklamlar oluşturun.",
    "seoDescriptionEn": "Partner with musicians and audio gear creators for festivals, instruments, and sound technology brands with transparent escrow-backed rates."
  },
  "cat_luks_yasam": {
    "descriptionTr": "Premium markalar, yatçılık, saat, mücevher ve seçkin yaşam tarzı içerik üreticileri.",
    "descriptionEn": "Premium brands, yachting, watches, jewelry, and luxury lifestyle creators.",
    "seoTitleTr": "Lüks Yaşam ve Premium Marka Influencer'ları | InfluNex",
    "seoTitleEn": "Luxury Lifestyle & Premium Brand Influencers | InfluNex",
    "seoDescriptionTr": "Prestijli markalar, mücevher, saat ve oteller için yüksek prodüksiyon kalitesine sahip lüks yaşam influencer'larını şehre göre inceleyin.",
    "seoDescriptionEn": "Discover high-production luxury lifestyle creators for jewelry, watches, yachting, and premium hospitality with transparent package pricing."
  },
  "cat_yerel_isletmeler": {
    "descriptionTr": "Şehir bazlı mağaza, restoran, klinik, servis ve bölgesel işletme tanıtım üreticileri.",
    "descriptionEn": "City-focused store, restaurant, service, and regional business creators.",
    "seoTitleTr": "Yerel İşletme Tanıtım Influencer'ları | InfluNex",
    "seoTitleEn": "Local Business Promotion Influencers | InfluNex",
    "seoDescriptionTr": "Şehrinizdeki müşterilere ulaşmak için mağaza, kafe, klinik ve restoran tanıtımı yapan bölgesel influencer ve UGC üreticileriyle çalışın.",
    "seoDescriptionEn": "Reach local customers in your city with regional influencers promoting stores, clinics, and restaurants under transparent package rates."
  },
  "cat_ugc": {
    "descriptionTr": "Markaların kendi sosyal medya hesaplarında ve Meta/TikTok reklamlarında kullanabileceği doğal kullanıcı deneyimi videoları.",
    "descriptionEn": "Authentic user-generated product videos built for brands' organic social channels and paid Meta/TikTok ads.",
    "seoTitleTr": "UGC İçerik Üreticileri ve Reklam Videosu Hizmetleri | InfluNex",
    "seoTitleEn": "UGC Content Creators & Ad Video Services | InfluNex",
    "seoDescriptionTr": "Markanızın Meta, TikTok ve YouTube reklamlarında kullanabileceği doğal, yüksek dönüşümlü UGC ürün ve reklam videoları üreten içerik üreticileri.",
    "seoDescriptionEn": "Hire UGC creators for authentic, usage-licensed product and ad videos tailored for Meta, TikTok, and YouTube campaigns with 85% payout."
  },
  "cat_giyim": {
    "descriptionTr": "Kadın, erkek, tesettür, sokak stili ve günlük giyim markaları için tanıtım ve kombin içerik üreticileri.",
    "descriptionEn": "Women's, men's, modest, streetwear, and everyday apparel brand creators.",
    "seoTitleTr": "Giyim Influencer'ları ve Tekstil Tanıtım Üreticileri | InfluNex",
    "seoTitleEn": "Apparel & Clothing Influencers | InfluNex",
    "seoDescriptionTr": "Giyim, butik ve hazır giyim markaları için Reels, TikTok ve UGC kombin videoları üreten influencer'ları şeffaf fiyatlarla keşfedin.",
    "seoDescriptionEn": "Discover verified clothing and boutique apparel creators producing Reels, TikTok, and UGC lookbook videos with transparent rates."
  },
  "cat_elektronik": {
    "descriptionTr": "Telefon, bilgisayar, kulaklık, akıllı ev cihazları ve küçük ev aletleri inceleme içerik üreticileri.",
    "descriptionEn": "Smartphones, laptops, audio gear, smart home devices, and consumer electronics reviewers.",
    "seoTitleTr": "Elektronik Ürün İnceleme Influencer'ları | InfluNex",
    "seoTitleEn": "Electronics Review Influencers & Creators | InfluNex",
    "seoDescriptionTr": "Tüketici elektroniği, aksesuar ve akıllı cihaz markaları için kutu açılımı ve inceleme videoları üreten influencer'ları bulun.",
    "seoDescriptionEn": "Partner with electronics reviewers for unboxings, specs breakdowns, and sponsored product launches across YouTube, Instagram, and TikTok."
  },
  "cat_cocuk": {
    "descriptionTr": "Çocuk giyim, kırtasiye, eğitim araçları, aktivite ve çocuk gelişimi odaklı aile içerik üreticileri.",
    "descriptionEn": "Kids apparel, school supplies, educational activities, and family-oriented content creators.",
    "seoTitleTr": "Çocuk Ürünleri ve Aile Influencer'ları | InfluNex",
    "seoTitleEn": "Kids & Family Influencers | InfluNex",
    "seoDescriptionTr": "Çocuk giyim, okul, aktivite ve gelişim ürünleri için güvenilir içerik üreticileriyle şeffaf koşullarda reklam iş birliği yapın.",
    "seoDescriptionEn": "Collaborate with trusted family creators for kids apparel, educational products, and family campaigns with transparent escrow pricing."
  },
  "cat_muhasebe": {
    "descriptionTr": "Mali müşavirlik, ön muhasebe yazılımları, e-fatura, vergi ve şirket kuruluşu odaklı B2B içerik üreticileri.",
    "descriptionEn": "Accounting software, e-invoicing, tax advisory, bookkeeping, and company formation B2B creators.",
    "seoTitleTr": "Muhasebe, Vergi ve Mali Müşavirlik Influencer'ları | InfluNex",
    "seoTitleEn": "Accounting & Tax Content Creators | InfluNex",
    "seoDescriptionTr": "Ön muhasebe yazılımları, e-fatura ve mali müşavirlik hizmetleri için B2B ve KOBİ odaklı içerik üreticilerini güvenle inceleyin.",
    "seoDescriptionEn": "Work with B2B creators educating SMEs on accounting software, e-invoicing, and tax compliance with transparent package pricing."
  },
  "cat_ayakkabi_canta": {
    "descriptionTr": "Sneaker, klasik ayakkabı, deri çanta ve sezon kombinleri odaklı ürün tanıtım içerik üreticileri.",
    "descriptionEn": "Sneakers, footwear, leather bags, and seasonal styling product showcase creators.",
    "seoTitleTr": "Ayakkabı ve Çanta Influencer'ları | InfluNex",
    "seoTitleEn": "Shoes & Bags Influencers | InfluNex",
    "seoDescriptionTr": "Ayakkabı, sneaker ve çanta markaları için yakın çekim ürün ve kombin videoları hazırlayan içerik üreticilerini şeffaf fiyatla keşfedin.",
    "seoDescriptionEn": "Book footwear and handbag creators for Reels, TikTok try-ons, and high-converting UGC product ads with transparent pricing."
  },
  "cat_taki_aksesuar": {
    "descriptionTr": "Mücevher, gümüş, çelik takı, saat, gözlük ve günlük aksesuar içerik üreticileri.",
    "descriptionEn": "Jewelry, silver, watches, eyewear, and everyday accessory creators.",
    "seoTitleTr": "Takı, Mücevher ve Aksesuar Influencer'ları | InfluNex",
    "seoTitleEn": "Jewelry & Accessories Influencers | InfluNex",
    "seoDescriptionTr": "Takı, saat ve aksesuar markaları için estetik Reels, kutu açılımı ve UGC videoları üreten influencer'ları güvenle karşılaştırın.",
    "seoDescriptionEn": "Partner with jewelry, watch, and eyewear creators delivering high-detail product reels and ad creatives with transparent rates."
  },
  "cat_gelinlik_davet": {
    "descriptionTr": "Gelinlik, abiye, nişan, düğün organizasyonu ve özel gün moda içerik üreticileri.",
    "descriptionEn": "Bridalwear, evening dresses, engagement styling, and wedding event creators.",
    "seoTitleTr": "Gelinlik, Abiye ve Düğün Influencer'ları | InfluNex",
    "seoTitleEn": "Bridal & Wedding Event Influencers | InfluNex",
    "seoDescriptionTr": "Gelinlik, abiye ve organizasyon markaları için özel gün çekimleri ve Reels üreten içerik üreticilerini şeffaf fiyatla keşfedin.",
    "seoDescriptionEn": "Hire bridal, eveningwear, and wedding creators for showroom visits, try-ons, and seasonal campaigns with transparent pricing."
  },
  "cat_saglik_klinik": {
    "descriptionTr": "Hastane, özel klinik, sağlık turizmi ve medikal bilgilendirme içerik üreticileri.",
    "descriptionEn": "Clinics, wellness centers, health tourism, and informational healthcare creators.",
    "seoTitleTr": "Sağlık ve Klinik İçerik Üreticileri | InfluNex",
    "seoTitleEn": "Health & Clinic Influencers | InfluNex",
    "seoDescriptionTr": "Sağlık ve klinik markaları için güven odaklı tanıtım ve bilgilendirme içerikleri üreten yayıncıları şeffaf paketlerle inceleyin.",
    "seoDescriptionEn": "Discover verified creators producing compliant clinic tours and patient-experience explainers with transparent marketplace pricing."
  },
  "cat_dis_estetik": {
    "descriptionTr": "Diş sağlığı, ağız bakım ürünleri, dermatoloji ve medikal estetik deneyimi içerik üreticileri.",
    "descriptionEn": "Oral care products, dental clinics, dermatology, and aesthetic care creators.",
    "seoTitleTr": "Diş ve Estetik Influencer'ları | InfluNex",
    "seoTitleEn": "Dental & Aesthetics Influencers | InfluNex",
    "seoDescriptionTr": "Diş klinikleri ve ağız/cilt bakım markaları için deneyim ve UGC içerikleri üreten yaratıcılarla şeffaf ve güvenli çalışın.",
    "seoDescriptionEn": "Collaborate with creators covering oral care products, dental clinics, and aesthetic experiences transparently and safely."
  },
  "cat_mobilya": {
    "descriptionTr": "Koltuk takımı, yatak odası, ofis mobilyası ve showroom tanıtımı içerik üreticileri.",
    "descriptionEn": "Living room sets, bedroom furniture, office setups, and showroom tour creators.",
    "seoTitleTr": "Mobilya ve Showroom Influencer'ları | InfluNex",
    "seoTitleEn": "Furniture & Showroom Influencers | InfluNex",
    "seoDescriptionTr": "Mobilya markaları ve showroom'lar için mekan turu, Reels ve ev yerleşimi videoları üreten influencer'ları şeffaf fiyatla keşfedin.",
    "seoDescriptionEn": "Book home and showroom creators for furniture walkthroughs, styling reels, and ad creatives with transparent package rates."
  },
  "cat_beyaz_esya": {
    "descriptionTr": "Buzdolabı, çamaşır makinesi, ankastre ve pratik ev aletleri deneyim içerik üreticileri.",
    "descriptionEn": "Kitchen appliances, laundry machines, built-in sets, and practical home gadget reviewers.",
    "seoTitleTr": "Beyaz Eşya ve Ev Aletleri Influencer'ları | InfluNex",
    "seoTitleEn": "Home Appliances Influencers | InfluNex",
    "seoDescriptionTr": "Beyaz eşya ve ankastre markaları için günlük kullanım testi ve UGC reklam videoları hazırlayan içerik üreticileriyle çalışın.",
    "seoDescriptionEn": "Partner with household creators demonstrating appliances, built-in sets, and energy-saving home devices with transparent rates."
  },
  "cat_kafe_restoran": {
    "descriptionTr": "Şehir bazlı mekan keşfi, menü tadımı, açılış ve deneyim odaklı kafe/restoran üreticileri.",
    "descriptionEn": "City-based venue reviews, menu tastings, openings, and cafe/restaurant experience creators.",
    "seoTitleTr": "Kafe ve Restoran Tanıtım Influencer'ları | InfluNex",
    "seoTitleEn": "Cafe & Restaurant Review Influencers | InfluNex",
    "seoDescriptionTr": "Kafe, pastane ve restoran açılışları için şehir bazlı Reels ve TikTok mekan tanıtımı üreten influencer'ları hemen bulun.",
    "seoDescriptionEn": "Reach local diners with food and venue creators filming cafe visits, tastings, and grand openings with transparent packages."
  },
  "cat_otel_turizm": {
    "descriptionTr": "Butik otel, tatil köyü, tur şirketi, termal tesis ve konaklama deneyimi içerik üreticileri.",
    "descriptionEn": "Boutique hotels, resorts, tour agencies, thermal spas, and hospitality creators.",
    "seoTitleTr": "Otel ve Turizm Influencer'ları | InfluNex",
    "seoTitleEn": "Hotel & Tourism Influencers | InfluNex",
    "seoDescriptionTr": "Otel ve konaklama işletmeleri için oda turu, deneyim ve sezon tanıtım içerikleri hazırlayan influencer'ları güvenle keşfedin.",
    "seoDescriptionEn": "Collaborate with hospitality creators producing room tours, stay reviews, and seasonal tourism campaigns with transparent terms."
  },
  "cat_yazilim_saas": {
    "descriptionTr": "Yapay zekâ araçları, web/mobil uygulamalar, B2B SaaS ve üretkenlik yazılımları içerik üreticileri.",
    "descriptionEn": "AI tools, mobile/web apps, B2B SaaS platforms, and productivity software creators.",
    "seoTitleTr": "Yazılım, SaaS ve Uygulama Influencer'ları | InfluNex",
    "seoTitleEn": "Software & SaaS Influencers | InfluNex",
    "seoDescriptionTr": "SaaS, yapay zekâ ve mobil uygulamalarınız için demo, eğitim ve kullanım videosu hazırlayan üreticileri şeffaf fiyatla keşfedin.",
    "seoDescriptionEn": "Promote SaaS, AI tools, and mobile apps through creator-led walkthroughs, shorts, and tutorial reels with escrow protection."
  },
  "cat_hukuk_danismanlik": {
    "descriptionTr": "Hukuk okuryazarlığı, KVKK, marka patenti, iş danışmanlığı ve uzman bilgilendirme içerik üreticileri.",
    "descriptionEn": "Legal literacy, compliance, IP/trademark consulting, and advisory creators.",
    "seoTitleTr": "Hukuk ve Danışmanlık İçerik Üreticileri | InfluNex",
    "seoTitleEn": "Legal & Consulting Content Creators | InfluNex",
    "seoDescriptionTr": "Danışmanlık, uyum ve kurumsal hizmetler için güvenilir bilgilendirme videoları üreten uzman yayıncılarla şeffaf çalışın.",
    "seoDescriptionEn": "Partner with advisory and compliance creators producing clear educational content for businesses and founders under clear pricing."
  },
  "cat_sigorta": {
    "descriptionTr": "Kasko, trafik, sağlık, konut ve bireysel emeklilik sigortası bilgilendirme içerik üreticileri.",
    "descriptionEn": "Auto, health, home, and pension insurance educational content creators.",
    "seoTitleTr": "Sigorta ve InsurTech Influencer'ları | InfluNex",
    "seoTitleEn": "Insurance & InsurTech Creators | InfluNex",
    "seoDescriptionTr": "Sigorta markaları ve acenteler için sade, anlaşılır bilgilendirme içerikleri üreten yayıncıları şeffaf paketlerle keşfedin.",
    "seoDescriptionEn": "Connect with creators simplifying auto, health, and property insurance topics for everyday audiences with transparent pricing."
  },
  "cat_oyuncak": {
    "descriptionTr": "Eğitici oyuncaklar, kutu oyunları, STEM setleri ve aile oyun içerik üreticileri.",
    "descriptionEn": "Educational toys, board games, STEM kits, and family playtime creators.",
    "seoTitleTr": "Oyuncak ve Eğitici Set Influencer'ları | InfluNex",
    "seoTitleEn": "Toy & Educational Kit Influencers | InfluNex",
    "seoDescriptionTr": "Oyuncak, STEM seti ve kutu oyunu markaları için aile içi deneyim videoları üreten içerik üreticileriyle güvenli iş birliği yapın.",
    "seoDescriptionEn": "Hire family and unboxing creators showcasing educational toys, board games, and STEM kits with transparent package pricing."
  },
  "cat_kitap_kirtasiye": {
    "descriptionTr": "Bookstagram, kitap incelemeleri, ajanda, okul ve ofis kırtasiye içerik üreticileri.",
    "descriptionEn": "Book reviewers, planners, school supplies, and stationery showcase creators.",
    "seoTitleTr": "Kitap ve Kırtasiye Influencer'ları | InfluNex",
    "seoTitleEn": "Books & Stationery Influencers | InfluNex",
    "seoDescriptionTr": "Yayınevleri ve kırtasiye markaları için okuma önerileri, masa düzeni ve ürün tanıtım videoları üreten influencer'ları keşfedin.",
    "seoDescriptionEn": "Collaborate with book reviewers and stationery creators for launches, back-to-school, and desk setups with transparent pricing."
  },
  "cat_temizlik_ev_bakimi": {
    "descriptionTr": "Deterjan, temizlik makineleri, pratik ev tüyoları ve hijyen ürünleri deneyim içerik üreticileri.",
    "descriptionEn": "Detergents, cleaning tools, practical home tips, and household hygiene creators.",
    "seoTitleTr": "Temizlik ve Ev Bakım Influencer'ları | InfluNex",
    "seoTitleEn": "Cleaning & Home Care Influencers | InfluNex",
    "seoDescriptionTr": "Temizlik ve ev bakım ürünleri için öncesi/sonrası test videoları ve UGC reklamları hazırlayan üreticileri güvenle inceleyin.",
    "seoDescriptionEn": "Book before-and-after cleaning demo creators and household UGC producers for measurable ad performance with transparent rates."
  },
  "cat_kahve_icecek": {
    "descriptionTr": "Üçüncü nesil kahve, çay, fonksiyonel içecekler ve demleme ekipmanı içerik üreticileri.",
    "descriptionEn": "Specialty coffee, tea, functional beverages, and home brewing gear creators.",
    "seoTitleTr": "Kahve ve İçecek Influencer'ları | InfluNex",
    "seoTitleEn": "Coffee & Beverage Influencers | InfluNex",
    "seoDescriptionTr": "Kahve kavurucuları, içecek markaları ve kafe ekipmanları için tadım ve tarif içerik üreticilerini şeffaf paketlerle inceleyin.",
    "seoDescriptionEn": "Partner with specialty coffee, tea, and beverage creators for recipe reels, tastings, and unboxing campaigns with clear rates."
  },
  "cat_pet_veteriner": {
    "descriptionTr": "Veteriner klinikleri, kedi-köpek maması, bakım ürünleri ve petshop içerik üreticileri.",
    "descriptionEn": "Veterinary clinics, pet food, grooming care, and petshop creators.",
    "seoTitleTr": "Petshop ve Veteriner Influencer'ları | InfluNex",
    "seoTitleEn": "Pet Care & Vet Influencers | InfluNex",
    "seoDescriptionTr": "Veteriner klinikleri, mama ve pet bakım markaları için güvenilir evcil hayvan içerik üreticileriyle şeffaf iş birliği başlatın.",
    "seoDescriptionEn": "Collaborate with pet owners and vet-focused creators for pet food, grooming, and clinic awareness with transparent package rates."
  },
  "cat_model_fotomodel": {
    "descriptionTr": "Katalog, lookbook, e-ticaret ürün çekimleri ve moda kampanyaları için profesyonel model ve fotomodeller.",
    "descriptionEn": "Models and photo models for catalog, lookbook, e-commerce product shoots, and fashion campaigns.",
    "seoTitleTr": "Model ve Fotomodel Keşfet | InfluNex",
    "seoTitleEn": "Hire Models & Photo Models | InfluNex",
    "seoDescriptionTr": "Katalog, e-ticaret, lookbook ve moda çekimleri için doğrudan model ve fotomodelleri inceleyin. Şeffaf koşullar ve %85 yayıncı payıyla güvenle çalışın.",
    "seoDescriptionEn": "Discover models and photo models for catalog, e-commerce, lookbook, and fashion shoots. Clear usage terms, zero agency retainers, and 85% talent payout."
  },
  "cat_marka_yuzu": {
    "descriptionTr": "Sezonluk kampanyalar, ürün lansmanları ve uzun dönemli tanıtımlar için marka yüzü ve reklam yüzü adayları.",
    "descriptionEn": "Brand faces and campaign spokespersons for seasonal launches, ambassador deals, and multi-channel advertising.",
    "seoTitleTr": "Marka Yüzü ve Reklam Yüzü Bul | InfluNex",
    "seoTitleEn": "Find Brand Faces & Spokespersons | InfluNex",
    "seoDescriptionTr": "Markanızın sezonluk kampanyaları ve uzun dönemli reklam projeleri için doğru marka yüzü adaylarını seçin. Telif ve kullanım süresi önceden yazılı netleşir.",
    "seoDescriptionEn": "Select brand faces and spokespersons for seasonal campaigns and long-term advertising launches. Usage rights and timelines are agreed transparently up front."
  },
  "cat_cast_oyunculuk": {
    "descriptionTr": "Reklam filmi, sosyal medya senaryolu video, Reels oyunculuğu ve tanıtım çekimleri için cast ve oyuncu havuzu.",
    "descriptionEn": "On-camera cast and actors for commercials, scripted social ads, brand films, and product storytelling shoots.",
    "seoTitleTr": "Cast ve Reklam Oyuncusu Bul | InfluNex",
    "seoTitleEn": "Book Cast & Commercial Talent | InfluNex",
    "seoDescriptionTr": "Reklam filmi, tanıtım videosu ve senaryolu Reels kampanyaları için cast ve reklam oyuncularıyla doğrudan çalışın. Ajans aidatı olmadan hızlı teklif alın.",
    "seoDescriptionEn": "Work directly with cast and commercial actors for ad films, scripted Reels, and brand storytelling shoots. Request quotes fast with zero monthly agency fees."
  }
};

export const INITIAL_CATEGORIES: CategoryRecord[] = INITIAL_CATEGORY_OPTIONS.map(
  (opt) => {
    const seo = CATEGORY_SEO_COPY[opt.id]!;
    return {
      id: opt.id,
      tenantId: INFLUNEX_TENANT_ID,
      slugTr: opt.slugTr,
      slugEn: opt.slugEn,
      nameTr: opt.nameTr,
      nameEn: opt.nameEn,
      descriptionTr: seo.descriptionTr,
      descriptionEn: seo.descriptionEn,
      seoTitleTr: seo.seoTitleTr,
      seoTitleEn: seo.seoTitleEn,
      seoDescriptionTr: seo.seoDescriptionTr,
      seoDescriptionEn: seo.seoDescriptionEn,
      iconName: opt.iconName,
      isActive: opt.isActive,
    };
  }
);

export const MODEL_CAST_CATEGORY_SLUGS = [
  "model-ve-fotomodel",
  "marka-yuzu",
  "cast-ve-oyunculuk",
] as const;

const CITY_FOCUS_TR: Record<string, string> = {
  "istanbul": "moda, teknoloji, e-ticaret, gastronomi, kozmetik ve UGC reklam prodüksiyonu",
  "adana": "otomotiv, gastronomi, tarım, yerel işletmeler ve yaşam tarzı içerikleri",
  "ankara": "teknoloji, yazılım, eğitim, iş dünyası ve kurumsal marka iş birlikleri",
  "izmir": "seyahat, sağlıklı yaşam, moda, güzellik ve TikTok/UGC içerik üretimi",
  "mersin": "gastronomi, lojistik, turizm, tarım ve Akdeniz yaşam tarzı içerikleri",
  "antalya": "turizm, otel, seyahat, lüks yaşam ve çok dilli dijital içerik üretimi",
  "bursa": "otomotiv, tekstil, mobilya, ev dekorasyonu ve gastronomi içerikleri",
  "gaziantep": "gastronomi, sanayi, e-ticaret ve bölgesel ticaret içerik üretimi",
  "konya": "tarım teknolojileri, otomotiv yan sanayi, e-ticaret ve aile yaşamı",
  "kocaeli": "otomotiv, sanayi, teknoloji ve şehir yaşamı içerik üretimi",
  "kayseri": "mobilya, ev dekorasyonu, ticaret ve kış turizmi içerikleri",
  "eskisehir": "eğitim, gençlik kültürü, oyun, eğlence ve kafe/gastronomi içerikleri",
  "samsun": "sağlık, spor, e-ticaret ve Karadeniz bölgesel marka tanıtımları",
  "trabzon": "seyahat, yayla turizmi, gastronomi ve spor içerik üretimi",
  "diyarbakir": "kültür, gastronomi, yerel işletmeler ve bölgesel perakende",
  "mugla": "yatçılık, butik otel, seyahat, lüks yaşam ve yaz turizmi",
  "adiyaman": "kültür turizmi, yöresel gastronomi ve yerel işletme tanıtımları",
  "afyonkarahisar": "termal turizm, gastronomi, gıda ve dinlenme tesisleri tanıtımı",
  "agri": "doğa sporları, kış turizmi ve yerel ticaret içerikleri",
  "amasya": "kültür rotaları, tarım, gastronomi ve butik turizm",
  "artvin": "doğa, yayla turizmi, kampçılık ve organik gıda içerikleri",
  "aydin": "sahil turizmi, tarım, zeytinyağı/gıda ve yaşam tarzı",
  "balikesir": "Kuzey Ege turizmi, gıda, tarım ve yerel marka iş birlikleri",
  "bilecik": "üretim, kültür mirası ve yerel esnaf tanıtımları",
  "bingol": "organik bal/gıda, doğa ve yerel işletme içerikleri",
  "bitlis": "Van Gölü havzası kültür turizmi ve yöresel gastronomi",
  "bolu": "astronomi/aşçılık, doğa otelleri, kış turizmi ve seyahat",
  "burdur": "göller bölgesi doğa rotaları, tarım ve hayvancılık",
  "canakkale": "tarih ve kültür turizmi, Kuzey Ege rotaları ve gastronomi",
  "cankiri": "doğal ürünler, kültür ve yerel işletme tanıtımları",
  "corum": "gıda üretimi, tarih turizmi ve bölgesel KOBİ iş birlikleri",
  "denizli": "ev tekstili, moda, e-ticaret, termal turizm ve UGC üretimi",
  "edirne": "Trakya gastronomisi, kültür turizmi ve sınır ticareti",
  "elazig": "gastronomi, müzik, kültür ve yerel mağaza tanıtımları",
  "erzincan": "doğa sporları, kış turizmi ve yöresel gıda ürünleri",
  "erzurum": "kış sporları, kayak turizmi, gastronomi ve üniversite gençliği",
  "giresun": "fındık/tarım, yayla rotaları ve Karadeniz yaşam tarzı",
  "gumushane": "doğa turizmi, yöresel gıda ve yerel işletmeler",
  "hakkari": "dağcılık, doğa fotoğrafçılığı ve yerel kültür içerikleri",
  "hatay": "UNESCO tescilli gastronomi, yöresel lezzetler ve ticaret",
  "isparta": "kozmetik, gül/lavanta ürünleri, doğal bakım ve turizm",
  "kars": "Doğu Ekspresi kış turizmi, kültür, fotoğrafçılık ve gastronomi",
  "kastamonu": "kültür, doğa kanyonları ve yöresel mutfak tanıtımları",
  "kirklareli": "doğa kampları, bağ rotaları ve Trakya gastronomisi",
  "kirsehir": "müzik, kültür ve yerel işletme tanıtımları",
  "kutahya": "seramik, ev dekorasyonu, el sanatları ve termal turizm",
  "malatya": "tarım, gıda ihracatı, gastronomi ve yerel perakende",
  "manisa": "elektronik sanayi, tarım, gıda ve e-ticaret iş birlikleri",
  "kahramanmaras": "gastronomi, dondurma/gıda, tekstil ve mutfak gereçleri",
  "mardin": "kültür ve inanç turizmi, butik oteller, fotoğrafçılık ve gastronomi",
  "mus": "tarım, doğa ve bölgesel işletme tanıtımları",
  "nevsehir": "Kapadokya seyahat, balon/otel turizmi ve global içerik üretimi",
  "nigde": "tarım, doğa dağcılık rotaları ve yerel ticaret",
  "ordu": "yayla turizmi, gastronomi, tarım ve Karadeniz yaşam tarzı",
  "rize": "çay/gıda, yayla ve doğa turizmi, ekstrem sporlar",
  "sakarya": "otomotiv, doğa kaçamakları (Sapanca), bungalov turizmi ve gastronomi",
  "siirt": "yöresel gastronomi, doğal ürünler ve yerel işletmeler",
  "sinop": "sahil turizmi, deniz kültürü ve doğa gezileri",
  "sivas": "kültür, termal turizm, tarım ve bölgesel ticaret",
  "tekirdag": "sanayi, lojistik, gastronomi ve Marmara sahil rotaları",
  "tokat": "yöresel mutfak, tarım ve el sanatları içerikleri",
  "tunceli": "Munzur doğa sporları, rafting, kamp ve organik gıda",
  "sanliurfa": "Göbeklitepe tarih turizmi, gastronomi, müzik ve tarım",
  "usak": "tekstil, geri dönüşüm, deri ve e-ticaret üretimi",
  "van": "Van kahvaltısı/gastronomi, kültür turizmi ve sınır alışverişi",
  "yozgat": "tarım, termal kaynaklar ve yerel işletme tanıtımları",
  "zonguldak": "Batı Karadeniz kıyı rotaları, enerji ve yerel perakende",
  "aksaray": "Ihlara Vadisi turizmi, otomotiv ve tarım işletmeleri",
  "bayburt": "kültür müzeciliği, doğa ve yöresel ürünler",
  "karaman": "bisküvi/gıda sanayi, tarım ve yerel ticaret",
  "kirikkale": "sanayi, ulaşım aksı işletmeleri ve yerel mağazalar",
  "batman": "Hasankeyf kültür turizmi, gastronomi ve gençlik içerikleri",
  "sirnak": "sınır ticareti, kültür ve yerel işletme tanıtımları",
  "bartin": "Amasra sahil turizmi, balık/gastronomi ve hafta sonu gezileri",
  "ardahan": "Çıldır Gölü kış turizmi, doğal süt/bal ürünleri ve doğa",
  "igdir": "mikroklima tarım ürünleri, doğa ve sınır ticareti",
  "yalova": "termal oteller, doğa, süs bitkileri ve hafta sonu turizmi",
  "karabuk": "Safranbolu UNESCO kültür turizmi, konaklama ve gastronomi",
  "kilis": "zeytinyağı, yöresel mutfak ve sınır ticareti",
  "osmaniye": "yer fıstığı/tarım, Çukurova sanayi ve yerel işletmeler",
  "duzce": "doğa şelaleleri, rafting, kampçılık ve yerel ticaret"
};

export const INITIAL_CITIES: CityRecord[] = INITIAL_CITY_OPTIONS.map((p) => {
  const focusTr = CITY_FOCUS_TR[p.slug] || "";
  return {
    id: `city_${p.slug}`,
    tenantId: INFLUNEX_TENANT_ID,
    plateCode: p.plateCode,
    slug: p.slug,
    nameTr: p.nameTr,
    nameEn: p.nameEn,
    countryCode: "TR",
    regionTr: p.regionTr,
    descriptionTr: `${p.nameTr} (${p.regionTr} Bölgesi, ${String(p.plateCode).padStart(2, "0")} plaka) merkezli ${focusTr} alanlarında markalar için Instagram Reels, TikTok, YouTube ve UGC içerik üreten doğrulanmış influencer'lar.`,
    descriptionEn: `Verified Instagram, TikTok, YouTube influencers and UGC creators in ${p.nameEn} (${p.regionTr} Region, Türkiye) specializing in ${focusTr}.`,
  };
});

export const FEATURED_CITIES: CityRecord[] = INITIAL_CITIES.slice(0, 16);

export const SERVICE_TEMPLATES: ServiceTemplateDefinition[] = [
  {
    slug: "instagram-story",
    slugEn: "instagram-story",
    nameTr: "Instagram Story",
    nameEn: "Instagram Story",
    platform: "INSTAGRAM",
    isUgc: false,
    defaultDeliveryDays: 2,
    defaultRevisions: 1,
    descriptionTr: "24 saat yayında kalan, link/etiket ve #reklam bildirimi içeren dikey hikâye paylaşımı.",
    descriptionEn: "24-hour vertical story post including link sticker, brand tag, and #ad disclosure.",
  },
  {
    slug: "instagram-reels",
    slugEn: "instagram-reels",
    nameTr: "Instagram Reels",
    nameEn: "Instagram Reels",
    platform: "INSTAGRAM",
    isUgc: false,
    defaultDeliveryDays: 4,
    defaultRevisions: 2,
    descriptionTr: "Senaryo, kurgu ve yüksek etkileşim odaklı 30-60 saniye dikey Instagram Reels reklam videosu.",
    descriptionEn: "30-60s high-engagement vertical Instagram Reels video with scripting and editing.",
  },
  {
    slug: "instagram-gonderisi",
    slugEn: "instagram-post",
    nameTr: "Instagram Gönderisi",
    nameEn: "Instagram Feed Post",
    platform: "INSTAGRAM",
    isUgc: false,
    defaultDeliveryDays: 3,
    defaultRevisions: 1,
    descriptionTr: "Tekli fotoğraf veya kaydırmalı (carousel) kalıcı profil gönderisi.",
    descriptionEn: "Single image or carousel permanent Instagram feed post.",
  },
  {
    slug: "tiktok-video",
    slugEn: "tiktok-video",
    nameTr: "TikTok Videosu",
    nameEn: "TikTok Video",
    platform: "TIKTOK",
    isUgc: false,
    defaultDeliveryDays: 4,
    defaultRevisions: 2,
    descriptionTr: "TikTok dinamiklerine uygun, doğal kurgu ve kanca (hook) odaklı sponsorlu dikey video.",
    descriptionEn: "Native hook-driven sponsored vertical TikTok video.",
  },
  {
    slug: "youtube-shorts",
    slugEn: "youtube-shorts",
    nameTr: "YouTube Shorts",
    nameEn: "YouTube Shorts",
    platform: "YOUTUBE",
    isUgc: false,
    defaultDeliveryDays: 4,
    defaultRevisions: 1,
    descriptionTr: "60 saniyeye kadar dikey YouTube Shorts ürün ve marka tanıtım videosu.",
    descriptionEn: "Up to 60-second vertical YouTube Shorts product showcase video.",
  },
  {
    slug: "youtube-urun-tanitimi",
    slugEn: "youtube-product-review",
    nameTr: "YouTube Ürün Tanıtımı",
    nameEn: "YouTube Product Review",
    platform: "YOUTUBE",
    isUgc: false,
    defaultDeliveryDays: 7,
    defaultRevisions: 2,
    descriptionTr: "YouTube videosu içerisinde 60-120 saniyelik entegre ürün inceleme ve açıklama linki.",
    descriptionEn: "60-120s integrated product segment inside a YouTube video with description link.",
  },
  {
    slug: "youtube-sponsorlu-icerik",
    slugEn: "youtube-dedicated-video",
    nameTr: "YouTube Sponsorlu İçerik",
    nameEn: "YouTube Dedicated Sponsored Video",
    platform: "YOUTUBE",
    isUgc: false,
    defaultDeliveryDays: 10,
    defaultRevisions: 2,
    descriptionTr: "Tamamı markanıza veya ürününüze ayrılmış detaylı YouTube inceleme videosu.",
    descriptionEn: "Full-length dedicated YouTube video focused entirely on your brand or product.",
  },
  {
    slug: "ugc-urun-videosu",
    slugEn: "ugc-product-video",
    nameTr: "UGC Ürün Videosu",
    nameEn: "UGC Product Video",
    platform: "UGC",
    isUgc: true,
    defaultDeliveryDays: 4,
    defaultRevisions: 2,
    descriptionTr: "Markanın kendi sosyal medya hesaplarında paylaşması için üretilen doğal ürün deneyim videosu.",
    descriptionEn: "Authentic product experience video delivered as raw/edited file for brand channels.",
  },
  {
    slug: "ugc-reklam-videosu",
    slugEn: "ugc-ad-video",
    nameTr: "UGC Reklam Videosu",
    nameEn: "UGC Paid Ad Creative",
    platform: "UGC",
    isUgc: true,
    defaultDeliveryDays: 5,
    defaultRevisions: 2,
    descriptionTr: "Meta, TikTok ve YouTube ücretli reklamlarında kullanılmak üzere kullanım haklarıyla teslim edilen UGC kreatif.",
    descriptionEn: "High-converting UGC video creative delivered with paid media advertising usage rights.",
  },
  {
    slug: "urun-fotografi",
    slugEn: "product-photography",
    nameTr: "Ürün Fotoğrafı",
    nameEn: "Creator Product Photography",
    platform: "UGC",
    isUgc: true,
    defaultDeliveryDays: 4,
    defaultRevisions: 1,
    descriptionTr: "E-ticaret ve sosyal medya kullanımı için konsept yaşam tarzı ürün fotoğrafları.",
    descriptionEn: "Lifestyle product photography set for e-commerce and social channels.",
  },
  {
    slug: "marka-elciligi",
    slugEn: "brand-ambassador",
    nameTr: "Marka Elçiliği",
    nameEn: "Brand Ambassadorship",
    platform: "INSTAGRAM",
    isUgc: false,
    defaultDeliveryDays: 14,
    defaultRevisions: 2,
    descriptionTr: "Çoklu içerik teslimatı ve kategori münhasırlığı içeren aylık marka iş birliği paketi.",
    descriptionEn: "Monthly brand collaboration package with multi-post deliverables and category exclusivity.",
  },
  {
    slug: "canli-yayin-tanitimi",
    slugEn: "livestream-promotion",
    nameTr: "Canlı Yayın Tanıtımı",
    nameEn: "Livestream Brand Mention & Demo",
    platform: "YOUTUBE",
    isUgc: false,
    defaultDeliveryDays: 5,
    defaultRevisions: 0,
    descriptionTr: "Canlı yayın sırasında gerçek zamanlı ürün gösterimi ve soru-cevap etkileşimi.",
    descriptionEn: "Live product demonstration and Q&A during an active creator stream.",
  },
];

export const PLATFORM_LABELS: Record<
  SupportedPlatform,
  { slug: string; nameTr: string; nameEn: string }
> = {
  INSTAGRAM: {
    slug: "instagram",
    nameTr: "Instagram",
    nameEn: "Instagram",
  },
  TIKTOK: {
    slug: "tiktok",
    nameTr: "TikTok",
    nameEn: "TikTok",
  },
  YOUTUBE: {
    slug: "youtube",
    nameTr: "YouTube",
    nameEn: "YouTube",
  },
  UGC: {
    slug: "ugc",
    nameTr: "UGC İçerik Üretimi",
    nameEn: "UGC Creators",
  },
};
