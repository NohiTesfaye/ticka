export type Role = 'ATTENDEE' | 'ORGANIZER' | 'ADMIN';

export interface User {
  id: string; name: string; email: string; role: Role; isActive: boolean;
  organizerStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
}
export interface TicketType {
  id: string; eventId: string; name: string; priceEtb: number; quantityTotal: number; quantitySold: number; saleEndsAt: string | null;
}
export interface EventItem {
  id: string; title: string; description: string; venue: string; city: string;
  startsAt: string; endsAt: string; imageUrl: string | null;
  status: 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'CANCELLED'; ticketTypes: TicketType[];
}
export interface Paged<T> { items: T[]; total: number; page: number; limit: number }
export interface OrderT {
  id: string; totalEtb: number; status: 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED'; createdAt: string;
  items: { id: string; quantity: number; ticketType: TicketType & { event: EventItem } }[];
  payments: { provider: 'MOCK' | 'CHAPA'; rawPayload: { checkoutUrl: string | null } | null }[];
}
export interface TicketT {
  id: string; qrToken: string; status: 'VALID' | 'USED' | 'CANCELLED'; event: EventItem;
  orderItem: { ticketType: TicketType };
}
