/**
 * Lightweight category and province option lists for client bundles.
 * Keeps long SEO descriptions and service templates strictly in catalog.ts.
 */

export interface CategoryOption {
  id: string;
  slugTr: string;
  slugEn: string;
  nameTr: string;
  nameEn: string;
  iconName: string;
  isActive: boolean;
}

export interface CityOption {
  id: string;
  plateCode: number;
  slug: string;
  nameTr: string;
  nameEn: string;
  regionTr: string;
}

export const TURKIYE_REGIONS = [
  "Marmara",
  "Ege",
  "Akdeniz",
  "İç Anadolu",
  "Karadeniz",
  "Doğu Anadolu",
  "Güneydoğu Anadolu"
] as const;

export const INITIAL_CATEGORY_OPTIONS: readonly CategoryOption[] = [
  {
    "id": "cat_otomotiv",
    "slugTr": "otomotiv",
    "slugEn": "automotive",
    "nameTr": "Otomotiv",
    "nameEn": "Automotive",
    "iconName": "Car",
    "isActive": true
  },
  {
    "id": "cat_moda",
    "slugTr": "moda",
    "slugEn": "fashion",
    "nameTr": "Moda",
    "nameEn": "Fashion",
    "iconName": "Sparkles",
    "isActive": true
  },
  {
    "id": "cat_guzellik",
    "slugTr": "guzellik",
    "slugEn": "beauty",
    "nameTr": "Güzellik",
    "nameEn": "Beauty",
    "iconName": "Heart",
    "isActive": true
  },
  {
    "id": "cat_kozmetik",
    "slugTr": "kozmetik",
    "slugEn": "cosmetics",
    "nameTr": "Kozmetik",
    "nameEn": "Cosmetics",
    "iconName": "Palette",
    "isActive": true
  },
  {
    "id": "cat_teknoloji",
    "slugTr": "teknoloji",
    "slugEn": "technology",
    "nameTr": "Teknoloji",
    "nameEn": "Technology",
    "iconName": "Cpu",
    "isActive": true
  },
  {
    "id": "cat_oyun",
    "slugTr": "oyun",
    "slugEn": "gaming",
    "nameTr": "Oyun",
    "nameEn": "Gaming",
    "iconName": "Gamepad2",
    "isActive": true
  },
  {
    "id": "cat_seyahat",
    "slugTr": "seyahat",
    "slugEn": "travel",
    "nameTr": "Seyahat",
    "nameEn": "Travel",
    "iconName": "Plane",
    "isActive": true
  },
  {
    "id": "cat_yemek",
    "slugTr": "yemek-ve-gastronomi",
    "slugEn": "food-and-gastronomy",
    "nameTr": "Yemek ve Gastronomi",
    "nameEn": "Food & Gastronomy",
    "iconName": "Utensils",
    "isActive": true
  },
  {
    "id": "cat_saglikli_yasam",
    "slugTr": "saglikli-yasam",
    "slugEn": "wellness",
    "nameTr": "Sağlıklı Yaşam",
    "nameEn": "Wellness & Healthy Living",
    "iconName": "Leaf",
    "isActive": true
  },
  {
    "id": "cat_spor",
    "slugTr": "spor-ve-fitness",
    "slugEn": "sports-and-fitness",
    "nameTr": "Spor ve Fitness",
    "nameEn": "Sports & Fitness",
    "iconName": "Dumbbell",
    "isActive": true
  },
  {
    "id": "cat_ev_dekorasyon",
    "slugTr": "ev-ve-dekorasyon",
    "slugEn": "home-and-decor",
    "nameTr": "Ev ve Dekorasyon",
    "nameEn": "Home & Decor",
    "iconName": "Home",
    "isActive": true
  },
  {
    "id": "cat_anne_cocuk",
    "slugTr": "anne-ve-cocuk",
    "slugEn": "mom-and-kids",
    "nameTr": "Anne ve Çocuk",
    "nameEn": "Mom & Kids",
    "iconName": "Baby",
    "isActive": true
  },
  {
    "id": "cat_egitim",
    "slugTr": "egitim",
    "slugEn": "education",
    "nameTr": "Eğitim",
    "nameEn": "Education",
    "iconName": "GraduationCap",
    "isActive": true
  },
  {
    "id": "cat_is_dunyasi",
    "slugTr": "is-dunyasi",
    "slugEn": "business",
    "nameTr": "İş Dünyası",
    "nameEn": "Business & B2B",
    "iconName": "Briefcase",
    "isActive": true
  },
  {
    "id": "cat_finans",
    "slugTr": "finans",
    "slugEn": "finance",
    "nameTr": "Finans",
    "nameEn": "Finance",
    "iconName": "TrendingUp",
    "isActive": true
  },
  {
    "id": "cat_gayrimenkul",
    "slugTr": "gayrimenkul",
    "slugEn": "real-estate",
    "nameTr": "Gayrimenkul",
    "nameEn": "Real Estate",
    "iconName": "Building2",
    "isActive": true
  },
  {
    "id": "cat_tarim_gida",
    "slugTr": "tarim-ve-gida",
    "slugEn": "agriculture-and-food",
    "nameTr": "Tarım ve Gıda",
    "nameEn": "Agriculture & Food Production",
    "iconName": "Sprout",
    "isActive": true
  },
  {
    "id": "cat_eticaret",
    "slugTr": "e-ticaret",
    "slugEn": "ecommerce",
    "nameTr": "E-Ticaret",
    "nameEn": "E-Commerce",
    "iconName": "ShoppingBag",
    "isActive": true
  },
  {
    "id": "cat_alisveris",
    "slugTr": "alisveris",
    "slugEn": "shopping",
    "nameTr": "Alışveriş",
    "nameEn": "Shopping & Hauls",
    "iconName": "ShoppingCart",
    "isActive": true
  },
  {
    "id": "cat_hayvanlar",
    "slugTr": "hayvanlar",
    "slugEn": "pets-and-animals",
    "nameTr": "Hayvanlar",
    "nameEn": "Pets & Animals",
    "iconName": "PawPrint",
    "isActive": true
  },
  {
    "id": "cat_eglence",
    "slugTr": "eglence",
    "slugEn": "entertainment",
    "nameTr": "Eğlence",
    "nameEn": "Entertainment",
    "iconName": "Smile",
    "isActive": true
  },
  {
    "id": "cat_muzik",
    "slugTr": "muzik",
    "slugEn": "music",
    "nameTr": "Müzik",
    "nameEn": "Music",
    "iconName": "Music",
    "isActive": true
  },
  {
    "id": "cat_luks_yasam",
    "slugTr": "luks-yasam",
    "slugEn": "luxury-lifestyle",
    "nameTr": "Lüks Yaşam",
    "nameEn": "Luxury Lifestyle",
    "iconName": "Crown",
    "isActive": true
  },
  {
    "id": "cat_yerel_isletmeler",
    "slugTr": "yerel-isletmeler",
    "slugEn": "local-businesses",
    "nameTr": "Yerel İşletmeler",
    "nameEn": "Local Businesses",
    "iconName": "MapPin",
    "isActive": true
  },
  {
    "id": "cat_ugc",
    "slugTr": "ugc-icerik-uretimi",
    "slugEn": "ugc-content-creation",
    "nameTr": "UGC İçerik Üretimi",
    "nameEn": "UGC Content Creation",
    "iconName": "Video",
    "isActive": true
  },
  {
    "id": "cat_giyim",
    "slugTr": "giyim",
    "slugEn": "apparel",
    "nameTr": "Giyim",
    "nameEn": "Apparel & Clothing",
    "iconName": "Shirt",
    "isActive": true
  },
  {
    "id": "cat_elektronik",
    "slugTr": "elektronik",
    "slugEn": "electronics",
    "nameTr": "Elektronik",
    "nameEn": "Electronics",
    "iconName": "Smartphone",
    "isActive": true
  },
  {
    "id": "cat_cocuk",
    "slugTr": "cocuk",
    "slugEn": "kids",
    "nameTr": "Çocuk",
    "nameEn": "Kids & Youth",
    "iconName": "Blocks",
    "isActive": true
  },
  {
    "id": "cat_muhasebe",
    "slugTr": "muhasebe",
    "slugEn": "accounting",
    "nameTr": "Muhasebe",
    "nameEn": "Accounting & Tax",
    "iconName": "Calculator",
    "isActive": true
  },
  {
    "id": "cat_ayakkabi_canta",
    "slugTr": "ayakkabi-ve-canta",
    "slugEn": "shoes-and-bags",
    "nameTr": "Ayakkabı ve Çanta",
    "nameEn": "Shoes & Bags",
    "iconName": "Footprints",
    "isActive": true
  },
  {
    "id": "cat_taki_aksesuar",
    "slugTr": "taki-ve-aksesuar",
    "slugEn": "jewelry-and-accessories",
    "nameTr": "Takı ve Aksesuar",
    "nameEn": "Jewelry & Accessories",
    "iconName": "Gem",
    "isActive": true
  },
  {
    "id": "cat_gelinlik_davet",
    "slugTr": "gelinlik-ve-davet",
    "slugEn": "bridal-and-events",
    "nameTr": "Gelinlik ve Davet",
    "nameEn": "Bridal & Events",
    "iconName": "Sparkle",
    "isActive": true
  },
  {
    "id": "cat_saglik_klinik",
    "slugTr": "saglik-ve-klinik",
    "slugEn": "health-and-clinics",
    "nameTr": "Sağlık ve Klinik",
    "nameEn": "Health & Clinics",
    "iconName": "Stethoscope",
    "isActive": true
  },
  {
    "id": "cat_dis_estetik",
    "slugTr": "dis-ve-estetik",
    "slugEn": "dental-and-aesthetics",
    "nameTr": "Diş ve Estetik",
    "nameEn": "Dental & Aesthetics",
    "iconName": "SmilePlus",
    "isActive": true
  },
  {
    "id": "cat_mobilya",
    "slugTr": "mobilya",
    "slugEn": "furniture",
    "nameTr": "Mobilya",
    "nameEn": "Furniture",
    "iconName": "Armchair",
    "isActive": true
  },
  {
    "id": "cat_beyaz_esya",
    "slugTr": "beyaz-esya",
    "slugEn": "home-appliances",
    "nameTr": "Beyaz Eşya",
    "nameEn": "Home Appliances",
    "iconName": "Refrigerator",
    "isActive": true
  },
  {
    "id": "cat_kafe_restoran",
    "slugTr": "kafe-ve-restoran",
    "slugEn": "cafes-and-restaurants",
    "nameTr": "Kafe ve Restoran",
    "nameEn": "Cafes & Restaurants",
    "iconName": "UtensilsCrossed",
    "isActive": true
  },
  {
    "id": "cat_otel_turizm",
    "slugTr": "otel-ve-turizm",
    "slugEn": "hotels-and-tourism",
    "nameTr": "Otel ve Turizm",
    "nameEn": "Hotels & Tourism",
    "iconName": "Hotel",
    "isActive": true
  },
  {
    "id": "cat_yazilim_saas",
    "slugTr": "yazilim-ve-saas",
    "slugEn": "software-and-saas",
    "nameTr": "Yazılım ve SaaS",
    "nameEn": "Software & SaaS",
    "iconName": "Code2",
    "isActive": true
  },
  {
    "id": "cat_hukuk_danismanlik",
    "slugTr": "hukuk-ve-danismanlik",
    "slugEn": "legal-and-consulting",
    "nameTr": "Hukuk ve Danışmanlık",
    "nameEn": "Legal & Consulting",
    "iconName": "Scale",
    "isActive": true
  },
  {
    "id": "cat_sigorta",
    "slugTr": "sigorta",
    "slugEn": "insurance",
    "nameTr": "Sigorta",
    "nameEn": "Insurance",
    "iconName": "ShieldCheck",
    "isActive": true
  },
  {
    "id": "cat_oyuncak",
    "slugTr": "oyuncak",
    "slugEn": "toys",
    "nameTr": "Oyuncak",
    "nameEn": "Toys & Play",
    "iconName": "Puzzle",
    "isActive": true
  },
  {
    "id": "cat_kitap_kirtasiye",
    "slugTr": "kitap-ve-kirtasiye",
    "slugEn": "books-and-stationery",
    "nameTr": "Kitap ve Kırtasiye",
    "nameEn": "Books & Stationery",
    "iconName": "BookOpen",
    "isActive": true
  },
  {
    "id": "cat_temizlik_ev_bakimi",
    "slugTr": "temizlik-ve-ev-bakimi",
    "slugEn": "cleaning-and-home-care",
    "nameTr": "Temizlik ve Ev Bakımı",
    "nameEn": "Cleaning & Home Care",
    "iconName": "SprayCan",
    "isActive": true
  },
  {
    "id": "cat_kahve_icecek",
    "slugTr": "kahve-ve-icecek",
    "slugEn": "coffee-and-beverages",
    "nameTr": "Kahve ve İçecek",
    "nameEn": "Coffee & Beverages",
    "iconName": "Coffee",
    "isActive": true
  },
  {
    "id": "cat_pet_veteriner",
    "slugTr": "pet-ve-veteriner",
    "slugEn": "pet-and-vet",
    "nameTr": "Pet ve Veteriner",
    "nameEn": "Pet Care & Vet",
    "iconName": "HeartHandshake",
    "isActive": true
  },
  {
    "id": "cat_model_fotomodel",
    "slugTr": "model-ve-fotomodel",
    "slugEn": "models-and-photo-models",
    "nameTr": "Model & Fotomodel",
    "nameEn": "Models & Photo Models",
    "iconName": "Camera",
    "isActive": true
  },
  {
    "id": "cat_marka_yuzu",
    "slugTr": "marka-yuzu",
    "slugEn": "brand-face",
    "nameTr": "Marka Yüzü & Reklam",
    "nameEn": "Brand Face & Spokesperson",
    "iconName": "Sparkles",
    "isActive": true
  },
  {
    "id": "cat_cast_oyunculuk",
    "slugTr": "cast-ve-oyunculuk",
    "slugEn": "cast-and-acting",
    "nameTr": "Cast & Oyunculuk",
    "nameEn": "Cast & Acting",
    "iconName": "Clapperboard",
    "isActive": true
  }
];

export const INITIAL_CITY_OPTIONS: readonly CityOption[] = [
  {
    "id": "city_istanbul",
    "plateCode": 34,
    "slug": "istanbul",
    "nameTr": "İstanbul",
    "nameEn": "Istanbul",
    "regionTr": "Marmara"
  },
  {
    "id": "city_adana",
    "plateCode": 1,
    "slug": "adana",
    "nameTr": "Adana",
    "nameEn": "Adana",
    "regionTr": "Akdeniz"
  },
  {
    "id": "city_ankara",
    "plateCode": 6,
    "slug": "ankara",
    "nameTr": "Ankara",
    "nameEn": "Ankara",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_izmir",
    "plateCode": 35,
    "slug": "izmir",
    "nameTr": "İzmir",
    "nameEn": "Izmir",
    "regionTr": "Ege"
  },
  {
    "id": "city_mersin",
    "plateCode": 33,
    "slug": "mersin",
    "nameTr": "Mersin",
    "nameEn": "Mersin",
    "regionTr": "Akdeniz"
  },
  {
    "id": "city_antalya",
    "plateCode": 7,
    "slug": "antalya",
    "nameTr": "Antalya",
    "nameEn": "Antalya",
    "regionTr": "Akdeniz"
  },
  {
    "id": "city_bursa",
    "plateCode": 16,
    "slug": "bursa",
    "nameTr": "Bursa",
    "nameEn": "Bursa",
    "regionTr": "Marmara"
  },
  {
    "id": "city_gaziantep",
    "plateCode": 27,
    "slug": "gaziantep",
    "nameTr": "Gaziantep",
    "nameEn": "Gaziantep",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_konya",
    "plateCode": 42,
    "slug": "konya",
    "nameTr": "Konya",
    "nameEn": "Konya",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_kocaeli",
    "plateCode": 41,
    "slug": "kocaeli",
    "nameTr": "Kocaeli",
    "nameEn": "Kocaeli",
    "regionTr": "Marmara"
  },
  {
    "id": "city_kayseri",
    "plateCode": 38,
    "slug": "kayseri",
    "nameTr": "Kayseri",
    "nameEn": "Kayseri",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_eskisehir",
    "plateCode": 26,
    "slug": "eskisehir",
    "nameTr": "Eskişehir",
    "nameEn": "Eskisehir",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_samsun",
    "plateCode": 55,
    "slug": "samsun",
    "nameTr": "Samsun",
    "nameEn": "Samsun",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_trabzon",
    "plateCode": 61,
    "slug": "trabzon",
    "nameTr": "Trabzon",
    "nameEn": "Trabzon",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_diyarbakir",
    "plateCode": 21,
    "slug": "diyarbakir",
    "nameTr": "Diyarbakır",
    "nameEn": "Diyarbakir",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_mugla",
    "plateCode": 48,
    "slug": "mugla",
    "nameTr": "Muğla",
    "nameEn": "Mugla",
    "regionTr": "Ege"
  },
  {
    "id": "city_adiyaman",
    "plateCode": 2,
    "slug": "adiyaman",
    "nameTr": "Adıyaman",
    "nameEn": "Adiyaman",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_afyonkarahisar",
    "plateCode": 3,
    "slug": "afyonkarahisar",
    "nameTr": "Afyonkarahisar",
    "nameEn": "Afyonkarahisar",
    "regionTr": "Ege"
  },
  {
    "id": "city_agri",
    "plateCode": 4,
    "slug": "agri",
    "nameTr": "Ağrı",
    "nameEn": "Agri",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_amasya",
    "plateCode": 5,
    "slug": "amasya",
    "nameTr": "Amasya",
    "nameEn": "Amasya",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_artvin",
    "plateCode": 8,
    "slug": "artvin",
    "nameTr": "Artvin",
    "nameEn": "Artvin",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_aydin",
    "plateCode": 9,
    "slug": "aydin",
    "nameTr": "Aydın",
    "nameEn": "Aydin",
    "regionTr": "Ege"
  },
  {
    "id": "city_balikesir",
    "plateCode": 10,
    "slug": "balikesir",
    "nameTr": "Balıkesir",
    "nameEn": "Balikesir",
    "regionTr": "Marmara"
  },
  {
    "id": "city_bilecik",
    "plateCode": 11,
    "slug": "bilecik",
    "nameTr": "Bilecik",
    "nameEn": "Bilecik",
    "regionTr": "Marmara"
  },
  {
    "id": "city_bingol",
    "plateCode": 12,
    "slug": "bingol",
    "nameTr": "Bingöl",
    "nameEn": "Bingol",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_bitlis",
    "plateCode": 13,
    "slug": "bitlis",
    "nameTr": "Bitlis",
    "nameEn": "Bitlis",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_bolu",
    "plateCode": 14,
    "slug": "bolu",
    "nameTr": "Bolu",
    "nameEn": "Bolu",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_burdur",
    "plateCode": 15,
    "slug": "burdur",
    "nameTr": "Burdur",
    "nameEn": "Burdur",
    "regionTr": "Akdeniz"
  },
  {
    "id": "city_canakkale",
    "plateCode": 17,
    "slug": "canakkale",
    "nameTr": "Çanakkale",
    "nameEn": "Canakkale",
    "regionTr": "Marmara"
  },
  {
    "id": "city_cankiri",
    "plateCode": 18,
    "slug": "cankiri",
    "nameTr": "Çankırı",
    "nameEn": "Cankiri",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_corum",
    "plateCode": 19,
    "slug": "corum",
    "nameTr": "Çorum",
    "nameEn": "Corum",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_denizli",
    "plateCode": 20,
    "slug": "denizli",
    "nameTr": "Denizli",
    "nameEn": "Denizli",
    "regionTr": "Ege"
  },
  {
    "id": "city_edirne",
    "plateCode": 22,
    "slug": "edirne",
    "nameTr": "Edirne",
    "nameEn": "Edirne",
    "regionTr": "Marmara"
  },
  {
    "id": "city_elazig",
    "plateCode": 23,
    "slug": "elazig",
    "nameTr": "Elazığ",
    "nameEn": "Elazig",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_erzincan",
    "plateCode": 24,
    "slug": "erzincan",
    "nameTr": "Erzincan",
    "nameEn": "Erzincan",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_erzurum",
    "plateCode": 25,
    "slug": "erzurum",
    "nameTr": "Erzurum",
    "nameEn": "Erzurum",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_giresun",
    "plateCode": 28,
    "slug": "giresun",
    "nameTr": "Giresun",
    "nameEn": "Giresun",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_gumushane",
    "plateCode": 29,
    "slug": "gumushane",
    "nameTr": "Gümüşhane",
    "nameEn": "Gumushane",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_hakkari",
    "plateCode": 30,
    "slug": "hakkari",
    "nameTr": "Hakkâri",
    "nameEn": "Hakkari",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_hatay",
    "plateCode": 31,
    "slug": "hatay",
    "nameTr": "Hatay",
    "nameEn": "Hatay",
    "regionTr": "Akdeniz"
  },
  {
    "id": "city_isparta",
    "plateCode": 32,
    "slug": "isparta",
    "nameTr": "Isparta",
    "nameEn": "Isparta",
    "regionTr": "Akdeniz"
  },
  {
    "id": "city_kars",
    "plateCode": 36,
    "slug": "kars",
    "nameTr": "Kars",
    "nameEn": "Kars",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_kastamonu",
    "plateCode": 37,
    "slug": "kastamonu",
    "nameTr": "Kastamonu",
    "nameEn": "Kastamonu",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_kirklareli",
    "plateCode": 39,
    "slug": "kirklareli",
    "nameTr": "Kırklareli",
    "nameEn": "Kirklareli",
    "regionTr": "Marmara"
  },
  {
    "id": "city_kirsehir",
    "plateCode": 40,
    "slug": "kirsehir",
    "nameTr": "Kırşehir",
    "nameEn": "Kirsehir",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_kutahya",
    "plateCode": 43,
    "slug": "kutahya",
    "nameTr": "Kütahya",
    "nameEn": "Kutahya",
    "regionTr": "Ege"
  },
  {
    "id": "city_malatya",
    "plateCode": 44,
    "slug": "malatya",
    "nameTr": "Malatya",
    "nameEn": "Malatya",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_manisa",
    "plateCode": 45,
    "slug": "manisa",
    "nameTr": "Manisa",
    "nameEn": "Manisa",
    "regionTr": "Ege"
  },
  {
    "id": "city_kahramanmaras",
    "plateCode": 46,
    "slug": "kahramanmaras",
    "nameTr": "Kahramanmaraş",
    "nameEn": "Kahramanmaras",
    "regionTr": "Akdeniz"
  },
  {
    "id": "city_mardin",
    "plateCode": 47,
    "slug": "mardin",
    "nameTr": "Mardin",
    "nameEn": "Mardin",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_mus",
    "plateCode": 49,
    "slug": "mus",
    "nameTr": "Muş",
    "nameEn": "Mus",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_nevsehir",
    "plateCode": 50,
    "slug": "nevsehir",
    "nameTr": "Nevşehir",
    "nameEn": "Nevsehir",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_nigde",
    "plateCode": 51,
    "slug": "nigde",
    "nameTr": "Niğde",
    "nameEn": "Nigde",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_ordu",
    "plateCode": 52,
    "slug": "ordu",
    "nameTr": "Ordu",
    "nameEn": "Ordu",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_rize",
    "plateCode": 53,
    "slug": "rize",
    "nameTr": "Rize",
    "nameEn": "Rize",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_sakarya",
    "plateCode": 54,
    "slug": "sakarya",
    "nameTr": "Sakarya",
    "nameEn": "Sakarya",
    "regionTr": "Marmara"
  },
  {
    "id": "city_siirt",
    "plateCode": 56,
    "slug": "siirt",
    "nameTr": "Siirt",
    "nameEn": "Siirt",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_sinop",
    "plateCode": 57,
    "slug": "sinop",
    "nameTr": "Sinop",
    "nameEn": "Sinop",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_sivas",
    "plateCode": 58,
    "slug": "sivas",
    "nameTr": "Sivas",
    "nameEn": "Sivas",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_tekirdag",
    "plateCode": 59,
    "slug": "tekirdag",
    "nameTr": "Tekirdağ",
    "nameEn": "Tekirdag",
    "regionTr": "Marmara"
  },
  {
    "id": "city_tokat",
    "plateCode": 60,
    "slug": "tokat",
    "nameTr": "Tokat",
    "nameEn": "Tokat",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_tunceli",
    "plateCode": 62,
    "slug": "tunceli",
    "nameTr": "Tunceli",
    "nameEn": "Tunceli",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_sanliurfa",
    "plateCode": 63,
    "slug": "sanliurfa",
    "nameTr": "Şanlıurfa",
    "nameEn": "Sanliurfa",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_usak",
    "plateCode": 64,
    "slug": "usak",
    "nameTr": "Uşak",
    "nameEn": "Usak",
    "regionTr": "Ege"
  },
  {
    "id": "city_van",
    "plateCode": 65,
    "slug": "van",
    "nameTr": "Van",
    "nameEn": "Van",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_yozgat",
    "plateCode": 66,
    "slug": "yozgat",
    "nameTr": "Yozgat",
    "nameEn": "Yozgat",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_zonguldak",
    "plateCode": 67,
    "slug": "zonguldak",
    "nameTr": "Zonguldak",
    "nameEn": "Zonguldak",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_aksaray",
    "plateCode": 68,
    "slug": "aksaray",
    "nameTr": "Aksaray",
    "nameEn": "Aksaray",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_bayburt",
    "plateCode": 69,
    "slug": "bayburt",
    "nameTr": "Bayburt",
    "nameEn": "Bayburt",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_karaman",
    "plateCode": 70,
    "slug": "karaman",
    "nameTr": "Karaman",
    "nameEn": "Karaman",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_kirikkale",
    "plateCode": 71,
    "slug": "kirikkale",
    "nameTr": "Kırıkkale",
    "nameEn": "Kirikkale",
    "regionTr": "İç Anadolu"
  },
  {
    "id": "city_batman",
    "plateCode": 72,
    "slug": "batman",
    "nameTr": "Batman",
    "nameEn": "Batman",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_sirnak",
    "plateCode": 73,
    "slug": "sirnak",
    "nameTr": "Şırnak",
    "nameEn": "Sirnak",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_bartin",
    "plateCode": 74,
    "slug": "bartin",
    "nameTr": "Bartın",
    "nameEn": "Bartin",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_ardahan",
    "plateCode": 75,
    "slug": "ardahan",
    "nameTr": "Ardahan",
    "nameEn": "Ardahan",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_igdir",
    "plateCode": 76,
    "slug": "igdir",
    "nameTr": "Iğdır",
    "nameEn": "Igdir",
    "regionTr": "Doğu Anadolu"
  },
  {
    "id": "city_yalova",
    "plateCode": 77,
    "slug": "yalova",
    "nameTr": "Yalova",
    "nameEn": "Yalova",
    "regionTr": "Marmara"
  },
  {
    "id": "city_karabuk",
    "plateCode": 78,
    "slug": "karabuk",
    "nameTr": "Karabük",
    "nameEn": "Karabuk",
    "regionTr": "Karadeniz"
  },
  {
    "id": "city_kilis",
    "plateCode": 79,
    "slug": "kilis",
    "nameTr": "Kilis",
    "nameEn": "Kilis",
    "regionTr": "Güneydoğu Anadolu"
  },
  {
    "id": "city_osmaniye",
    "plateCode": 80,
    "slug": "osmaniye",
    "nameTr": "Osmaniye",
    "nameEn": "Osmaniye",
    "regionTr": "Akdeniz"
  },
  {
    "id": "city_duzce",
    "plateCode": 81,
    "slug": "duzce",
    "nameTr": "Düzce",
    "nameEn": "Duzce",
    "regionTr": "Karadeniz"
  }
];
