import { apiConnector } from "@/lib/apiConnector";
import { API_ROUTES } from "@/lib/apiRoutes";
import type { BottleSize } from "@/store/cart";

export interface SubmitOrderItem {
  slug: string;
  size: BottleSize;
  quantity: number;
}

export interface SubmitOrderInput {
  email: string;
  fullName: string;
  line1: string;
  line2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  latitude?: number;
  longitude?: number;
  savedAddressId: string;
  items: SubmitOrderItem[];
}

export interface OrderConfirmation {
  orderNumber: string;
  email: string;
  fullName: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  items: Array<{
    slug: string;
    name: string;
    size: string;
    quantity: number;
    unitPriceCents: number;
  }>;
}

export async function submitOrder(input: SubmitOrderInput): Promise<OrderConfirmation> {
  return apiConnector.post<OrderConfirmation>(API_ROUTES.orders.create, input);
}

export interface NewsletterResult {
  subscribed: boolean;
  alreadyRegistered: boolean;
}

export async function subscribeNewsletter(input: { email: string }): Promise<NewsletterResult> {
  return apiConnector.post<NewsletterResult>(API_ROUTES.newsletter, input);
}
