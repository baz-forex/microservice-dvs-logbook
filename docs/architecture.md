# Domain-Driven Design (DDD) en NestJS

> Guía de consulta técnica y material de apoyo para una presentación.

## 1. ¿Qué es DDD?

**Domain-Driven Design (DDD)**, o Diseño Guiado por el Dominio, es un enfoque de diseño de software que toma como eje central las reglas, conceptos y necesidades del negocio, en lugar de las tecnologías utilizadas.

En NestJS facilita la construcción de aplicaciones desacopladas, mantenibles y fáciles de probar, especialmente en microservicios con reglas de negocio complejas. DDD no es un framework ni una estructura obligatoria de carpetas.

## 2. Arquitectura tradicional vs. DDD

| Arquitectura tradicional por capas | Diseño orientado al dominio |
| --- | --- |
| Controller → Service → Repository → Database | Presentation → Application → Domain |
| Organización principalmente técnica | Organización alrededor de capacidades del negocio |
| Los servicios pueden acumular responsabilidades | Las reglas de negocio se expresan en el modelo de dominio |
| Puede acoplar la lógica a la persistencia | La persistencia se abstrae mediante contratos |

Una arquitectura tradicional también puede estar bien desacoplada; la diferencia esencial de DDD es la prioridad que da al modelado del negocio.

## 3. Capas de una implementación DDD en NestJS

| Capa | Responsabilidad |
| --- | --- |
| **Domain** | Entidades, Value Objects, invariantes, servicios y eventos de dominio. |
| **Application** | Casos de uso y orquestación de operaciones. |
| **Infrastructure** | MongoDB, Mongoose, APIs externas, mensajería y persistencia. |
| **Presentation** | Controllers, endpoints HTTP y DTOs de entrada y salida. |

```mermaid
flowchart TD
    P[Presentation] --> A[Application]
    A --> D[Domain]
    I[Infrastructure] --> D
    I -. Implementa puertos de aplicación cuando corresponde .-> A
```

El diagrama representa dependencias de código, no el orden temporal de ejecución. El dominio no depende de NestJS, Mongoose ni de infraestructura. Los puertos pueden residir en dominio o aplicación según su responsabilidad. Esta separación es una opción frecuente, no una exigencia de DDD.

## 4. Estructura de carpetas

Ejemplo de un microservicio bancario de transferencias con NestJS y MongoDB:

```text
src/
├── transfers/
│   ├── domain/
│   │   ├── entities/
│   │   │   └── transfer.entity.ts
│   │   ├── value-objects/
│   │   │   └── amount.vo.ts
│   │   ├── repositories/
│   │   │   └── transfer.repository.ts
│   │   └── exceptions/
│   ├── application/
│   │   └── use-cases/
│   │       ├── create-transfer.use-case.ts
│   │       └── get-transfer.use-case.ts
│   ├── infrastructure/
│   │   └── persistence/
│   │       ├── schemas/
│   │       ├── mappers/
│   │       └── mongo-transfer.repository.ts
│   ├── presentation/
│   │   ├── controllers/
│   │   └── dtos/
│   └── transfers.module.ts
└── main.ts
```

## 5. Ejemplo práctico

### Domain: entidad

Las reglas de negocio se definen sin depender de NestJS ni Mongoose. En este ejemplo el importe se expresa en centavos de una moneda con dos decimales para evitar errores de punto flotante.

```typescript
export class Transfer {
  constructor(
    public readonly id: string,
    public readonly amountInCents: number,
  ) {
    if (!Number.isSafeInteger(amountInCents) || amountInCents <= 0) {
      throw new Error('El monto debe ser válido y mayor a cero');
    }
  }
}
```

### Domain: contrato del repositorio

```typescript
export interface TransferRepository {
  save(transfer: Transfer): Promise<void>;
}
```

El dominio establece el contrato sin conocer cómo se almacena la información.

### Application: caso de uso

```typescript
export class CreateTransferUseCase {
  constructor(
    private readonly repository: TransferRepository,
  ) {}

  async execute(id: string, amountInCents: number): Promise<void> {
    const transfer = new Transfer(id, amountInCents);
    await this.repository.save(transfer);
  }
}
```

### Infrastructure: implementación del repositorio

```typescript
@Injectable()
export class MongoTransferRepository implements TransferRepository {
  constructor(
    @InjectModel('Transfer')
    private readonly model: Model<TransferDocument>,
  ) {}

  async save(transfer: Transfer): Promise<void> {
    await this.model.create({
      id: transfer.id,
      amountInCents: transfer.amountInCents,
    });
  }
}
```

### Presentation: controller

```typescript
@Controller('transfers')
export class TransferController {
  constructor(
    private readonly createTransfer: CreateTransferUseCase,
  ) {}

  @Post()
  async create(@Body() dto: CreateTransferDto) {
    await this.createTransfer.execute(dto.id, dto.amountInCents);
  }
}
```

### NestJS: inyección de dependencias

Las interfaces de TypeScript no existen en tiempo de ejecución. NestJS puede vincularlas a implementaciones mediante tokens y custom providers. Por ejemplo, en la configuración del módulo:

```typescript
export const TRANSFER_REPOSITORY = Symbol('TRANSFER_REPOSITORY');

// Dentro de providers del módulo:
const providers = [
  {
    provide: TRANSFER_REPOSITORY,
    useClass: MongoTransferRepository,
  },
  {
    provide: CreateTransferUseCase,
    useFactory: (repository: TransferRepository) =>
      new CreateTransferUseCase(repository),
    inject: [TRANSFER_REPOSITORY],
  },
];
```

Así el caso de uso puede permanecer independiente del framework.

**Alcance del ejemplo:** los fragmentos son ilustrativos, no un proyecto ejecutable completo. Faltan imports, módulo, registro del schema de Mongoose, DTOs, validación y mapeo de excepciones. Tampoco representan una transferencia bancaria real: se necesitarían controles de autorización, consistencia de saldos, idempotencia, auditoría y manejo transaccional, entre otros requisitos.

## 6. Flujo de una petición

```mermaid
sequenceDiagram
    participant C as Cliente HTTP
    participant P as TransferController
    participant A as CreateTransferUseCase
    participant D as Transfer Entity
    participant R as MongoTransferRepository
    participant M as MongoDB
    C->>P: POST /transfers
    P->>A: execute(id, amountInCents)
    A->>D: Crear y validar entidad
    D-->>A: Entidad válida
    A->>R: save(transfer) mediante contrato
    R->>M: Persistir
    M-->>R: Confirmación
    R-->>A: Operación completada
    A-->>P: Resultado
    P-->>C: Respuesta HTTP
```

El caso de uso interactúa con la entidad y posteriormente con el repositorio a través de su contrato. La implementación concreta se resuelve mediante inyección de dependencias.

## 7. Conceptos fundamentales de DDD

| Concepto | Descripción | Ejemplo bancario |
| --- | --- | --- |
| Entity | Objeto con identidad propia. | Cuenta bancaria |
| Value Object | Objeto definido por sus valores, sin identidad propia; normalmente inmutable. | Dinero, CLABE |
| Aggregate | Conjunto de objetos con una frontera de consistencia. | Cuenta y sus límites operativos |
| Aggregate Root | Entidad que controla las invariantes del agregado. | Cuenta |
| Repository | Abstracción para recuperar y persistir agregados. | AccountRepository |
| Domain Service | Operación de negocio que no pertenece naturalmente a una entidad o Value Object. | Cálculo de comisiones |
| Domain Event | Hecho significativo ocurrido en el dominio. | TransferCompleted |
| Bounded Context | Límite dentro del cual un modelo tiene significado específico. | Divisas, créditos, inversiones |
| Ubiquitous Language | Lenguaje compartido entre desarrolladores y especialistas del negocio. | Saldo disponible, liquidación |

### Diseño estratégico y táctico

- **Estratégico:** identifica dominios, subdominios, Bounded Contexts, sus relaciones (Context Map) y el lenguaje ubicuo.
- **Táctico:** implementa el modelo mediante entidades, Value Objects, agregados, repositorios, servicios y eventos de dominio.

Un Bounded Context no equivale necesariamente a un microservicio; su relación depende de las necesidades y límites del sistema.

## 8. DDD vs. Clean Architecture vs. arquitectura hexagonal

| Enfoque | Objetivo principal |
| --- | --- |
| DDD | Modelar correctamente el negocio. |
| Clean Architecture | Organizar responsabilidades y orientar las dependencias hacia las políticas de negocio. |
| Arquitectura hexagonal | Aislar la lógica mediante puertos y adaptadores. |
| NestJS | Proporcionar un framework para construir aplicaciones backend. |

Son enfoques complementarios, pero no equivalentes. Es posible aplicar DDD junto con Clean Architecture, arquitectura hexagonal y principios SOLID.

## 9. ¿Cuándo utilizar DDD?

**Conviene cuando:**

- Existen reglas de negocio complejas o cambiantes.
- Se desarrollan sistemas bancarios, financieros o empresariales.
- Hay colaboración continua con especialistas del negocio.
- Se requiere evolucionar y probar la lógica de manera independiente de la infraestructura.

**Puede ser excesivo cuando:**

- El microservicio realiza únicamente CRUD sencillo.
- El dominio no tiene invariantes ni comportamiento significativo.
- Las abstracciones introducen más complejidad de la que resuelven.

Para microservicios empresariales con NestJS y Mongoose, una combinación de DDD, arquitectura hexagonal y SOLID puede ser adecuada cuando la complejidad del dominio lo justifica.

## 10. Guía rápida para la sesión de presentación

| Bloque | Tiempo sugerido | Mensaje clave |
| --- | --- | --- |
| Introducción | 2 min | DDD pone al negocio en el centro. |
| Arquitectura y capas | 3 min | Separar dominio, aplicación, infraestructura y presentación. |
| Ejemplo con NestJS | 5 min | Mostrar entidad, caso de uso, repositorio e inyección. |
| Conceptos estratégicos y tácticos | 3 min | DDD es más que una estructura de carpetas. |
| Comparación y criterios de adopción | 2 min | No todos los microservicios necesitan DDD completo. |

### Preguntas frecuentes

**¿DDD requiere CQRS?** No. CQRS es un patrón complementario y opcional.

**¿Puedo cambiar MongoDB por otra base de datos?** En principio, sí, sustituyendo el adaptador y ajustando las diferencias de persistencia, sin modificar las reglas del dominio cuando se conserva el contrato.

**¿Dónde van las validaciones?** El DTO valida el formato de entrada; el dominio protege las invariantes del negocio independientemente del canal de entrada.

**¿Cómo pruebo el dominio?** Con pruebas unitarias sin iniciar NestJS ni conectarse a MongoDB. Para los casos de uso se pueden usar repositorios en memoria o mocks; para infraestructura, pruebas de integración.

## 11. Conclusión

**NestJS y MongoDB deben ser herramientas al servicio del negocio, no dependencias directas de sus reglas.**

El valor de DDD no está en crear más carpetas, sino en expresar correctamente el negocio, proteger sus invariantes y facilitar su evolución.

## 12. Referencias recomendadas

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*.
- Vaughn Vernon, *Implementing Domain-Driven Design*.
- [Documentación de NestJS: Custom providers](https://docs.nestjs.com/fundamentals/custom-providers).
- [Documentación de NestJS: MongoDB](https://docs.nestjs.com/techniques/mongodb).

Los diagramas utilizan Mermaid; se visualizan en editores Markdown compatibles. En otros editores se muestran como código fuente.
