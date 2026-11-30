import { generateKeyPairSync } from 'node:crypto';
import type { Response } from 'express';
import { Workeasy360CompatibilityController } from './workeasy360-compatibility.controller';
import type { Workeasy360Settings } from './workeasy360.settings';

const pem = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

function settings(overrides: Partial<Record<string, unknown>> = {}): Workeasy360Settings {
  return {
    configured: true,
    productCode: 'easy_helpdesk',
    clientId: 'client-123',
    issuer: 'https://auth.workeasy360.test',
    redirectUri: 'https://help.example.test/api/auth/callback/workeasy360',
    postLogoutRedirectUri: 'https://help.example.test/login',
    origin: 'https://help.example.test',
    launchUrl: 'https://help.example.test/',
    keyId: 'helpdesk-key-1',
    privateKeyPem: () => pem,
    ...overrides,
  } as unknown as Workeasy360Settings;
}

function response() {
  const res = { statusCode: 0, body: undefined as unknown, headers: {} as Record<string, string> };
  const api = {
    set: (name: string, value: string) => ((res.headers[name] = value), api),
    status: (code: number) => ((res.statusCode = code), api),
    json: (body: unknown) => ((res.body = body), api),
  };
  return { res, api: api as unknown as Response };
}

describe('GET /api/auth/workeasy360/compatibility-document', () => {
  it('serves the document for Easy Help Desk, never cached', async () => {
    const { res, api } = response();
    await new Workeasy360CompatibilityController(settings()).document(undefined, api);
    expect(res.statusCode).toBe(200);
    expect(res.headers['Cache-Control']).toBe('no-store');
    expect(res.body).toMatchObject({
      schema: 'workeasy360-sso/1',
      product_code: 'easy_helpdesk',
      client_id: 'client-123',
      launch_url: 'https://help.example.test/',
      backchannel_logout_uri: 'https://help.example.test/api/auth/workeasy360/backchannel-logout',
      connector: { name: '@digisoft/workeasy360', framework: 'nestjs' },
    });
  });

  it('adds a proof for a well-formed challenge and refuses anything else', async () => {
    const ok = response();
    await new Workeasy360CompatibilityController(settings()).document('c'.repeat(43), ok.api);
    expect((ok.res.body as Record<string, unknown>)['proof']).toEqual(expect.any(String));
    for (const bad of ['short', ['a', 'b'], 'x'.repeat(200)]) {
      const refused = response();
      await new Workeasy360CompatibilityController(settings()).document(bad, refused.api);
      expect(refused.res.statusCode).toBe(400);
    }
  });

  it('is 404 while this deployment does not sign in with WorkEasy360', async () => {
    const { res, api } = response();
    await new Workeasy360CompatibilityController(settings({ configured: false })).document(undefined, api);
    expect(res.statusCode).toBe(404);
  });

  it('says not configured, and leaks nothing, when the key cannot be read', async () => {
    const { res, api } = response();
    await new Workeasy360CompatibilityController(settings({ privateKeyPem: () => 'not a key' })).document(undefined, api);
    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ error: 'not_configured' });
  });
});
