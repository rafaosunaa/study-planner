# Persistencia compatible

IndexedDB guarda la instantánea bajo current. Al abrir una instantánea de la primera versión, la aplicación almacena la copia original bajo before-v2 antes de guardar nuevos datos. Hay un botón para exportarla desde Configuración. El formato JSON sigue siendo schema 1 con campos adicionales opcionales al leer.

El objetivo se identifica por bundle. Cada parte mantiene su propio id, cantidad, unidades y fase. Los registros antiguos sin bundle siguen funcionando como objetivos de una parte. Las sesiones y el progreso enlazan con el id de parte. Una franja principal y una lista extra por día forman el horario. Una excepción y sus tramos especiales lo sustituyen por completo. Las revisiones contienen asignaciones. Deshacer inmediato recupera la instantánea anterior y solo está disponible en memoria.

El temporizador persiste su marca de inicio y segundos acumulados en almacenamiento local del navegador, separado del historial de estudio confirmado. No se incluyen intervalos en curso en las copias.

## Organización académica

Las colecciones courses, exams y materials se inicializan vacías al leer copias antiguas. Los objetivos heredados conservan su contenido, identificadores y progreso. No se infieren asignaturas a partir de texto libre. Una asignatura pertenece a un área y contiene recursos y exámenes. Cada examen almacena referencias a los materiales elegidos. Las tareas pueden enlazar courseId, examId y materialId. La validación rechaza relaciones entre asignaturas distintas. Quitar un recurso elimina sus referencias y conserva el progreso. Las copias JSON incluyen los adjuntos en base64.
