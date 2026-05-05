# 4Patitas Pet Shop – Inventario + Tienda + Facturación (HTML/JS)

Sistema liviano hecho con **HTML, CSS y JavaScript puro** (sin backend) para gestionar:

- 📦 **Inventario** (CRUD, importación/exportación CSV, alerta de stock bajo)
- 🛍️ **Tienda** (catálogo, carrito, cálculo de IVA)
- 🧾 **Facturación** (clientes, generación de factura imprimible/PDF, numeración secuencial)
- 📈 **Reportes** (ventas últimos 7 días, top productos, stock bajo)
- ⚙️ **Configuración** (nombre de tienda, RIF, IVA, moneda, logo)

> Los datos se almacenan en **LocalStorage** del navegador. Para uso multiusuario o en red, se recomienda migrar a un backend (por ejemplo, Node/Express + SQLite/PostgreSQL).

## Estructura

```
4patitaspetsshop/
├─ index.html
├─ styles.css
├─ app.js
└─ assets/
   └─ logo-4patitas.jpg  (coloca aquí tu logo)
```

## Cómo ejecutarlo

1. Copia la carpeta `4patitaspetsshop` completa a tu PC.
2. Pon tu archivo de logo dentro de `assets/` y nómbralo `logo-4patitas.jpg` (o ajusta la ruta en **Configuración**).
3. Abre `index.html` en tu navegador (Chrome/Edge/Firefox). ¡Listo!

## Importar/Exportar inventario (CSV)
- **Exportar**: botón "Exportar CSV" en Inventario.
- **Importar**: botón "Importar CSV" (cabeceras esperadas):

```
sku,name,category,cost,price,stock,minStock,image,description
ALIM-009,Croquetas x1kg,Alimentos,3,5.2,30,3,assets/croq1kg.jpg,Alimento premium
```

## Facturación
- Agrega productos al carrito → **Continuar** → selecciona cliente o crea uno → **Generar factura**.
- La factura abre en un modal con opción **Imprimir/PDF** (usa la impresora PDF del navegador).

## Configuración
- Define **IVA** (por defecto 16%), **moneda** (VES/USD), datos de tienda y **ruta del logo**. El logo se usa en el encabezado y en las facturas.

## Nota sobre el logo
- Tu archivo cargado se llama `logo 4 patitas.jpg`. Renómbralo a `logo-4patitas.jpg` y colócalo en `assets/`.
- También puedes mantener el nombre con espacios y en **Configuración** escribir exactamente `assets/logo 4 patitas.jpg`.

## Limitaciones y próximas mejoras
- Almacena datos en LocalStorage (no compartido entre dispositivos/usuarios).
- Sin control de roles/usuarios ni auditoría.
- No hay impuestos múltiples ni control de series de facturas por sucursal.

**Ideas de mejora**: autenticación, múltiples tasas de IVA, descuentos por línea, lector de código de barras (WebUSB/WebSerial), PWA offline, conexión a impresora térmica, backend REST.
