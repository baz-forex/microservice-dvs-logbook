import './config/config';
import { validateEnv } from './validate-env';

// Este módulo se importa antes que las demás dependencias de AppModule para que
// una configuración inválida detenga el arranque antes de componer módulos dinámicos.
validateEnv(process.env);
