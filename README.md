# Study Planner

Agenda personal en español para convertir páginas, preguntas o ejercicios en sesiones diarias. Las áreas comparten las mismas horas disponibles. El cálculo y los documentos permanecen en el navegador.

[Abrir en GitHub Pages](https://rafaosunaa.github.io/study-planner/)

![Agenda de ejemplo en escritorio](docs/desktop.png)

## Primera jornada

1. Abre **Disponibilidad** y define un intervalo por día. Dos horas iguales significan descanso. El margen se indica en minutos.
2. Elige un área o crea una con **+**. Añade un objetivo con su cantidad y ritmo. Por ejemplo, 120 páginas a 12 páginas por hora equivalen a 10 horas. Deja vacío el día fijo si quieres repartirlo.
3. En **Reorganizar**, selecciona el alcance y el horizonte desde hoy. Comprueba los déficits y aplica la propuesta. El calendario muestra listas de día, semana o mes.
4. Pulsa una sesión para registrar unidades y minutos reales. La casilla completa todas las unidades con cero minutos registrados hasta que indiques el tiempo. Puedes corregir el registro desde la agenda. Reorganiza cuando cambien los datos.
5. Exporta una copia en Configuración. El modo local no sincroniza equipos. Al borrar los datos del navegador perderás el historial sin copia.

La demo opcional añade un área ficticia. Para retirarla, usa Configuración → Editar → Mover a papelera. Los objetivos de un área en la papelera se conservan para restaurarlos.

## Importación

Revisa siempre la vista previa. Se admite una lista de títulos, CSV UTF-8 sin cabecera o JSON con `{"schema":1,"rows":[["Tema A",120,"páginas",12]]}`. Columnas opcionales tras el título, en orden: cantidad, unidad, unidades por hora, fecha límite, fecha fija, hora, identificador externo. Usa fechas ISO. La clave externa debe ser única. Los duplicados se omiten, los cambios se hacen desde la biblioteca.

PDF propone el número de páginas si la primera contiene texto. DOCX propone párrafos. ICS admite eventos locales simples con inicio y fin dentro del día. Revisa manualmente formatos ambiguos y fechas. Un archivo por lote, máximo 20 MB, adjunto al primer elemento nuevo. Las copias incluyen adjuntos y carecen de cifrado. Protégelas.

## Desarrollo

Node 22.22.0 y npm 10. Ejecuta `npm ci`, `npm run dev` y abre la dirección indicada con la ruta `/study-planner/`. Para producción, `npm run check` ejecuta lint básico, TypeScript, pruebas de Node y Vite. Instala Chromium con `npx playwright install --with-deps chromium --only-shell` y ejecuta `npm run e2e`. La prueba usa el build mediante Vite Preview en el puerto 4173.

En un repositorio público, selecciona GitHub Actions en Settings → Pages. El flujo de main verifica la aplicación y publica únicamente dist. Para otro nombre ajusta BASE_PATH y la ruta de pruebas. El service worker almacena recursos estáticos. Cierra las pestañas anteriores para activar una actualización.

## Diseño y límites

React, TypeScript, Vite e IndexedDB. [Motor](docs/planner.md) · [Esquema](docs/data-schema.md) · [Pruebas](docs/requirements.md) · [Pendientes](docs/backlog.md) · [Vista móvil](docs/mobile.png).

Primera versión. Horas orientativas dentro de la jornada civil completa, sin descontar automáticamente el reloj actual. Ajusta la excepción del día cuando empieces tarde. Los bloqueos manuales pueden causar conflictos. Las dependencias se programan a partir del día siguiente. No hay sincronización, OCR, corrección de test ni predicción de notas.

El proyecto no concede por ahora licencia de reutilización. Dependencias directas según sus paquetes: React, React DOM, Zod, Papa Parse y fflate (MIT), idb y lucide-react (ISC), PDF.js (Apache-2.0).
