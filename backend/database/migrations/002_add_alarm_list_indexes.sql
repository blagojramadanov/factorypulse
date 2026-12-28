-- Indexes for the alarm list with pages and filters.
-- Only needed if schema.sql was run before these indexes were added to it.
-- It only adds indexes and changes no data. Running this file again changes nothing.
-- The events of an alarm already have an index (idx_alarm_events_alarm).

BEGIN;

CREATE INDEX IF NOT EXISTS idx_alarms_raised
  ON alarms (raised_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_alarms_machine_raised
  ON alarms (machine_id, raised_at DESC, id DESC);

COMMIT;
