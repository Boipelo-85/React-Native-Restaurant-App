import type { OpeningHours } from '@/types/restaurant';

export const DEFAULT_RESTAURANT_INFO = {
  name: 'KataleEats',
  description: 'Kotas, fries, fried chicken and ice cream',
  currency: 'ZAR',
  delivery_fee: 15,
  opening_hours: {
    mon: { open: '10:00', close: '21:00' },
    tue: { open: '10:00', close: '21:00' },
    wed: { open: '10:00', close: '21:00' },
    thu: { open: '10:00', close: '21:00' },
    fri: { open: '10:00', close: '22:00' },
    sat: { open: '10:00', close: '22:00' },
    sun: { open: '12:00', close: '20:00' },
  } satisfies OpeningHours,
};
