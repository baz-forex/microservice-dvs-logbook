import type { Provider } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { ResponseInterceptor } from './response.interceptor';
import { SerializerInterceptor } from './serializer.interceptor';

export const AllExceptionsFilterProvider: Provider = {
  provide: APP_FILTER,
  useClass: AllExceptionsFilter
};

export const ResponseInterceptorProvider: Provider = {
  provide: APP_INTERCEPTOR,
  useClass: ResponseInterceptor
};

export const SerializerInterceptorProvider: Provider = {
  provide: APP_INTERCEPTOR,
  useClass: SerializerInterceptor
};
