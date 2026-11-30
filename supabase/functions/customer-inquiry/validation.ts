export type Inquiry = {
  pilotId: string;
  token: string;
  name: string;
  email: string;
  phone: string;
  message: string;
};

export function matchesVerifiedHostname(value: unknown, hostname: string): boolean {
  if (!value || typeof value !== 'object') return false;
  const result = value as Record<string, unknown>;
  return result.success === true && result.hostname === hostname;
}

export function parseInquiry(value: unknown): Inquiry | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  if (typeof input.pilotId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.pilotId)) return null;
  if (typeof input.token !== 'string' || !input.token.trim() || input.token.length > 4096) return null;
  if (typeof input.name !== 'string' || typeof input.email !== 'string' || typeof input.phone !== 'string' || typeof input.message !== 'string') return null;
  const name = input.name.trim();
  const email = input.email.trim();
  const phone = input.phone.trim();
  const message = input.message.trim();
  if (name.length > 100 || email.length > 254 || phone.length > 30 || !message || message.length > 2000) return null;
  if (!email && !phone) return null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (phone && !/^\+?[\d\s\-()]{7,30}$/.test(phone)) return null;
  return { pilotId: input.pilotId, token: input.token, name, email, phone, message };
}
