# corporate-integration-verification Specification

## Purpose

Verificar localmente la integración corporativa de Logbook mediante escenarios
reproducibles y fixtures sintéticos, preservando auditoría, autorización,
persistencia y diagnóstico sanitizado.

## Requirements

### Requirement: La verificación debe declarar versiones y sustituciones
La suite SHALL comprobar imports y composición con dependencias instaladas y reportar versiones, comandos y resultados. MUST distinguir paquetes reales, dobles y revisión estática sin certificar releases ni persistencia productiva.

#### Scenario: Integración disponible
- **WHEN** se compila y ejecuta la composición local
- **THEN** los imports se resuelven y el reporte identifica versiones y componentes sustituidos

#### Scenario: API incompatible
- **WHEN** una API requerida no está disponible
- **THEN** la verificación falla sin modificar paquetes compilados ni simular compatibilidad

### Requirement: La comparación debe conservar los contratos de Logbook
La suite SHALL comparar headers, envelopes, status, versionado, validación y serialización con fixtures locales trazables. MUST preservar las diferencias de auditoría y correlación de Logbook y usar únicamente normalizaciones documentadas.

#### Scenario: Resultados de auditoría
- **WHEN** se ejecutan éxito, autorización rechazada, validación, inexistencia y error interno
- **THEN** los resultados coinciden con los fixtures y el contrato local de Logbook

#### Scenario: Divergencia sintética
- **WHEN** un campo contractual cambia fuera de las normalizaciones permitidas
- **THEN** la suite falla e identifica Logbook y el campo divergente

#### Scenario: Ejecución aislada
- **WHEN** se ejecuta la comparación
- **THEN** no se invoca ni modifica SUPERVISER

### Requirement: Las regresiones deben comprobar seguridad y persistencia
La suite SHALL verificar autorización previa al caso de uso, integración de cifrado con material sintético, errores sanitizados, redacción y persistencia con adaptadores controlados. MUST preservar los contratos legacy y de coordinación existentes.

#### Scenario: Acceso rechazado
- **WHEN** la integración rechaza autenticación, acceso o consumidor
- **THEN** no se ejecuta el caso de uso ni se persisten eventos

#### Scenario: Datos protegidos
- **WHEN** se procesa un round-trip real con material sintético
- **THEN** los campos protegidos conservan los datos esperados y el envelope permanece legible

#### Scenario: Marcadores sensibles
- **WHEN** solicitudes, respuestas o excepciones contienen marcadores sensibles
- **THEN** el diagnóstico los excluye y conserva sólo correlación y metadata operativa permitida

### Requirement: Las comprobaciones deben expresar disponibilidad comprobada
La suite SHALL distinguir configuración incompleta y dependencias disponibles, fallidas o no configuradas. MUST separar health básico de comprobaciones de persistencia o servicios externos.

#### Scenario: Estados controlados
- **WHEN** se ejercitan los estados disponible, fallido y no configurado
- **THEN** cada check informa el estado observado sin afirmar disponibilidad productiva

### Requirement: El cierre debe registrar resultados y límites reproducibles
El reporte SHALL incluir build, type-check, lint, arquitectura, suites locales unitarias, HTTP, contrato, persistencia, configuración, health, Swagger y smoke. MUST documentar reversión del diff y cualquier alcance de Mongo local, sin contabilizar omisiones como éxitos.

#### Scenario: Evidencia incompleta
- **WHEN** una comprobación requerida falla o no se ejecuta
- **THEN** la adopción permanece pendiente y el reporte identifica esa limitación
