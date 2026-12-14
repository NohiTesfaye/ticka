import { randomUUID } from 'crypto';
import { signToken, verifyToken } from '../src/common/qr-token';

describe('qr token', () => {
  const secret = 'unit-test-secret';
  const t = randomUUID();
  const e = randomUUID();

  it('round-trips', () => {
    expect(verifyToken(signToken(t, e, secret), secret)).toEqual({ ticketId: t, eventId: e });
  });
  it('rejects a different secret', () => {
    expect(verifyToken(signToken(t, e, secret), 'nope')).toBeNull();
  });
  it('rejects an edited token', () => {
    const [, , sig] = signToken(t, e, secret).split('.');
    expect(verifyToken(`${t}.${randomUUID()}.${sig}`, secret)).toBeNull();
  });
});
