import type { Brand } from "@/types";

export type OrderStatus =
  | "Pending WhatsApp"
  | "Contacted"
  | "Confirmed"
  | "Packing"
  | "Dispatched"
  | "Delivered"
  | "Cancelled"
  | "Expired";

export interface OrderItem {
  productSlug: string;
  name: string;
  quantity: number;
  price: number; // unit price
  size?: string;
  color?: string;
}

export interface OrderAddress {
  /** The customer's full address, as they typed it. */
  street: string;
  country: string;
  /** The Upaya hub location chosen at checkout, passed on to Karmify for booking. */
  upayaAreaId?: number;
  upayaLocationId?: number;
  upayaAreaTitle?: string;
  upayaHub?: string;
  /** Where the customer came from (UTM tags / referring site), for seeing which orders an ad brought in. */
  source?: { source: string; medium?: string; campaign?: string; content?: string; landing?: string; at?: string };
}

/** Payload the checkout form sends to /api/orders. */
export interface CreateOrderInput {
  brand: Brand;
  customerName: string;
  whatsappNumber: string;
  email?: string;
  address: OrderAddress;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  total: number;
  deliveryMethod?: string;
  paymentMethod?: string;
}

/** A persisted order (what /api/orders returns). */
export interface Order extends CreateOrderInput {
  orderId: string;
  status: OrderStatus;
  createdAt: string; // ISO timestamp
}
