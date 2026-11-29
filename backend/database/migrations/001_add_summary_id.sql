-- Only needed if schema.sql was run before summary_id was added to it.
-- New databases already have this column. Running this file again changes nothing.
-- The table must be empty because existing rows would have no summary_id.

ALTER TABLE machine_metrics
  ADD COLUMN IF NOT EXISTS summary_id uuid NOT NULL UNIQUE;
