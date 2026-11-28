import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { ProxyAuthGuard } from '@gs/proxy';
import type { Request } from 'express';
import { CatalogsError } from '../../../common/errors';
import type { AppConfig } from '../../../config/config';
import { APP_CONFIG } from '../tokens';

@Injectable()
export class CorporateProxyGuard implements CanActivate {
  constructor(
    @Inject(ProxyAuthGuard) private readonly proxyAuthGuard: ProxyAuthGuard,
    @Inject(APP_CONFIG) private readonly config: AppConfig
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    return this.proxyAuthGuard.canActivate(context);
  }
}

@Injectable()
export class ProxyGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const token = request.header(this.config.tokenHeader);
    const access = request.header(this.config.accessHeader);
    if (!token) throw new CatalogsError(401, 'NO_AUTORIZADO', 'Acceso denegado.');
    if (!access) throw new CatalogsError(403, 'NO_PERMITIDO', 'Acceso denegado.');
    if (this.config.verificationHeader && !request.header(this.config.verificationHeader)) {
      throw new CatalogsError(403, 'NO_PERMITIDO', 'Acceso denegado.');
    }
    return true;
  }
}
