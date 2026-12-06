# Quickstart: Validar módulos por rol

## Prerrequisitos

- Dependencias del proyecto instaladas.
- Usuarios de prueba de asesor, gerencia y cliente disponibles en la base de datos local.

## Validación automatizada

Ejecutar:

```bash
npm test
```

La prueba de navegación verifica que la matriz no asigne a gerencia Catálogo, Añadir Producto ni Identificación IA; que no asigne al asesor Campañas, Publicaciones, Catálogo ni Identificación IA; y que cliente conserve Catálogo e Identificación IA.

## Validación manual

1. Iniciar sesión como gerencia; confirmar que los tres módulos removidos no aparecen y que abrir sus rutas vuelve a Dashboard.
2. Iniciar sesión como asesor; confirmar que los cuatro módulos removidos no aparecen y que abrir sus rutas vuelve a Dashboard.
3. Iniciar sesión como cliente; confirmar que Catálogo e Identificación IA siguen disponibles.
