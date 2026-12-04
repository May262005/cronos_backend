-- Migración: horario_clases deja de depender de profesor_asignatura
-- y pasa a depender únicamente de asignacion_academica.
--
-- Contexto: profesor_asignatura / profesor_asignatura_grupo están vacías y
-- asignacion_academica es la fuente única de verdad (profesor, asignatura,
-- grupo y aula). La FK anterior impedía insertar los horarios generados por
-- el servicio Gene.

BEGIN;

-- 1. Quitar la FK que apunta a la tabla legacy profesor_asignatura.
ALTER TABLE horario_clases
  DROP CONSTRAINT IF EXISTS fk_horario_clases_profesor_asignatura_2;

-- 2. Renombrar la columna para que refleje la nueva fuente de datos.
ALTER TABLE horario_clases
  RENAME COLUMN id_profesor_asignatura TO id_asignacion_academica;

-- 3. Crear la nueva FK hacia asignacion_academica.
ALTER TABLE horario_clases
  ADD CONSTRAINT fk_horario_clases_asignacion_academica
  FOREIGN KEY (id_asignacion_academica)
  REFERENCES asignacion_academica(id)
  ON DELETE CASCADE;

COMMIT;
