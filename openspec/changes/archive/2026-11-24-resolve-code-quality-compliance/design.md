# Design

## Context

El cambio parte de una aplicación NestJS que ya tiene el contrato de catálogos
validado contra Java/Bruno. Los nombres de rutas, propiedades JSON, colecciones,
códigos y mensajes legacy son compatibilidad externa y no deben normalizarse.

La deuda identificada está en la implementación interna: `CatalogsController`
expone handlers con nombres en español, los adaptadores MongoDB y DocumentDB
repiten lógica de consulta/escritura y usan `any`, y tres archivos compilados de
`dist-tools/` están versionados aunque el script de herramientas los genera.

## Goals / Non-Goals

**Goals:**

- Aplicar la convención de nombres en inglés únicamente a clases, métodos,
  funciones, variables y tipos internos.
- Hacer explícita la tipificación de documentos, filtros, ordenamientos y
  resultados de persistencia.
- Compartir la lógica de catálogo que no depende del ciclo de vida de cada
  conexión, manteniendo separados MongoDB y DocumentDB como adaptadores.
- Mantener los artefactos compilados fuera del control de versiones y conservar
  una forma reproducible de generarlos.
- Probar que el contrato HTTP y la arquitectura no cambian.

**Non-Goals:**

- Cambiar rutas, casing legacy, payloads, nombres de campos JSON o envelopes.
- Cambiar consultas, filtros, ordenamientos, semántica de escritura o
  transacciones de compensación.
- Cambiar dependencias corporativas, configuración de base de datos o cifrado.
- Crear una nueva capacidad funcional o modificar las especificaciones
  existentes; por eso este cambio usa `skip_specs`.

## Decisions

### Renombrar solo símbolos internos

Los handlers del controlador recibirán nombres en inglés y conservarán sus
decorators `@Get`, `@Put` y `@Post` con las rutas exactas. Las referencias de
metadatos en las pruebas se actualizarán al nuevo símbolo.

No se traducirán `id`, `descripcion`, `activo`, nombres de colecciones,
segmentos de ruta ni valores de respuesta: son parte del contrato legacy.

**Alternativa descartada:** traducir las rutas o las propiedades de DTO. Podría
romper consumidores y contradice el inventario contractual de catálogos.

### Extraer soporte tipado de persistencia por composición

Se añadirá soporte reutilizable en infraestructura para las operaciones que son
iguales entre motores: construcción de filtros y ordenamientos, consultas
especiales de identificaciones/estatus, mapeo de documentos y operaciones de
divisa. Los repositorios conservarán sus resolvers de colección y ciclo de vida
de conexión, e invocarán ese soporte con colecciones tipadas.

Los tipos de MongoDB (`Document`, `Filter`, `Sort`, `Collection` o equivalentes
compatibles con la versión instalada) sustituirán `any`. Cuando una consulta
requiera una forma específica de documento, se definirá un tipo local explícito
en infraestructura.

**Alternativa descartada:** una clase base que controle ambas conexiones. Haría
que el ciclo de vida de `MongoClient` y la conexión proporcionada por Mongoose
queden acoplados y ocultaría diferencias operativas entre los adaptadores.

### Tratar los artefactos compilados como salidas reproducibles

`dist-tools/` se agregará a `.gitignore` y sus archivos actualmente versionados
se retirarán del repositorio. `pnpm build:tools` continuará siendo la fuente de
generación para `test:contract` y `test:parity`; no se copiará código compilado
de vuelta a `src/`.

**Alternativa descartada:** mantener los archivos compilados versionados para
facilitar ejecuciones directas. Esto permite divergencia entre TypeScript y
JavaScript generado y contradice la regla de no editar salidas manualmente.

### Verificar primero compatibilidad y después calidad estructural

Se conservarán las pruebas HTTP y contractuales existentes, se actualizarán
solo sus referencias a símbolos renombrados y se añadirán comprobaciones de
tipos/arquitectura y de ausencia de artefactos versionados. La prueba Bruno
seguirá leyendo la colección externa y los fixtures Java/Portal-Divisas
permanecerán sin cambios.

## Risks / Trade-offs

- **[Risk]** Un renombrado puede afectar metadatos reflejados por pruebas o
  integraciones internas. **Mitigation:** conservar decorators y rutas, buscar
  todas las referencias al símbolo y ejecutar `pnpm test`.
- **[Risk]** Una tipificación demasiado estricta puede modificar sin intención
  la forma de una consulta MongoDB. **Mitigation:** preservar los pipelines
  actuales y ejecutar pruebas de mapper, contrato y composición.
- **[Risk]** La extracción compartida puede ocultar diferencias entre MongoDB y
  DocumentDB. **Mitigation:** mantener los adaptadores de conexión separados y
  probar ambos caminos de composición.
- **[Risk]** `test:contract` depende de la colección Bruno externa y genera
  `dist-tools/`. **Mitigation:** documentar la precondición existente, ignorar
  la salida y verificar que el árbol Git permanezca limpio después de retirar
  los artefactos generados.

## Migration Plan

1. Renombrar símbolos internos y actualizar referencias de pruebas sin cambiar
   decorators ni rutas.
2. Introducir soporte tipado compartido y migrar los dos repositorios,
   preservando sus conexiones y comportamiento.
3. Actualizar `.gitignore` y retirar los archivos generados versionados.
4. Ejecutar type-check, arquitectura, suite unitaria, contrato Bruno y la
   compilación de herramientas cuando la colección externa esté disponible.
5. Si falla la verificación contractual o de paridad, revertir únicamente el
   refactor y restaurar los artefactos generados solo localmente mediante los
   comandos oficiales; no restaurarlos al control de versiones.
