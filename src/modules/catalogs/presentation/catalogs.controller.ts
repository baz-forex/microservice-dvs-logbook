import {
  Body,
  Controller,
  Get,
  Inject,
  Put,
  Post,
  UseGuards,
  Headers,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { UseEncryptionV2 } from "@gs/crypto";
import { ProxyAuthGuard } from "@gs/proxy";
import {
  ApiHeader,
  ApiOperation,
  ApiResponse as ApiResponseDoc,
  ApiSecurity,
  ApiTags,
} from "@nestjs/swagger";
import { ListCatalogUseCase } from "../application/use-cases/list-catalog.use-case";
import { RegisterCurrencyUseCase } from "../application/use-cases/register-currency.use-case";
import { UpdateCurrencyUseCase } from "../application/use-cases/update-currency.use-case";
import type { CatalogKind } from "../domain/ports";
import { CreateCurrencyDto, UpdateCurrencyDto } from "./catalog.dto";
import {
  CatalogRequestEncryption,
  CatalogResponseEncryption,
} from "./catalog-crypto.dto";
import { noResults } from "../../../common/errors";
import { response, type ApiResponse } from "../../../common/response";
import correlator from "express-correlation-id";

const proxyHeader = process.env.PROXY_HEADER_NAME?.trim()
  || process.env.PROXY_TOKEN_HEADER?.trim()
  || "token";
const securityHeader = process.env.SECURITY_HEADER_NAME?.trim()
  || process.env.PROXY_ACCESS_HEADER?.trim()
  || "x-id-acceso";

@ApiTags("Catalogos")
@ApiHeader({
  name: proxyHeader,
  required: true,
  description: "Verified by the corporate proxy; never log its value",
})
@ApiHeader({
  name: securityHeader,
  required: true,
  description: "Verified by the corporate proxy; never log its value",
})
@UseGuards(ProxyAuthGuard)
@Controller("api/catalogos")
export class CatalogsController {
  constructor(
    @Inject(ListCatalogUseCase)
    private readonly listCatalogUseCase: ListCatalogUseCase,
    @Inject(RegisterCurrencyUseCase)
    private readonly registerCurrencyUseCase: RegisterCurrencyUseCase,
    @Inject(UpdateCurrencyUseCase)
    private readonly updateCurrencyUseCase: UpdateCurrencyUseCase,
  ) {}

  private async list(kind: CatalogKind): Promise<ApiResponse<unknown>> {
    const result = await this.listCatalogUseCase.execute(kind);
    if (result.empty) throw noResults();
    return response("OK", result.value, undefined, correlator.getId() || undefined);
  }

  @Get("paises")
  @ApiOperation({ summary: "Devuelve catalogo de Paises y Nacionalidades" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getCountries(): Promise<unknown> {
    return this.list("paises");
  }
  @Get("estados")
  @ApiOperation({ summary: "Devuelve catalogo de Estados" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getStates(): Promise<unknown> {
    return this.list("estados");
  }
  @Get("divisas")
  @ApiOperation({ summary: "Devuelve catalogo de Divisas" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getCurrencies(): Promise<unknown> {
    return this.list("divisas");
  }
  @Get("identificaciones")
  @ApiOperation({ summary: "Devuelve catalogo de identificaciones" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getIdentifications(): Promise<unknown> {
    return this.list("identificaciones");
  }
  @Get("estatus-cotizacion")
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  @ApiOperation({ summary: "Devuelve catalogo de estatus de cotizacion" })
  getQuoteStatus(): Promise<unknown> {
    return this.list("estatusCotizacion");
  }
  @Get("TipoOperacion")
  @ApiOperation({ summary: "Devuelve catalogo de tipo de operacion" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getOperationType(): Promise<unknown> {
    return this.list("tipoOperacion");
  }
  @Get("TipoCliente")
  @ApiOperation({ summary: "Devuelve catalogo de tipo cliente" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getClientType(): Promise<unknown> {
    return this.list("tipoCliente");
  }
  @Get("campanias/PerfilCliente")
  @ApiOperation({ summary: "Devuelve perfil del cliente de campanias" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getCampaignClientProfile(): Promise<unknown> {
    return this.list("perfilClienteCampanias");
  }
  @Get("campanias/TipoLimite")
  @ApiOperation({ summary: "Devuelve tipo limite de campanias" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getCampaignLimitType(): Promise<unknown> {
    return this.list("tipoLimiteCampanias");
  }
  @Get("campanias/TipoAcumulado")
  @ApiOperation({ summary: "Devuelve tipo acumulado de campanias" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getCampaignAccumulatedType(): Promise<unknown> {
    return this.list("tipoAcumuladoCampanias");
  }
  @Get("campanias/Estatus")
  @ApiOperation({ summary: "Devuelve estatus de campanias" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getCampaignStatus(): Promise<unknown> {
    return this.list("estatusCampanias");
  }
  @Get("campanias/RangoEdades")
  @ApiOperation({ summary: "Devuelve rango de edades de campanias" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  getAgeRanges(): Promise<unknown> {
    return this.list("rangoEdadesCampanias");
  }

  @Put("divisas")
  @ApiOperation({ summary: "Actualizar estatus de una Divisa" })
  @ApiSecurity("x-id-acceso")
  @HttpCode(HttpStatus.OK)
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  async updateCurrencyStatus(@Body() body: UpdateCurrencyDto): Promise<undefined> {
    const result = await this.updateCurrencyUseCase.execute(
      body.resolvedId(),
      body.activo,
    );
    if (result.empty) throw noResults();
    return undefined;
  }

  @Post("divisas/registrar")
  @ApiOperation({ summary: "Registro de una Divisa" })
  @HttpCode(HttpStatus.CREATED)
  @ApiSecurity("x-id-acceso")
  @UseEncryptionV2(CatalogRequestEncryption, CatalogResponseEncryption)
  async registerCurrency(
    @Body() body: CreateCurrencyDto,
    @Headers("x-correlation-id") correlationId?: string,
  ): Promise<undefined> {
    await this.registerCurrencyUseCase.execute(
      body.resolvedId(),
      body.descripcion,
      correlationId ? { correlationId } : {},
      body.activo,
    );
    return undefined;
  }
}
