# Validación operativa de AWS DocumentDB

La selección `DATABASE_ENGINE=documentdb` y la composición del adaptador se
validan localmente mediante pruebas unitarias y mocks. Este repositorio **no
declara conectividad real con AWS DocumentDB**: no se ejecutó una prueba contra
un clúster, AWS Secrets Manager ni la red corporativa.

Antes de aprobar un despliegue real, el equipo de Operaciones debe aportar
evidencia de:

- acceso de red desde el entorno de ejecución al clúster DocumentDB;
- disponibilidad de `DOCUMENT_DB_URI` y `DOCUMENT_DB_DATABASE`;
- resolución de `DOCUMENT_DB_CREDENTIALS_SECRET` mediante el rol AWS asignado;
- existencia de `DOCUMENT_DB_CERTIFICATED_NAME` y de las partes de certificado
  que consume `@gs/documentdb`;
- `AWS_REGION`, `TEMP_FILES_PATH` y parámetros de conexión compatibles con el
  paquete corporativo;
- arranque, lectura y escritura controladas contra datos aprobados, además de
  cierre/rollback y ausencia de secretos en logs.

La evidencia debe quedar anexada al expediente operativo con fecha, entorno,
responsable y resultado. La validación local no sustituye estas comprobaciones.
