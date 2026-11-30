import { generateKeyPairSync } from 'node:crypto';
import { decodeProtectedHeader, importJWK, jwtVerify, type JWK } from 'jose';
import {
  CHALLENGE_PATTERN,
  COMPATIBILITY_SCHEMA,
  PROOF_TYPE,
  compatibilityDocument,
  compatibilityProof,
  type CompatibilityConfig,
} from './compatibility';

const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const ec = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

const config = (pem = rsa): CompatibilityConfig => ({
  productCode: 'easy_helpdesk',
  clientId: 'client-123',
  issuer: 'https://auth.workeasy360.test',
  launchUrl: 'https://help.example.test/',
  redirectUris: ['https://help.example.test/api/auth/callback/workeasy360'],
  postLogoutRedirectUris: ['https://help.example.test/login'],
  backchannelLogoutUri: 'https://help.example.test/api/auth/workeasy360/backchannel-logout',
  keyId: 'helpdesk-key-1',
  privateKeyPem: pem,
  connector: { name: '@digisoft/workeasy360', version: '0.1.0', framework: 'nestjs' },
});

describe('compatibility document (workeasy360-sso/1)', () => {
  it('names the product, its client, issuer and addresses', async () => {
    const doc = await compatibilityDocument(config());
    expect(doc).toMatchObject({
      schema: COMPATIBILITY_SCHEMA,
      product_code: 'easy_helpdesk',
      client_id: 'client-123',
      issuer: 'https://auth.workeasy360.test',
      token_endpoint_auth_method: 'private_key_jwt',
      launch_url: 'https://help.example.test/',
      redirect_uris: ['https://help.example.test/api/auth/callback/workeasy360'],
      post_logout_redirect_uris: ['https://help.example.test/login'],
      backchannel_logout_uri: 'https://help.example.test/api/auth/workeasy360/backchannel-logout',
    });
    expect(doc['proof']).toBeUndefined();
  });

  it.each([
    ['RSA', rsa, 'RS256'],
    ['EC P-256', ec, 'ES256'],
  ])('publishes only the public half of an %s key', async (_name, pem, alg) => {
    const doc = await compatibilityDocument(config(pem));
    const keys = (doc['jwks'] as { keys: Record<string, unknown>[] }).keys;
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatchObject({ kid: 'helpdesk-key-1', use: 'sig', alg });
    for (const member of ['d', 'p', 'q', 'dp', 'dq', 'qi']) expect(keys[0]).not.toHaveProperty(member);
    expect(JSON.stringify(doc)).not.toContain('PRIVATE KEY');
  });

  it('answers a challenge with a fresh proof signed by the published key', async () => {
    const challenge = 'c'.repeat(43);
    const doc = await compatibilityDocument(config(), challenge);
    const proof = doc['proof'] as string;
    const header = decodeProtectedHeader(proof);
    expect(header).toMatchObject({ typ: PROOF_TYPE, kid: 'helpdesk-key-1', alg: 'RS256' });
    const key = await importJWK((doc['jwks'] as { keys: JWK[] }).keys[0]!, 'RS256');
    const { payload } = await jwtVerify(proof, key, { audience: 'https://auth.workeasy360.test/sso-setup', issuer: 'client-123' });
    expect(payload).toMatchObject({ sub: 'client-123', nonce: challenge, product_code: 'easy_helpdesk' });
    expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBeLessThanOrEqual(300);
    expect(payload.jti).toEqual(expect.any(String));
  });

  it('never signs anything but a challenge of the contract shape', async () => {
    for (const bad of ['short', 'x'.repeat(129), 'a'.repeat(40) + '!', '../'.repeat(20)]) {
      expect(CHALLENGE_PATTERN.test(bad)).toBe(false);
      await expect(compatibilityProof(config(), bad)).rejects.toThrow('invalid challenge');
    }
  });
});
