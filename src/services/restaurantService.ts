import { supabaseClient } from './supabaseClient';

export type RestaurantDetails = {
  id?: string;
  name: string;
  description: string;
  phone: string;
  email: string;
  address: string;
  currency: string;
  timezone: string;
  is_open: boolean;
  opening_hours: Record<string, string>;
};

function client() {
  if (!supabaseClient) throw new Error('Supabase is not configured.');
  return supabaseClient;
}

/** GET /rest/v1/restaurants?select=*&limit=1 — RLS permits this to admins and open public profiles. */
export async function getRestaurant(): Promise<RestaurantDetails | null> {
  const { data, error } = await client().from('restaurants').select('*').limit(1).maybeSingle();
  if (error) throw error;
  return data as RestaurantDetails | null;
}

/** POST/PATCH /rest/v1/restaurants?on_conflict=singleton — admin-only through RLS. */
export async function saveRestaurantDetails(details: RestaurantDetails): Promise<RestaurantDetails> {
  const values = {
    singleton: true,
    name: details.name.trim(),
    description: details.description.trim(),
    phone: details.phone.trim(),
    email: details.email.trim().toLowerCase(),
    address: details.address.trim(),
    currency: details.currency.trim().toUpperCase(),
    timezone: details.timezone.trim(),
    is_open: details.is_open,
    opening_hours: details.opening_hours,
  };
  if (!values.name) throw new Error('Restaurant name is required.');
  if (!/^[A-Z]{3}$/.test(values.currency)) throw new Error('Currency must be a 3-letter code.');
  if (!values.timezone) throw new Error('Restaurant timezone is required.');

  const { data, error } = await client().from('restaurants')
    .upsert(values, { onConflict: 'singleton' })
    .select('*')
    .single();
  if (error) throw error;
  return data as RestaurantDetails;
}
