export interface CafeDrink {
  id: string;
  name: string;
  description: string;
  price: number;
  kind: 'hot' | 'iced';
}

/** Legacy alias preserved for seamless imports across UI & engine */
export type StarbucksDrink = CafeDrink;

export const ADMIN_INITIAL_BALANCE = 10_000_000;

/** Authentic Tarihi Üsküdar Kahvecisi & Çay Ocağı menu */
export const CAFE_DRINKS: CafeDrink[] = [
  {
    id: 'ince-belli-cay',
    name: 'İnce Belli Semaver Çayı',
    description: 'Bakır semaverden taze demlenmiş Üsküdar çayı',
    price: 35,
    kind: 'hot',
  },
  {
    id: 'turk-kahvesi',
    name: 'Közde Türk Kahvesi',
    description: 'Bakır cezvede ağır közde, yanında gül lokumuyla',
    price: 80,
    kind: 'hot',
  },
  {
    id: 'tarcinli-salep',
    name: 'Tarçınlı Boğaz Salebi',
    description: 'Sıcak süt, hakiki salep ve taze tarçın serpmeli',
    price: 105,
    kind: 'hot',
  },
  {
    id: 'ihlamur-cayi',
    name: 'Ballı Sıcak Ihlamur',
    description: 'Limon dilimli, Boğaz esintisine birebir sıcak ıhlamur',
    price: 65,
    kind: 'hot',
  },
  {
    id: 'ev-limonata',
    name: 'Ev Yapımı Naneli Limonata',
    description: 'Buzlu, taze sıkılmış limon ve bahçe nanesi',
    price: 85,
    kind: 'iced',
  },
];

export const STARBUCKS_DRINKS = CAFE_DRINKS;

/** Kahveci Ustası world position inside Tarihi Üsküdar Kahvecisi & Çay Ocağı */
export const CASHIER_WORLD_POS = { x: 25.1, y: 0.16, z: 23.6 } as const;

/** Floor anchor in front of the Kahveci counter where the player interacts with E */
export const CASHIER_TRIGGER_POS = { x: 22.8, y: 0.16, z: 24.4 } as const;
