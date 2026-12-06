# Contract: Navegación por rol

La matriz de módulos de la SPA debe cumplir estas asignaciones:

| Módulo | Cliente | Asesor | Gerencia |
|---|---:|---:|---:|
| Catálogo | Sí | No | No |
| Añadir Producto | No | No | No |
| Identificación IA | Sí | No | No |
| Campañas | No | No | Sí |
| Publicaciones | No | No | Sí |

Para cada módulo no autorizado, el botón no se muestra y la navegación a su URL termina en el primer módulo permitido del rol. Para asesor y gerencia, ese módulo es Dashboard.

Los módulos no mostrados en esta tabla conservan las asignaciones existentes.
