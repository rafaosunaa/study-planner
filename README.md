# Study Planner

Agenda personal en español para convertir páginas, preguntas o ejercicios en sesiones diarias. Las áreas comparten las mismas horas disponibles. El cálculo y los documentos permanecen en el navegador.

[Abrir en GitHub Pages](https://rafaosunaa.github.io/study-planner/)

![Agenda de ejemplo en escritorio](docs/desktop.png)

## Asignaturas y exámenes

1. Abre un área desde el menú lateral o desde **Mis objetivos**. Pulsa **Nueva asignatura** y escribe su nombre. Cada área mantiene su propia lista.
2. En **Añadir material**, selecciona varios archivos de hasta 20 MB cada uno, guarda una dirección web o pega texto. Clasifícalos por tipo. Guardar material no crea tareas. Los archivos idénticos dentro de la misma asignatura se reutilizan.
3. Pulsa **Añadir examen**. Solo necesita nombre y fecha. Puedes asociar el mismo recurso a varios exámenes y modificar la selección después. La fecha aparece en el calendario y la exportación ICS. La hora es informativa y no reserva un bloque de duración desconocida.
4. Si necesitas sesiones, usa **Preparar examen**, elige el material, estima minutos y revisa cómo encaja en el horario. También puedes crear objetivos medidos en páginas o ejercicios desde **Nuevo objetivo** y elegir una asignatura. **Importar** sigue disponible para convertir listas o documentos en tareas.
5. Exporta una copia JSON desde Configuración para conservar los materiales con la agenda. Los archivos están en el navegador y sujetos a su cuota. La web pública no aloja estos datos.

## Primera jornada

1. En **Hoy → Mi horario**, añade tantos tramos como necesites. Horas iguales indican descanso. Una excepción reemplaza el día entero. Por defecto no hay horas reservadas.
2. Pulsa **Nuevo → Nuevo objetivo**. Selecciona examen, actividad u otro, escribe el nombre y la fecha, añade partes y revisa el cálculo. En un examen puedes reservar tiempo para temas sin concretar. Al añadir una parte conocida baja el contador de estimadas.
3. Comprueba el reparto antes de aplicarlo. La duración del horizonte nunca acorta el cálculo de un plazo activo. Usa **Actualizar plan** para comparar la carga o elegir un área. Los bloques fijos se mantienen.
4. En **Hoy**, pulsa **Empezar**. Elige un arranque de 10 minutos o bloques de 25 o 50. Al terminar indica las unidades o la página alcanzada. Valora tu recuerdo para proponer repasos. Completar directamente deja el tiempo real sin medir.
5. Usa **Hoy tengo menos tiempo** para limitar la jornada sin cambiar la semana. Al volver tras días sin abrir, revisa qué sesiones completaste. Deshacer inmediato recupera la instantánea anterior. Deshacer último plan solo modifica asignaciones.
6. Ve a **Configuración** para exportar una copia con adjuntos y registros. Los datos se guardan en este navegador. Cambiar de perfil o eliminar el almacenamiento requiere restaurar una copia. Para recibir avisos importa el ICS en un calendario y vuelve a exportar cuando cambie el plan.

En móvil usa el engranaje para abrir los ajustes. En escritorio están al pie del menú lateral. La demo opcional añade un área ficticia que se puede retirar desde Editar área → Mover a papelera.

## Academia

En **Mis objetivos → Calendario de academia**, pega una línea por fecha, por ejemplo, «Tema 1; 40 páginas; 21/12». Selecciona el año de inicio y revisa los cambios propuestos. Los títulos deben ser únicos dentro del área. Una fila sin cantidad propone tres horas. Las fechas repetidas se reconocen por el nombre y el área para actualizar sin duplicar registros.

## Importación

Revisa siempre la vista previa. Se admite una lista de títulos, CSV UTF-8 sin cabecera o JSON con `{"schema":1,"rows":[["Tema A",120,"páginas",12]]}`. Columnas opcionales tras el título, en orden: cantidad, unidad, unidades por hora, fecha límite, fecha fija, hora, identificador externo. Usa fechas ISO. La clave externa debe ser única. Los duplicados se omiten, los cambios se hacen desde la biblioteca.

PDF propone el número de páginas si la primera contiene texto. DOCX propone párrafos. ICS admite eventos locales simples con inicio y fin dentro del día. Revisa manualmente formatos ambiguos y fechas. Un archivo por lote, máximo 20 MB, adjunto al primer elemento nuevo. Las copias incluyen adjuntos y carecen de cifrado. Protégelas.

## Desarrollo

Node 22.22.0 y npm 10. Ejecuta `npm ci`, `npm run dev` y abre la dirección indicada con la ruta `/study-planner/`. Para producción, `npm run check` ejecuta lint básico, TypeScript, pruebas de Node y Vite. Instala Chromium con `npx playwright install --with-deps chromium --only-shell` y ejecuta `npm run e2e`. La prueba usa el build mediante Vite Preview en el puerto 4173.

En un repositorio público, selecciona GitHub Actions en Settings → Pages. El flujo de main verifica la aplicación y publica únicamente dist. Para otro nombre ajusta BASE_PATH y la ruta de pruebas. El service worker almacena recursos estáticos. A partir de esta versión, pulsa Actualizar ahora cuando la nueva versión esté lista.

## Diseño y límites

React, TypeScript, Vite e IndexedDB. [Motor](docs/planner.md) · [Esquema](docs/data-schema.md) · [Pruebas](docs/requirements.md) · [Pendientes](docs/backlog.md) · [Vista móvil](docs/mobile.png).

Versión 2. Horas orientativas dentro de la jornada civil completa, sin descontar automáticamente el reloj actual. Ajusta la excepción del día cuando empieces tarde. Los bloqueos manuales pueden causar conflictos. Las dependencias se programan a partir del día siguiente. No hay sincronización, OCR, corrección de test ni predicción de notas.

El proyecto no concede por ahora licencia de reutilización. Dependencias directas según sus paquetes: React, React DOM, Zod, Papa Parse y fflate (MIT), idb y lucide-react (ISC), PDF.js (Apache-2.0).

## Preparar y repasar un examen

En una asignatura, añade el temario, vincúlalo al examen y pulsa **Preparar examen**. Puedes elegir páginas, ejercicios, preguntas o minutos para cada recurso. En los PDF nuevos se intenta detectar la extensión localmente. Usa la numeración del archivo, incluida la portada. El porcentaje del examen pondera las unidades realizadas por el tiempo estimado de cada recurso. La alerta indica trabajo pendiente sin hueco en el plan actual.

Desde **Hoy**, abre el PDF de la sesión en su primera página prevista. El cronómetro se pausa al cerrar el diálogo y se recupera con **Retomar** mientras siga el mismo bloque. Registra el tiempo, deja una nota para continuar y, si quieres, escribe una ficha. Abre **Fichas de repaso** y pulsa **Guardar ronda** para aplicar las fechas. Otra vez programa mañana, Difícil en dos días y Bien en 3, 7, 15 o 30 días según los aciertos consecutivos. El historial de siete días suma los minutos registrados y excluye las estimaciones sin registrar.

### Recuperar el inicio

Si una instalación antigua se queda en la portada, abre [la ruta de recuperación](https://rafaosunaa.github.io/study-planner/?recuperar=1) en el mismo perfil. Con conexión, esta ruta evita la portada antigua y solicita activar la actualización disponible. No borres los datos del sitio. Si la agenda local no responde tras 12 segundos, cierra las demás pestañas y comprueba los permisos de almacenamiento y JavaScript del sitio.
