import { CryptoModule } from '@gs/crypto';
import { HealthModule } from '@gs/health';
import { ProxyModule } from '@gs/proxy';
import { HttpModule } from '@nestjs/axios';
import { Global, Module } from '@nestjs/common';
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
export class CommonModule {}
