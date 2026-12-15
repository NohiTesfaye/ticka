import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProviderName } from '../entities/entities';

export interface InitiateInput {
  txRef: string; amount: number; email: string; name: string; orderId: string;
}
export type RawResponse = Record<string, unknown>;
export interface PaymentProvider {
  readonly name: ProviderName;
  initiate(i: InitiateInput): Promise<{ checkoutUrl?: string; raw?: RawResponse }>;
  verify(txRef: string): Promise<{ success: boolean; raw: RawResponse }>;
}

interface ChapaInitResponse { status?: string; data?: { checkout_url?: string } }
interface ChapaVerifyResponse { status?: string; data?: { status?: string } }
export const PAYMENT_PROVIDER = 'PAYMENT_PROVIDER';

@Injectable()
export class MockProvider implements PaymentProvider {
  readonly name = ProviderName.MOCK;
  async initiate() { return {}; }
  async verify() { return { success: true, raw: { mock: true } }; }
}

@Injectable()
export class ChapaProvider implements PaymentProvider {
  readonly name = ProviderName.CHAPA;
  private log = new Logger('Chapa');
  private base = 'https://api.chapa.co/v1';
  constructor(private cfg: ConfigService) {}

  private get headers() {
    return { Authorization: `Bearer ${this.cfg.getOrThrow('CHAPA_SECRET_KEY')}`, 'Content-Type': 'application/json' };
  }

  async initiate(i: InitiateInput) {
    const [first, ...rest] = i.name.split(' ');
    const res = await fetch(`${this.base}/transaction/initialize`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({
        amount: String(i.amount),
        currency: 'ETB',
        email: i.email,
        first_name: first,
        last_name: rest.join(' ') || first,
        tx_ref: i.txRef,
        callback_url: `${this.cfg.get('API_PUBLIC_URL', 'http://localhost:3001')}/api/payments/chapa/webhook`,
        return_url: `${this.cfg.get('WEB_URL', 'http://localhost:3000')}/dashboard/attendee/tickets`,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as ChapaInitResponse;
    if (!res.ok || data?.status !== 'success' || !data.data?.checkout_url) {
      this.log.error(`initialize failed: ${JSON.stringify(data)}`);
      throw new Error('Chapa initialize failed');
    }
    return { checkoutUrl: data.data.checkout_url, raw: data as RawResponse };
  }

  // Never trust the webhook body: ask Chapa directly whether this tx_ref is paid
  async verify(txRef: string) {
    const res = await fetch(`${this.base}/transaction/verify/${encodeURIComponent(txRef)}`, { headers: this.headers });
    const data = (await res.json().catch(() => ({}))) as ChapaVerifyResponse;
    return { success: res.ok && data?.status === 'success' && data?.data?.status === 'success', raw: data as RawResponse };
  }
}
