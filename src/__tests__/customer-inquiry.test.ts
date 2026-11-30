import { describe, expect, it, vi } from 'vitest';
import { matchesVerifiedHostname, parseInquiry } from '../../supabase/functions/customer-inquiry/validation';
import { handleInquiry } from '../../supabase/functions/customer-inquiry/handler';

const inquiry = {
  pilotId: '4c311a3d-5b58-4c28-a7a2-398eddd44524',
  token: 'test-token',
  name: ' Jane ',
  email: ' jane@example.com ',
  phone: '',
  message: ' Please call me. ',
};

describe('customer inquiry validation', () => {
  it('accepts and trims a message with contact information', () => {
    expect(parseInquiry(inquiry)).toMatchObject({
      name: 'Jane', email: 'jane@example.com', message: 'Please call me.',
    });

    expect(parseInquiry({ ...inquiry, email: '', phone: '(202) 555-0142' })).not.toBeNull();
  });

  describe('customer inquiry handler', () => {
    const request = () => new Request('https://example.test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inquiry),
    });
    const dependencies = () => ({
      consumeIpRateLimit: vi.fn().mockResolvedValue(true),
      consumePilotRateLimit: vi.fn().mockResolvedValue(true),
      getPilot: vi.fn().mockResolvedValue({ hostname: 'a.example.com' }),
      verify: vi.fn().mockResolvedValue({ success: true, hostname: 'a.example.com' }),
      save: vi.fn().mockResolvedValue(undefined),
    });

    it('saves only after verification for the enabled pilot hostname', async () => {
      const deps = dependencies();
      expect((await handleInquiry(request(), deps)).status).toBe(200);
      expect(deps.save).toHaveBeenCalledWith(
        expect.objectContaining({ pilotId: inquiry.pilotId, email: 'jane@example.com' }),
        'a.example.com',
      );
    });

    it('does not save for disabled pilots, wrong hostnames, or rate limits', async () => {
      const deps = dependencies();
      deps.getPilot.mockResolvedValueOnce(null);
      expect((await handleInquiry(request(), deps)).status).toBe(404);
      expect(deps.consumePilotRateLimit).not.toHaveBeenCalled();
      deps.verify.mockResolvedValueOnce({ success: true, hostname: 'b.example.com' });
      expect((await handleInquiry(request(), deps)).status).toBe(403);
      deps.consumeIpRateLimit.mockResolvedValueOnce(false);
      expect((await handleInquiry(request(), deps)).status).toBe(429);
      deps.consumePilotRateLimit.mockResolvedValueOnce(false);
      expect((await handleInquiry(request(), deps)).status).toBe(429);
      expect(deps.save).not.toHaveBeenCalled();
    });

    it('reports a save failure instead of confirming the inquiry', async () => {
      const deps = dependencies();
      deps.save.mockRejectedValueOnce(new Error('database unavailable'));
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        const response = await handleInquiry(request(), deps);
        expect(response.status).toBe(503);
        expect(await response.json()).toHaveProperty('error');
      } finally {
        log.mockRestore();
      }
    });

    it('rejects oversized requests before invoking any service', async () => {
      const deps = dependencies();
      const response = await handleInquiry(new Request('https://example.test', {
        method: 'POST',
        body: JSON.stringify({ ...inquiry, message: 'x'.repeat(17000) }),
      }), deps);
      expect(response.status).toBe(413);
      expect(deps.consumeIpRateLimit).not.toHaveBeenCalled();
    });
  });

  it('rejects missing contact information, invalid values, and oversized messages', () => {
    expect(parseInquiry({ ...inquiry, email: '', phone: '' })).toBeNull();
    expect(parseInquiry({ ...inquiry, email: 'invalid' })).toBeNull();
    expect(parseInquiry({ ...inquiry, pilotId: 'not-a-uuid' })).toBeNull();
    expect(parseInquiry({ ...inquiry, token: '' })).toBeNull();
    expect(parseInquiry({ ...inquiry, message: 'x'.repeat(2001) })).toBeNull();
  });

  it('accepts verification only for the enabled pilot hostname', () => {
    expect(matchesVerifiedHostname({ success: true, hostname: 'a.example.com' }, 'a.example.com')).toBe(true);
    expect(matchesVerifiedHostname({ success: true, hostname: 'b.example.com' }, 'a.example.com')).toBe(false);
    expect(matchesVerifiedHostname({ success: false, hostname: 'a.example.com' }, 'a.example.com')).toBe(false);
    expect(matchesVerifiedHostname(null, 'a.example.com')).toBe(false);
  });
});
