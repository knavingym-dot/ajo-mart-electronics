export type ProductShape =
  | 'phone'
  | 'laptop'
  | 'desktop'
  | 'tv'
  | 'projector'
  | 'headphones'
  | 'earbuds'
  | 'speaker'
  | 'soundbar'
  | 'watch'
  | 'band'
  | 'camera'
  | 'actioncam'
  | 'drone'
  | 'lens'
  | 'tablet'
  | 'ereader'
  | 'console'
  | 'handheld'
  | 'controller'
  | 'vrheadset'
  | 'peripherals'
  | 'ac'
  | 'fridge'
  | 'washer'
  | 'dishwasher'
  | 'purifier'
  | 'vacuum'
  | 'microwave'
  | 'airfryer'
  | 'espresso'
  | 'mixer'
  | 'kettle'
  | 'induction'
  | 'smartdisplay'
  | 'router'
  | 'smartlights'
  | 'monitor'
  | 'ssd'
  | 'powerbank'
  | 'charger'
  | 'keyboard'
  | 'mouse'
  | 'webcam';

export interface SeedProductInput {
  slug: string;
  modelNumber: string;
  title: string;
  brand: string;
  category: string;
  subCategory: string;
  description: string;
  mrpPriceCents: number;
  sellingPriceCents: number;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  stockQuantity: number;
  warrantyInfo: string;
  keySpecs: Record<string, string>;
  imageUrl: string;
  galleryImages: string[];
  featured: boolean;
  svgShape: ProductShape;
  primaryHex: string;
  accentHex: string;
}

const EXTRA_STUDIO_IMAGE_BY_SLUG: Record<string, string> = {
  'samsung-653l-smart-refrigerator': '/src/assets/images/prod_samsung_side_fridge_1797338543069.jpg',
  'bosch-8kg-front-load-washer': '/src/assets/images/prod_bosch_front_washer_1797338542741.jpg',
  'lg-15-ton-ai-dual-inverter-ac': '/src/assets/images/prod_lg_split_ac_1797338543583.jpg',
  'keychron-k2-pro-qmk-keyboard': '/src/assets/images/prod_keychron_keyboard_1797338543128.jpg',
  'dji-mini-4-pro-fly-more': '/src/assets/images/prod_dji_mini_4_pro_1797338542747.jpg',
};

export function mapToDepartment20(legacyCategory: string, shape: ProductShape): string {
  switch (legacyCategory) {
    case 'Smartphones':
      return 'Smartphones';
    case 'Laptops & Computers':
      return shape === 'desktop' ? 'Desktops & Monitors' : 'Laptops & Ultrabooks';
    case 'Smart TVs & Home Entertainment':
      return shape === 'projector' ? 'Projectors & Cinema' : 'Smart TVs';
    case 'Audio, Headphones & Speakers':
      return shape === 'speaker' || shape === 'soundbar'
        ? 'Speakers & Soundbars'
        : 'Headphones & Earbuds';
    case 'Smartwatches & Wearables':
      return 'Smartwatches & Fitness';
    case 'Cameras & Photography Gear':
      return shape === 'actioncam' || shape === 'drone'
        ? 'Drones & Action Cams'
        : 'Cameras & Lenses';
    case 'Tablets & E-Readers':
      return shape === 'ereader' ? 'E-Readers & Paper Tabs' : 'Tablets';
    case 'Gaming Consoles & Accessories':
      if (shape === 'headphones') return 'Headphones & Earbuds';
      if (shape === 'console' || shape === 'handheld') return 'Gaming Consoles';
      return 'Gaming Gear & VR';
    case 'Large Home Appliances':
      return shape === 'vacuum' || shape === 'purifier'
        ? 'Vacuums & Air Care'
        : 'Home Appliances';
    case 'Kitchen Electronics':
      return shape === 'espresso' || shape === 'mixer' ? 'Coffee & Mixers' : 'Kitchen Tech';
    case 'Smart Home & Networking':
      return shape === 'speaker' ? 'Speakers & Soundbars' : 'Smart Home & Wi-Fi';
    case 'Computer Peripherals & Power Accessories':
      return shape === 'monitor' ? 'Desktops & Monitors' : 'Storage, Power & Peripherals';
    default:
      return legacyCategory;
  }
}

export function makeProduct(
  item: Omit<SeedProductInput, 'discountPercent' | 'imageUrl' | 'galleryImages'> & {
    overrideImageUrl?: string;
  },
): SeedProductInput {
  const discountPercent = Math.max(
    0,
    Math.round(((item.mrpPriceCents - item.sellingPriceCents) / item.mrpPriceCents) * 100),
  );
  const primaryImage =
    EXTRA_STUDIO_IMAGE_BY_SLUG[item.slug] ||
    item.overrideImageUrl ||
    `/products/${item.slug}.jpg`;
  const department = mapToDepartment20(item.category, item.svgShape);

  return {
    ...item,
    category: department,
    discountPercent,
    imageUrl: primaryImage,
    galleryImages: [primaryImage],
  };
}

