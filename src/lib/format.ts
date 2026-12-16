import type { OrderStage } from '../types.ts';

export const ORDER_STAGE_STEPS: OrderStage[] = [
  'Placed',
  'Confirmed',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export const CATEGORY_SHORT_LABELS: Record<string, string> = {
  Smartphones: 'Smartphones',
  'Laptops & Ultrabooks': 'Laptops',
  'Desktops & Monitors': 'Desktops & Monitors',
  'Smart TVs': 'Smart TVs',
  'Projectors & Cinema': 'Projectors',
  'Headphones & Earbuds': 'Headphones',
  'Speakers & Soundbars': 'Speakers',
  'Smartwatches & Fitness': 'Smartwatches',
  'Cameras & Lenses': 'Cameras',
  'Drones & Action Cams': 'Drones & Action',
  Tablets: 'Tablets',
  'E-Readers & Paper Tabs': 'E-Readers',
  'Gaming Consoles': 'Consoles',
  'Gaming Gear & VR': 'Gaming & VR',
  'Home Appliances': 'Home Appliances',
  'Vacuums & Air Care': 'Vacuums & Air',
  'Kitchen Tech': 'Kitchen Tech',
  'Coffee & Mixers': 'Coffee & Mixers',
  'Smart Home & Wi-Fi': 'Smart Home',
  'Storage, Power & Peripherals': 'Storage & Power',
};

export function formatMoney(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
