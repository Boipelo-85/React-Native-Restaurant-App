import { apiRequest, jsonBody } from './apiClient';

export type PaystackCheckout = {
  authorization_url: string;
  access_code: string;
  reference: string;
  amount: number;
  currency: string;
};

export async function initializePaystackPayment(orderId: string): Promise<PaystackCheckout> {
  return apiRequest<PaystackCheckout>('/payments/paystack/initialize', {
    method: 'POST',
    body: jsonBody({ order_id: orderId }),
  });
}

export async function verifyPaystackPayment(reference: string): Promise<{ reference: string; status: string }> {
  return apiRequest('/payments/paystack/verify', {
    method: 'POST',
    body: jsonBody({ reference }),
  });
}
