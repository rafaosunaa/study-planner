# Persistencia compatible

IndexedDB guarda la instantánea bajo current. Al abrir una instantánea de la primera versión, la aplicación almacena la copia original bajo before-v2 antes de guardar nuevos datos. Hay un botón para exportarla desde Configuración. El formato JSON sigue siendo schema 1 con campos adicionales opcionales al leer.

El objetivo se identifica por bundle. Cada parte mantiene su propio id, cantidad, unidades y fase. Los registros antiguos sin bundle siguen funcionando como objetivos de una parte. Las sesiones y el progreso enlazan con el id de parte. Una franja principal y una lista extra por día forman el horario. Una excepción y sus tramos especiales lo sustituyen por completo. Las revisiones contienen asignaciones. Deshacer inmediato recupera la instantánea anterior y solo está disponible en memoria.

El temporizador persiste su marca de inicio y segundos acumulados en almacenamiento local del navegador, separado del historial de estudio confirmado. No se incluyen intervalos en curso en las copias.
