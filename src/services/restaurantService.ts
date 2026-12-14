import { apiRequest, jsonBody } from './apiClient';

export type RestaurantDetails = {
  id?: number;
  name: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  currency: string;
  timezone: string;
  delivery_fee?: number;
  is_open: boolean;
  opening_hours: Record<string, string>;
};

export async function getRestaurant(): Promise<RestaurantDetails | null> {
  return apiRequest<RestaurantDetails | null>('/restaurant-info', {}, { auth: false });
}

export async function saveRestaurantDetails(details: RestaurantDetails): Promise<RestaurantDetails> {
  const values = {
    name: details.name.trim(),
    description: details.description.trim(),
    phone: details.phone.trim(),
    email: details.email.trim().toLowerCase(),
    address: details.address.trim(),
    currency: details.currency.trim().toUpperCase(),
    timezone: details.timezone.trim(),
    delivery_fee: details.delivery_fee ?? 0,
    is_open: details.is_open,
    opening_hours: details.opening_hours,
  };
  if (!values.name) throw new Error('Restaurant name is required.');
  if (!/^[A-Z]{3}$/.test(values.currency)) throw new Error('Currency must be a 3-letter code.');
  if (!values.timezone) throw new Error('Restaurant timezone is required.');
  return apiRequest<RestaurantDetails>('/restaurant-info', {
    method: 'PUT',
    body: jsonBody(values),
  });
}
