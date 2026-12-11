# Spec Delta

## MODIFIED Requirements

### Requirement: Redactar y limitar datos sensibles

El sistema SHALL minimizar y proteger PII en eventos, respuestas, logs y
fixtures, aplicando límites de tamaño y reglas de contenido antes de persistir
datos de entrada.

#### Scenario: Payload con contenido no permitido
- **WHEN** un campo de texto o documento contiene contenido que puede alterar una consulta o excede las restricciones aprobadas
- **THEN** el sistema rechaza o limita el valor según la política aprobada y no persiste una representación interpretable como operador

#### Scenario: Registro operativo
- **WHEN** se emite un log de una operación de auditoría
- **THEN** se conservan únicamente `idCorrelacion`, operación, estado, status, latencia y resultado de redacción, sin incluir tokens, credenciales, PII no necesaria ni cuerpos sensibles completos

### Requirement: Usar headers canónicos de Bitácora

Las operaciones de Bitácora SHALL usar `x-id-consumidor` para identificar al
consumidor y `x-id-correlacion` para correlacionar la solicitud, sin aceptar
los nombres legacy ni headers de solicitud o traza como transporte.

#### Scenario: Solicitud con headers canónicos
- **WHEN** una solicitud autenticada contiene `x-id-consumidor` autorizado y `x-id-correlacion`
- **THEN** la operación SHALL usar esos valores para autorización y correlación, sin leer headers legacy, `x-id-solicitud` ni `x-id-traza`

#### Scenario: Correlación ausente
- **WHEN** una solicitud autenticada contiene `x-id-consumidor` autorizado pero no contiene `x-id-correlacion`
- **THEN** el servicio SHALL generar una correlación en la frontera y SHALL propagarla como `x-id-correlacion`

#### Scenario: Identificador de consumidor legacy sin el canónico
- **WHEN** una solicitud contiene `consumerId` sin `x-id-consumidor`
- **THEN** el servicio SHALL rechazarla y SHALL NOT ejecutar la operación de Bitácora

#### Scenario: Correlación legacy sin la canónica
- **WHEN** una solicitud autorizada contiene `x-correlation-id` pero no contiene `x-id-correlacion`
- **THEN** el servicio SHALL ignorar el valor legacy, generar una correlación canónica y propagarla como `x-id-correlacion`; el header legacy SHALL NOT sustituir al canónico ni impedir la operación

#### Scenario: Headers de solicitud o traza no soportados
- **WHEN** una solicitud contiene `x-id-solicitud` o `x-id-traza`
- **THEN** el servicio SHALL ignorar o eliminar esos headers y SHALL NOT generarlos, propagarlos, devolverlos ni usarlos para autorización, correlación u observabilidad
