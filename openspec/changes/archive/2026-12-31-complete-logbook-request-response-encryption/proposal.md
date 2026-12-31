# Proposal

## Why

La integración actual declara cifrado para algunos campos, pero no cubre de
forma uniforme todos los requests y responses de los ocho endpoints. En
particular, `GET /api/bitacora/:idBitacora` devuelve un objeto plano que el
interceptor global envuelve después de la frontera criptográfica, por lo que su
`resultado` llega sin cifrar. Además, la metadata anidada del response se
registra con `AES_GCM`, aunque el contrato de respuestas exige `RSA_OAEP`.

## What Changes

- Definir y aplicar una matriz explícita de campos protegidos para request y
  response en los ocho endpoints de Logbook.
- Mantener `AES_GCM` para los campos funcionales de request.
- Aplicar `RSA_OAEP` al `resultado` y a los datos funcionales anidados de las
  respuestas.
- Corregir la frontera del GET legacy por identificador para que el envelope
  exista antes de ejecutar el cifrado.
- Evitar que `codigo`, `mensaje`, `folio`, `info`, `detalle`, status HTTP,
  correlación, tokens, headers y llaves sean cifrados.
- Agregar pruebas de metadata, round-trip, composición, respuestas raw,
  responses envueltos, errores y las ocho rutas HTTP.
- Actualizar el contrato y la guía de integración con los algoritmos y límites
  efectivos.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `logbook-audit`: todas las operaciones deben aplicar su política de cifrado
  declarada a request y response, incluyendo respuestas individuales legacy.
- `corporate-request-security`: la transformación criptográfica debe usar
  `AES_GCM` para request y `RSA_OAEP` para response, después de autenticación y
  autorización, sin transformar el envelope público.

## Impact

- `src/modules/logbook/presentation/logbook.controller.ts`
- `src/modules/logbook/presentation/logbook-encryption.interceptor.ts`
- `src/modules/logbook/presentation/logbook-crypto.dto.ts`
- Pruebas unitarias, de composición, HTTP y fixtures sintéticos
- `docs/contract/logbook-inventory.md`
- `docs/migration/corporate-integration.md`
- No se agregan dependencias, módulos de Catalogs ni cambios de persistencia.
