import {
  Body,
  BadRequestException,
  ConflictException,
  Controller,
  GoneException,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Post,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import { ProxyAuthGuard } from "@gs/proxy";
import {
  ApiHeader,
  ApiOperation,
  ApiResponse as ApiResponseDoc,
  ApiSecurity,
  ApiTags,
} from "@nestjs/swagger";
import { RegisterAuditEventUseCase } from "../application/use-cases/register-audit-event.use-case";
import { GetAuditEventUseCase } from "../application/use-cases/get-audit-event.use-case";
import { QueryAuditEventsUseCase } from "../application/use-cases/query-audit-events.use-case";
import { InvalidAuditEventError } from "../domain/audit-event";
import {
  AuditRequiredFailureError,
  DuplicateAuditEventError,
} from "../application/use-cases/audit-use-case-errors";
import {
  AuditConsumerGuard,
  type AuditRequest,
} from "../infrastructure/audit-consumer.guard";
import { CreateAuditEventDto } from "./audit-event.dto";
import { AuditQueryDto } from "./audit-query.dto";
import {
  toLegacyAuditEvent,
  toLegacyAuditSummary,
} from "./audit-response.mapper";
import { InvalidAuditQueryError } from "../application/use-cases/audit-use-case-errors";
import { InvalidAuditCoordinationError } from "../domain/audit-coordination";
import {
  CoordinationExpiredError,
  CoordinationFeatureDisabledError,
  CoordinationNotFoundError,
  CoordinationStateConflictError,
  IdempotencyConflictError,
  CoordinationPersistenceError,
  AuditResultUnknownError,
} from "../application/use-cases/coordination-use-case-errors";
import { PrepareAuditUseCase } from "../application/use-cases/prepare-audit.use-case";
import { ConfirmAuditUseCase } from "../application/use-cases/confirm-audit.use-case";
import { CancelAuditUseCase } from "../application/use-cases/cancel-audit.use-case";
import { GetAuditCoordinationUseCase } from "../application/use-cases/get-audit-coordination.use-case";
import { ReconcileAuditUseCase } from "../application/use-cases/reconcile-audit.use-case";
import {
  CancelAuditDto,
  ConfirmAuditDto,
  PrepareAuditDto,
  ReconcileAuditDto,
} from "./audit-coordination.dto";
import {
  toCoordinationResult,
  toCoordinationResponse,
} from "./audit-coordination-response.mapper";
import { response, type ApiResponse } from "../../../common/response";
import correlator from "express-correlation-id";
import { UseLogbookEncryption } from "./logbook-encryption.decorator";
import {
  CoordinationRequestEncryption,
  EmptyRequestEncryption,
  LogbookResponseEncryption,
  QueryAuditRequestEncryption,
  RegisterAuditRequestEncryption,
} from "./logbook-crypto.dto";

@ApiTags("Logbook")
@ApiHeader({
  name: "x-id-consumidor",
  required: true,
  description:
    "Identificador técnico del consumidor autenticado e inyectado por el proxy.",
})
@ApiResponseDoc({
  status: HttpStatus.UNAUTHORIZED,
  description: "Credencial ausente o inválida.",
})
@ApiResponseDoc({
  status: HttpStatus.FORBIDDEN,
  description: "Consumidor no autorizado.",
})
@ApiSecurity({ "proxy-token": [], "proxy-access": [] })
@Controller()
@UseGuards(ProxyAuthGuard)
export class LogbookController {
  constructor(
    private readonly registerAuditEventUseCase: RegisterAuditEventUseCase,
    private readonly queryAuditEventsUseCase: QueryAuditEventsUseCase,
    private readonly getAuditEventUseCase: GetAuditEventUseCase,
    private readonly prepareAuditUseCase: PrepareAuditUseCase,
    private readonly confirmAuditUseCase: ConfirmAuditUseCase,
    private readonly cancelAuditUseCase: CancelAuditUseCase,
    private readonly getAuditCoordinationUseCase: GetAuditCoordinationUseCase,
    private readonly reconcileAuditUseCase: ReconcileAuditUseCase,
  ) {}

  @Post("api/bitacora")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuditConsumerGuard)
  @UseLogbookEncryption(QueryAuditRequestEncryption, LogbookResponseEncryption)
  @ApiOperation({ summary: "Devuelve los registros de la bitácora" })
  @ApiResponseDoc({ status: HttpStatus.OK })
  @ApiResponseDoc({ status: HttpStatus.NOT_FOUND })
  async queryAuditEvents(
    @Body() body: AuditQueryDto,
  ): Promise<ApiResponse<ReturnType<typeof toLegacyAuditSummary>[]>> {
    try {
      const result = await this.queryAuditEventsUseCase.execute({
        moduleId: body.idModulo,
        ...(body.fechaInicio === undefined
          ? {}
          : { startDate: body.fechaInicio }),
        ...(body.fechaFin === undefined ? {} : { endDate: body.fechaFin }),
        ...(body.idUsuario === undefined ? {} : { userId: body.idUsuario }),
      });
      if (result.status === 404 || result.result === undefined) {
        throw new NotFoundException("No existe informacion.");
      }
      return response(
        "OK",
        result.result.map(toLegacyAuditSummary),
        undefined,
        correlator.getId() || undefined,
      );
    } catch (error) {
      if (error instanceof InvalidAuditQueryError) {
        throw new BadRequestException("Petición no válida.");
      }
      throw error;
    }
  }

  @Get("api/bitacora/:idBitacora")
  @UseGuards(AuditConsumerGuard)
  @UseLogbookEncryption(QueryAuditRequestEncryption, LogbookResponseEncryption)
  @ApiOperation({ summary: "Devuelve un registro de la bitácora por id" })
  @ApiResponseDoc({ status: HttpStatus.OK })
  @ApiResponseDoc({ status: HttpStatus.NOT_FOUND })
  async getAuditEvent(
    @Param("idBitacora") id: string,
  ): Promise<ApiResponse<ReturnType<typeof toLegacyAuditEvent>>> {
    try {
      const result = await this.getAuditEventUseCase.execute(id);
      if (result.status === 404 || result.result === undefined) {
        throw new NotFoundException("No existe informacion.");
      }
      return response(
        "OK",
        toLegacyAuditEvent(result.result),
        undefined,
        correlator.getId() || undefined,
      );
    } catch (error) {
      if (error instanceof InvalidAuditQueryError) {
        throw new BadRequestException("Petición no válida.");
      }
      throw error;
    }
  }

  @Post("interno/eventos-de-auditoria")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuditConsumerGuard)
  @UseLogbookEncryption(
    RegisterAuditRequestEncryption,
    LogbookResponseEncryption,
  )
  @ApiOperation({
    summary: "Registra un evento de auditoría servicio-a-servicio",
    description:
      "La correlación y el identificador se generan en el contexto del servicio.",
  })
  @ApiHeader({
    name: "x-id-correlacion",
    required: false,
    description:
      "Identificador opcional de correlación; se genera si no se envía.",
  })
  @ApiResponseDoc({
    status: HttpStatus.CREATED,
    schema: {
      example: {
        mensaje: "Operación exitosa.",
        folio: "synthetic-correlation",
        resultado: { id: "65a160800000000000000001" },
      },
    },
  })
  @ApiResponseDoc({
    status: HttpStatus.BAD_REQUEST,
    description: "Payload inválido o propiedad no permitida.",
  })
  @ApiResponseDoc({
    status: HttpStatus.CONFLICT,
    description: "La clave ya fue registrada por el consumidor.",
  })
  async registerAuditEvent(
    @Body() body: CreateAuditEventDto,
    @Req() request: AuditRequest,
  ): Promise<ApiResponse<{ id: string }>> {
    const idConsumidor = request.auditPrincipal?.idConsumidor;
    const idCorrelacion = correlator.getId();
    if (!idConsumidor || !idCorrelacion)
      throw new ServiceUnavailableException("Servicio no disponible.");

    try {
      const result = await this.registerAuditEventUseCase.execute(
        {
          idempotencyKey: body.claveIdempotencia,
          idConsumidor,
          moduleId: body.idModulo,
          identityContext: {
            userId: body.idUsuario,
            moduleId: body.idModulo,
            ...(body.nombre === undefined ? {} : { firstName: body.nombre }),
            ...(body.apellidoPaterno === undefined
              ? {}
              : { paternalSurname: body.apellidoPaterno }),
            ...(body.apellidoMaterno === undefined
              ? {}
              : { maternalSurname: body.apellidoMaterno }),
          },
          action: body.tipoAccion,
          description: body.descripcion,
          idCorrelacion,
          ...(body.datosAnteriores === undefined
            ? {}
            : { previousState: body.datosAnteriores }),
          ...(body.datosActuales === undefined
            ? {}
            : { currentState: body.datosActuales }),
        },
        "internal-audit-event",
      );

      if (result.status !== "recorded" || !result.auditId) {
        throw new ServiceUnavailableException("Servicio no disponible.");
      }
      return this.successResponse({ id: result.auditId });
    } catch (error) {
      if (error instanceof DuplicateAuditEventError) {
        throw new ConflictException("El evento ya fue registrado.");
      }
      if (error instanceof InvalidAuditEventError) {
        throw new BadRequestException("Petición no válida.");
      }
      if (error instanceof AuditRequiredFailureError) {
        throw new ServiceUnavailableException("Servicio no disponible.");
      }
      throw error;
    }
  }

  @Post("interno/eventos-de-auditoria/preparar")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuditConsumerGuard)
  @UseLogbookEncryption(
    CoordinationRequestEncryption,
    LogbookResponseEncryption,
  )
  @ApiOperation({ summary: "Prepara una auditoría coordinada" })
  @ApiHeader({
    name: "x-id-correlacion",
    required: false,
    description:
      "Identificador opcional de correlación; se genera si no se envía.",
  })
  @ApiResponseDoc({
    status: HttpStatus.CREATED,
    description: "Reserva creada.",
  })
  @ApiResponseDoc({
    status: HttpStatus.BAD_REQUEST,
    description: "Payload inválido.",
  })
  @ApiResponseDoc({
    status: HttpStatus.CONFLICT,
    description: "Conflicto de idempotencia.",
  })
  @ApiResponseDoc({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: "Coordinación deshabilitada o no disponible.",
  })
  async prepareAudit(
    @Body() body: PrepareAuditDto,
    @Req() request: AuditRequest,
  ): Promise<ApiResponse<Record<string, unknown>>> {
    try {
      const correlationId = this.correlationId();
      const result = await this.prepareAuditUseCase.execute({
        ...body,
        idConsumidor: this.consumerId(request),
        ...(correlationId === undefined
          ? {}
          : { idCorrelacion: correlationId }),
        ...(body.datosAnteriores === undefined
          ? {}
          : { datosAnteriores: body.datosAnteriores }),
        ...(body.datosActuales === undefined
          ? {}
          : { datosActuales: body.datosActuales }),
      });
      return this.successResponse(toCoordinationResponse(result.operation));
    } catch (error) {
      throw this.mapCoordinationError(error);
    }
  }

  @Post("interno/eventos-de-auditoria/confirmar")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuditConsumerGuard)
  @UseLogbookEncryption(
    CoordinationRequestEncryption,
    LogbookResponseEncryption,
  )
  @ApiOperation({ summary: "Confirma una auditoría coordinada" })
  @ApiHeader({
    name: "x-id-correlacion",
    required: false,
    description:
      "Identificador opcional de correlación; se genera si no se envía.",
  })
  @ApiResponseDoc({
    status: HttpStatus.OK,
    description: "Operación confirmada o repetición compatible.",
  })
  @ApiResponseDoc({
    status: HttpStatus.NOT_FOUND,
    description: "Operación inexistente.",
  })
  @ApiResponseDoc({
    status: HttpStatus.CONFLICT,
    description: "Transición incompatible.",
  })
  @ApiResponseDoc({ status: HttpStatus.GONE, description: "Reserva expirada." })
  async confirmAudit(
    @Body() body: ConfirmAuditDto,
    @Req() request: AuditRequest,
  ): Promise<ApiResponse<Record<string, unknown>>> {
    try {
      const correlationId = this.correlationId();
      const result = await this.confirmAuditUseCase.execute({
        idempotencyKey: body.claveIdempotencia,
        consumerId: this.consumerId(request),
        ...(body.datosVerificados === undefined
          ? {}
          : { verifiedState: body.datosVerificados }),
        ...(correlationId === undefined ? {} : { correlationId }),
      });
      return this.successResponse(toCoordinationResult(result));
    } catch (error) {
      throw this.mapCoordinationError(error);
    }
  }

  @Post("interno/eventos-de-auditoria/cancelar")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuditConsumerGuard)
  @UseLogbookEncryption(
    CoordinationRequestEncryption,
    LogbookResponseEncryption,
  )
  @ApiOperation({ summary: "Cancela una auditoría coordinada" })
  @ApiHeader({
    name: "x-id-correlacion",
    required: false,
    description:
      "Identificador opcional de correlación; se genera si no se envía.",
  })
  @ApiResponseDoc({
    status: HttpStatus.OK,
    description: "Operación cancelada.",
  })
  @ApiResponseDoc({
    status: HttpStatus.NOT_FOUND,
    description: "Operación inexistente.",
  })
  @ApiResponseDoc({
    status: HttpStatus.CONFLICT,
    description: "Transición incompatible.",
  })
  @ApiResponseDoc({ status: HttpStatus.GONE, description: "Reserva expirada." })
  async cancelAudit(
    @Body() body: CancelAuditDto,
    @Req() request: AuditRequest,
  ): Promise<ApiResponse<Record<string, unknown>>> {
    try {
      const correlationId = this.correlationId();
      const result = await this.cancelAuditUseCase.execute({
        idempotencyKey: body.claveIdempotencia,
        consumerId: this.consumerId(request),
        reason: body.motivo,
        ...(body.datosVerificados === undefined
          ? {}
          : { verifiedState: body.datosVerificados }),
        ...(correlationId === undefined ? {} : { correlationId }),
      });
      return this.successResponse(toCoordinationResponse(result.operation));
    } catch (error) {
      throw this.mapCoordinationError(error);
    }
  }

  @Get("interno/eventos-de-auditoria/:claveIdempotencia")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuditConsumerGuard)
  @UseLogbookEncryption(EmptyRequestEncryption, LogbookResponseEncryption)
  @ApiOperation({ summary: "Consulta una auditoría coordinada" })
  @ApiHeader({
    name: "x-id-correlacion",
    required: false,
    description:
      "Identificador opcional de correlación; se genera si no se envía.",
  })
  @ApiResponseDoc({
    status: HttpStatus.OK,
    description: "Estado de coordinación.",
  })
  @ApiResponseDoc({
    status: HttpStatus.NOT_FOUND,
    description: "Operación inexistente o de otro consumidor.",
  })
  async getAuditCoordination(
    @Param("claveIdempotencia") idempotencyKey: string,
    @Req() request: AuditRequest,
  ): Promise<ApiResponse<Record<string, unknown>>> {
    try {
      const operation = await this.getAuditCoordinationUseCase.execute(
        this.consumerId(request),
        idempotencyKey,
      );
      return this.successResponse(toCoordinationResponse(operation));
    } catch (error) {
      throw this.mapCoordinationError(error);
    }
  }

  @Post("interno/eventos-de-auditoria/reconciliacion")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuditConsumerGuard)
  @UseLogbookEncryption(
    CoordinationRequestEncryption,
    LogbookResponseEncryption,
  )
  @ApiOperation({ summary: "Reconcilia una auditoría coordinada" })
  @ApiHeader({
    name: "x-id-correlacion",
    required: false,
    description:
      "Identificador opcional de correlación; se genera si no se envía.",
  })
  @ApiResponseDoc({
    status: HttpStatus.OK,
    description: "Resultado reconciliado.",
  })
  @ApiResponseDoc({
    status: HttpStatus.NOT_FOUND,
    description: "Operación inexistente.",
  })
  @ApiResponseDoc({
    status: HttpStatus.CONFLICT,
    description: "Transición incompatible.",
  })
  @ApiResponseDoc({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: "Resultado incierto o servicio no disponible.",
  })
  async reconcileAudit(
    @Body() body: ReconcileAuditDto,
    @Req() request: AuditRequest,
  ): Promise<ApiResponse<Record<string, unknown>>> {
    try {
      const correlationId = this.correlationId();
      const result = await this.reconcileAuditUseCase.execute({
        idempotencyKey: body.claveIdempotencia,
        consumerId: this.consumerId(request),
        result: body.resultado,
        ...(body.datosVerificados === undefined
          ? {}
          : { verifiedState: body.datosVerificados }),
        ...(correlationId === undefined ? {} : { correlationId }),
      });
      return this.successResponse(toCoordinationResult(result));
    } catch (error) {
      throw this.mapCoordinationError(error);
    }
  }

  private consumerId(request: AuditRequest): string {
    return request.auditPrincipal?.idConsumidor || "";
  }

  private correlationId(): string | undefined {
    return correlator.getId() || undefined;
  }

  private successResponse<T>(result: T): ApiResponse<T> {
    return response("OK", result, undefined, this.correlationId());
  }

  private mapCoordinationError(error: unknown): Error {
    if (error instanceof CoordinationFeatureDisabledError) {
      return new ServiceUnavailableException(
        "La coordinación no está habilitada.",
      );
    }
    if (error instanceof IdempotencyConflictError) {
      return new ConflictException("IDEMPOTENCY_CONFLICT");
    }
    if (error instanceof CoordinationExpiredError) {
      return new GoneException("La reserva expiró.");
    }
    if (error instanceof CoordinationNotFoundError) {
      return new NotFoundException("No existe información.");
    }
    if (error instanceof CoordinationStateConflictError) {
      return new ConflictException("STATE_TRANSITION_CONFLICT");
    }
    if (error instanceof CoordinationPersistenceError) {
      return new ServiceUnavailableException("AUDIT_SERVICE_UNAVAILABLE");
    }
    if (error instanceof AuditResultUnknownError) {
      return new ServiceUnavailableException("AUDIT_RESULT_UNKNOWN");
    }
    if (error instanceof InvalidAuditCoordinationError) {
      return new BadRequestException("Petición no válida.");
    }
    return error instanceof Error
      ? error
      : new ServiceUnavailableException("Servicio no disponible.");
  }
}
