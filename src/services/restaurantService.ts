import { api, unwrap } from '@/api';
import type { Restaurant } from '@/api';

export type RestaurantDetails = Restaurant;
export const getRestaurant = async (): Promise<RestaurantDetails | null> => unwrap(await api.admin.getRestaurant());
export async function saveRestaurantDetails(details: RestaurantDetails): Promise<RestaurantDetails> {
  if (!details.name.trim()) throw new Error('Restaurant name is required.');
  if (!/^[A-Z]{3}$/.test(details.currency.trim().toUpperCase())) throw new Error('Currency must be a 3-letter code.');
  if (!details.timezone.trim()) throw new Error('Restaurant timezone is required.');
  const result = unwrap(await api.admin.updateRestaurant({
    name: details.name.trim(), description: details.description.trim(), phone: details.phone.trim(),
    email: details.email.trim().toLowerCase(), address: details.address.trim(), currency: details.currency.trim().toUpperCase(),
    timezone: details.timezone.trim(), delivery_fee: details.delivery_fee ?? 0, is_open: details.is_open, opening_hours: details.opening_hours,
    logo_url: details.logo_url ?? null,
  }));
  if (!result) throw new Error('Restaurant settings were not found.');
  return result;
}
