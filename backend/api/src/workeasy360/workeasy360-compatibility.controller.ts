import { Controller, Get, Logger, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CHALLENGE_PATTERN, compatibilityDocument } from '@digisoft/workeasy360';
import { Public } from '../common/decorators/public.decorator';
import { WORKEASY360_BACKCHANNEL_LOGOUT_PATH, WORKEASY360_ROUTE_BASE } from '../common/app-prefix';
import { Workeasy360Settings } from './workeasy360.settings';

/** Names the library that signs Easy Help Desk in, in the document (the platform shows it). */
export const CONNECTOR = { name: '@digisoft/workeasy360', version: '0.1.0', framework: 'nestjs' } as const;

/**
 * The WorkEasy360 sign-in compatibility document (platform ADR-074): `GET /api/auth/workeasy360/compatibility-document`,
 * relayed at `https://help.workeasy360.com/.well-known/workeasy360-sso` by the web app (the edge sends only `/api/*`
 * here). WorkEasy360's Super Admin reads it to register and activate Easy Help Desk's sign-in automatically.
 *
 * Public by definition - WorkEasy360 reads it before any sign-in can exist - and nothing in it is secret: the
 * product code, client id, issuer, addresses and the PUBLIC key. `?challenge=` (32-128 URL-safe characters, else
 * 400) adds a proof signed with the private key. Never cached. 404 while this deployment does not sign in with
 * WorkEasy360.
 */
@Public()
@Controller(WORKEASY360_ROUTE_BASE)
export class Workeasy360CompatibilityController {
  private readonly logger = new Logger(Workeasy360CompatibilityController.name);

  constructor(private readonly settings: Workeasy360Settings) {}

  @Get('workeasy360/compatibility-document')
  async document(@Query('challenge') challenge: unknown, @Res() res: Response): Promise<void> {
    res.set('Cache-Control', 'no-store');
    if (!this.settings.configured) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    if (challenge !== undefined && (typeof challenge !== 'string' || !CHALLENGE_PATTERN.test(challenge))) {
      res.status(400).json({ error: 'invalid_challenge' });
      return;
    }
    const origin = this.settings.origin;
    try {
      const body = await compatibilityDocument(
        {
          productCode: this.settings.productCode,
          clientId: this.settings.clientId,
          issuer: this.settings.issuer,
          launchUrl: this.settings.launchUrl,
          redirectUris: [this.settings.redirectUri],
          postLogoutRedirectUris: this.settings.postLogoutRedirectUri ? [this.settings.postLogoutRedirectUri] : [],
          backchannelLogoutUri: origin ? `${origin}/${WORKEASY360_BACKCHANNEL_LOGOUT_PATH}` : '',
          keyId: this.settings.keyId,
          privateKeyPem: this.settings.privateKeyPem(),
          connector: CONNECTOR,
        },
        typeof challenge === 'string' ? challenge : undefined,
      );
      res.status(200).json(body);
    } catch (error) {
      // An unreadable key is a configuration problem, never a reason to leak anything.
      this.logger.warn(`workeasy360.compatibility.unavailable: ${error instanceof Error ? error.name : 'error'}`);
      res.status(503).json({ error: 'not_configured' });
    }
  }
}
