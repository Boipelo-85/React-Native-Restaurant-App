import { api, unwrap } from '@/api';

export type PaystackCheckout = { authorization_url: string; access_code: string; reference: string; amount: number; currency: string };
export const initializePaystackPayment = async (orderId: string): Promise<PaystackCheckout> => unwrap(await api.user.initializePayment(orderId));
export const verifyPaystackPayment = async (reference: string): Promise<{ reference: string; status: string }> => unwrap(await api.user.verifyPayment(reference));
