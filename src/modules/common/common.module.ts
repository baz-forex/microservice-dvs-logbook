import { CryptoModule } from '@gs/crypto';
import { HealthModule } from '@gs/health';
import { ProxyModule } from '@gs/proxy';
import { HttpModule } from '@nestjs/axios';
import { DynamicModule, Global, Module, Provider } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CacheService } from '../../common/cache.service';

@Global()
@Module({
  imports: [
    HttpModule,
    HealthModule,
    ProxyModule,
    CryptoModule,
    MongooseModule.forFeature([])
  ],
  controllers: [],
  providers: [CacheService],
  exports: [HttpModule, HealthModule, ProxyModule, CryptoModule, CacheService]
})
export class CommonModule {
  static register(securityOverrides: readonly Provider[] = []): DynamicModule {
    const overrideTokens = securityOverrides.map(provider =>
      typeof provider === 'object' && provider !== null && 'provide' in provider
        ? provider.provide
        : provider
    );

    return {
      module: CommonModule,
      providers: [...securityOverrides],
      exports: overrideTokens
    };
  }
}
