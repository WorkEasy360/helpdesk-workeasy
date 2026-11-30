import { createPrivateKey, createPublicKey, randomUUID, type KeyObject } from 'node:crypto';
import { SignJWT, exportJWK } from 'jose';

/**
 * The WorkEasy360 sign-in compatibility document (`workeasy360-sso/1`, platform ADR-074): the public facts
 * WorkEasy360's Super Admin reads from `https://<product host>/.well-known/workeasy360-sso` to register and
 * activate a product's sign-in automatically. The contract is the connector's `docs/compatibility.md`; this is
 * the same document for a product that signs in with its own client rather than the Django connector.
 *
 * Nothing in it is secret: the product code, client id, issuer, addresses and the PUBLIC half of the
 * `private_key_jwt` key. With a challenge it adds a proof - a short JWS signed with the private key - so
 * WorkEasy360 can tell that the application on this origin holds the key it publishes. Its audience is
 * `<issuer>/sso-setup`, never the token endpoint, so a proof can never serve as a client assertion.
 */
export const COMPATIBILITY_SCHEMA = 'workeasy360-sso/1';
/** 32-128 URL-safe characters; anything else is refused with 400. */
export const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
export const PROOF_TYPE = 'w360-sso-setup+jwt';
/** The contract allows at most 300 s; the Django connector uses 120 s. */
export const PROOF_LIFETIME_SECONDS = 120;
const PRIVATE_MEMBERS = ['d', 'p', 'q', 'dp', 'dq', 'qi'] as const;

export interface CompatibilityConfig {
  productCode: string;
  clientId: string;
  issuer: string;
  launchUrl: string;
  redirectUris: readonly string[];
  postLogoutRedirectUris: readonly string[];
  /** "" when the product has no back-channel logout receiver. */
  backchannelLogoutUri: string;
  keyId: string;
  privateKeyPem: string;
  connector: { name: string; version: string; framework: string };
}

function signingKey(pem: string): { key: KeyObject; alg: 'RS256' | 'ES256' } {
  const key = createPrivateKey(pem);
  if (key.asymmetricKeyType === 'rsa') return { key, alg: 'RS256' };
  if (key.asymmetricKeyType === 'ec' && key.asymmetricKeyDetails?.namedCurve === 'prime256v1') {
    return { key, alg: 'ES256' };
  }
  throw new Error('the client key must be RSA or EC P-256');
}

/** The public JWK of the private key: its public members only, with kid, use and alg. */
export async function publicJwk(pem: string, keyId: string): Promise<Record<string, unknown>> {
  const { key, alg } = signingKey(pem);
  const jwk: Record<string, unknown> = { ...(await exportJWK(createPublicKey(key))) };
  for (const member of PRIVATE_MEMBERS) delete jwk[member];
  return { ...jwk, kid: keyId, use: 'sig', alg };
}

/** A proof of key possession for `challenge` (validate it with CHALLENGE_PATTERN first). */
export async function compatibilityProof(
  config: Pick<CompatibilityConfig, 'clientId' | 'issuer' | 'keyId' | 'privateKeyPem' | 'productCode'>,
  challenge: string,
  now: () => number = Date.now,
): Promise<string> {
  if (!CHALLENGE_PATTERN.test(challenge)) throw new Error('invalid challenge');
  const { key, alg } = signingKey(config.privateKeyPem);
  const issuedAt = Math.floor(now() / 1000);
  return new SignJWT({ nonce: challenge, product_code: config.productCode })
    .setProtectedHeader({ alg, kid: config.keyId, typ: PROOF_TYPE })
    .setIssuer(config.clientId)
    .setSubject(config.clientId)
    .setAudience(`${config.issuer.replace(/\/+$/, '')}/sso-setup`)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + PROOF_LIFETIME_SECONDS)
    .setJti(randomUUID())
    .sign(key);
}

/** The document itself; `challenge` (already validated) adds the proof. */
export async function compatibilityDocument(
  config: CompatibilityConfig,
  challenge?: string,
  now: () => number = Date.now,
): Promise<Record<string, unknown>> {
  const body: Record<string, unknown> = {
    schema: COMPATIBILITY_SCHEMA,
    product_code: config.productCode,
    client_id: config.clientId,
    issuer: config.issuer,
    connector: config.connector,
    token_endpoint_auth_method: 'private_key_jwt',
    launch_url: config.launchUrl,
    redirect_uris: [...config.redirectUris],
    post_logout_redirect_uris: [...config.postLogoutRedirectUris],
    backchannel_logout_uri: config.backchannelLogoutUri,
    jwks: { keys: [await publicJwk(config.privateKeyPem, config.keyId)] },
  };
  if (challenge) body['proof'] = await compatibilityProof(config, challenge, now);
  return body;
}
