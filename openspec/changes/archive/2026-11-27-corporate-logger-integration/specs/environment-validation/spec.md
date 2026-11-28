# Spec Delta

## MODIFIED Requirements

### Requirement: Los caminos productivos declaran sus dependencias corporativas

El servicio SHALL validar las variables requeridas por los caminos productivos
de proxy, seguridad y criptografía, SHALL conservar los aliases legacy de
headers y SHALL exigir las variables de monitoreo cuando el envío no esté
deshabilitado explícitamente.

#### Scenario: Proxy y criptografía productivos

- **WHEN** un ambiente productivo habilita los módulos corporativos y carece de una variable requerida de proxy, seguridad o criptografía
- **THEN** el arranque falla antes de atender solicitudes

#### Scenario: Alias legacy de headers

- **WHEN** se configura un nombre legacy de header y no existe el nombre canónico equivalente
- **THEN** el servicio conserva el alias como nombre efectivo para Portal-Divisas

#### Scenario: Monitoreo explícitamente deshabilitado

- **WHEN** `AWS_LOG_ENABLED` contiene exactamente la cadena `false`
- **THEN** el servicio no registra el módulo de monitoreo ni exige `AWS_LOG_REGION`, `AWS_LOG_BUCKET`, `AWS_LOG_PREFIX`, `AWS_LOG_MAX_SIZE` o `TEMP_FILES_PATH`

#### Scenario: Monitoreo habilitado

- **WHEN** `AWS_LOG_ENABLED` no contiene exactamente la cadena `false`, incluido cuando está ausente o contiene `true`
- **THEN** `AWS_LOG_REGION`, `AWS_LOG_BUCKET`, `AWS_LOG_PREFIX`, `AWS_LOG_MAX_SIZE` y `TEMP_FILES_PATH` deben estar configuradas y ser utilizables

#### Scenario: Intervalo de carga con default corporativo

- **WHEN** el monitoreo está habilitado y `AWS_LOG_UPLOAD_INTERVAL` está ausente
- **THEN** el servicio usa el intervalo default documentado por el paquete corporativo sin tratarlo como credencial
