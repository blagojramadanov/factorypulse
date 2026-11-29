-- The five simulated machines. Run this file after schema.sql.
-- These values must match simulator/src/config.ts.
-- It can be run again: existing machines are updated, not duplicated.

INSERT INTO machines (id, name, ideal_rate_per_min, max_temperature)
VALUES
  ('M-01', 'CNC-Fräse 1',           12, 80),
  ('M-02', 'Drehmaschine 1',        15, 80),
  ('M-03', 'Spritzgussmaschine 1',  30, 70),
  ('M-04', 'Montageroboter 1',      24, 65),
  ('M-05', 'Verpackungsmaschine 1', 40, 60)
ON CONFLICT (id) DO UPDATE SET
  name               = EXCLUDED.name,
  ideal_rate_per_min = EXCLUDED.ideal_rate_per_min,
  max_temperature    = EXCLUDED.max_temperature;
