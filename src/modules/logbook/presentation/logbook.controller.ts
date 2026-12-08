import {
  Body,
  BadRequestException,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Req,
  ServiceUnavailableException,
  UseGuards
} from '@nestjs/common';
import { UseEncryptionV2 } from '@gs/crypto';
import { ProxyAuthGuard } from '@gs/proxy';
import { ApiHeader, ApiOperation, ApiResponse as ApiResponseDoc, ApiTags } from '@nestjs/swagger';
import { RegisterAuditEventUseCase } from '../application/use-cases/register-audit-event.use-case';
import { GetAuditEventUseCase } from '../application/use-cases/get-audit-event.use-case';
import { QueryAuditEventsUseCase } from '../application/use-cases/query-audit-events.use-case';
import { InvalidAuditEventError } from '../domain/audit-event';
import {
  AuditRequiredFailureError,
  DuplicateAuditEventError
} from '../application/use-cases/audit-use-case-errors';
import { AuditConsumerGuard, type AuditRequest } from '../infrastructure/audit-consumer.guard';
import { CreateAuditEventDto } from './audit-event.dto';
import { AuditQueryDto } from './audit-query.dto';
import { toLegacyAuditEvent, toLegacyAuditSummary } from './audit-response.mapper';
import { InvalidAuditQueryError } from '../application/use-cases/audit-use-case-errors';
import { response, type ApiResponse } from '../../../common/response';
import correlator from 'express-correlation-id';

@ApiTags('Logbook')
@ApiHeader({
  name: 'x-id-consumidor',
  required: true,
  description: 'Identificador técnico del consumidor autenticado e inyectado por el proxy.'
})
@ApiResponseDoc({ status: HttpStatus.UNAUTHORIZED, description: 'Credencial ausente o inválida.' })
@ApiResponseDoc({ status: HttpStatus.FORBIDDEN, description: 'Consumidor no autorizado.' })
@Controller()
export class LogbookController {
  constructor(
    private readonly registerAuditEventUseCase: RegisterAuditEventUseCase,
    private readonly queryAuditEventsUseCase: QueryAuditEventsUseCase,
    private readonly getAuditEventUseCase: GetAuditEventUseCase
  ) {}

  @Post('interno/eventos-de-auditoria')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ProxyAuthGuard, AuditConsumerGuard)
  @UseEncryptionV2(null, null)
  @ApiOperation({
    summary: 'Registra un evento de auditoría servicio-a-servicio',
    description: 'La correlación y el identificador se generan en el contexto del servicio.'
  })
  @ApiResponseDoc({
    status: HttpStatus.CREATED,
    schema: {
      example: {
        mensaje: 'Operación exitosa.',
        folio: 'synthetic-correlation',
        resultado: { id: '65a160800000000000000001' }
      }
    }
  })
  @ApiResponseDoc({ status: HttpStatus.BAD_REQUEST, description: 'Payload inválido o propiedad no permitida.' })
  @ApiResponseDoc({ status: HttpStatus.CONFLICT, description: 'La clave ya fue registrada por el consumidor.' })
  async registerAuditEvent(
    @Body() body: CreateAuditEventDto,
    @Req() request: AuditRequest
  ): Promise<{ id: string }> {
    const idConsumidor = request.auditPrincipal?.idConsumidor;
    const idCorrelacion = correlator.getId();
    if (!idConsumidor || !idCorrelacion) throw new ServiceUnavailableException('Servicio no disponible.');

    try {
      const result = await this.registerAuditEventUseCase.execute({
        idempotencyKey: body.claveIdempotencia,
        idConsumidor,
        moduleId: body.idModulo,
        identityContext: {
          userId: body.idUsuario,
          moduleId: body.idModulo,
          ...(body.nombre === undefined ? {} : { firstName: body.nombre }),
          ...(body.apellidoPaterno === undefined ? {} : { paternalSurname: body.apellidoPaterno }),
          ...(body.apellidoMaterno === undefined ? {} : { maternalSurname: body.apellidoMaterno })
        },
        action: body.tipoAccion,
        description: body.descripcion,
        idCorrelacion,
        ...(body.datosAnteriores === undefined ? {} : { previousState: body.datosAnteriores }),
        ...(body.datosActuales === undefined ? {} : { currentState: body.datosActuales })
      }, 'internal-audit-event');

      if (result.status !== 'recorded' || !result.auditId) {
        throw new ServiceUnavailableException('Servicio no disponible.');
      }
      return { id: result.auditId };
    } catch (error) {
      if (error instanceof DuplicateAuditEventError) {
        throw new ConflictException('El evento ya fue registrado.');
      }
      if (error instanceof InvalidAuditEventError) {
        throw new BadRequestException('Petición no válida.');
      }
      if (error instanceof AuditRequiredFailureError) {
        throw new ServiceUnavailableException('Servicio no disponible.');
      }
      throw error;
    }
  }

  @Post('api/bitacora')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ProxyAuthGuard, AuditConsumerGuard)
  @UseEncryptionV2(null, null)
  @ApiOperation({ summary: 'Devuelve los registros de la bitácora' })
  @ApiResponseDoc({ status: HttpStatus.OK })
  @ApiResponseDoc({ status: HttpStatus.NOT_FOUND })
  async queryAuditEvents(
    @Body() body: AuditQueryDto
  ): Promise<ApiResponse<ReturnType<typeof toLegacyAuditSummary>[]>> {
    try {
      const result = await this.queryAuditEventsUseCase.execute({
        moduleId: body.idModulo,
        ...(body.fechaInicio === undefined ? {} : { startDate: body.fechaInicio }),
        ...(body.fechaFin === undefined ? {} : { endDate: body.fechaFin }),
        ...(body.idUsuario === undefined ? {} : { userId: body.idUsuario })
      });
      if (result.status === 404 || result.result === undefined) {
        throw new NotFoundException('No existe informacion.');
      }
      return response(
        'OK',
        result.result.map(toLegacyAuditSummary),
        undefined,
        correlator.getId() || undefined
      );
    } catch (error) {
      if (error instanceof InvalidAuditQueryError) {
        throw new BadRequestException('Petición no válida.');
      }
      throw error;
    }
  }

  @Get('api/bitacora/:idBitacora')
  @UseGuards(ProxyAuthGuard, AuditConsumerGuard)
  @UseEncryptionV2(null, null)
  @ApiOperation({ summary: 'Devuelve un registro de la bitácora por id' })
  @ApiResponseDoc({ status: HttpStatus.OK })
  @ApiResponseDoc({ status: HttpStatus.NOT_FOUND })
  async getAuditEvent(
    @Param('idBitacora') id: string
  ): Promise<ReturnType<typeof toLegacyAuditEvent>> {
    try {
      const result = await this.getAuditEventUseCase.execute(id);
      if (result.status === 404 || result.result === undefined) {
        throw new NotFoundException('No existe informacion.');
      }
      return toLegacyAuditEvent(result.result);
    } catch (error) {
      if (error instanceof InvalidAuditQueryError) {
        throw new BadRequestException('Petición no válida.');
      }
      throw error;
    }
  }
}
