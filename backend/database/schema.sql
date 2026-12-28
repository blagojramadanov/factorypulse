-- FactoryPulse database schema (PostgreSQL / Supabase)
-- Run this file once, then run seed.sql.
-- It never deletes anything. If the tables already exist, it stops with an error.

-- All or nothing: if one command fails, none of the changes are saved.
BEGIN;

-- Master data of the machines
CREATE TABLE machines (
  id                  text PRIMARY KEY,             -- for example 'M-01'
  name                text NOT NULL,
  ideal_rate_per_min  double precision NOT NULL CHECK (ideal_rate_per_min > 0),
  max_temperature     double precision NOT NULL     -- alarm limit in °C
);

-- One summary per machine per minute.
-- If the backend restarts mid-minute, there can be two rows for that minute.
-- Each row covers different seconds, so both rows are included in the OEE.
CREATE TABLE machine_metrics (
  id               integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  summary_id       uuid NOT NULL UNIQUE,            -- prevents duplicates when saving is repeated
  machine_id       text NOT NULL REFERENCES machines (id),
  bucket_start    timestamptz NOT NULL,            -- start of the minute
  avg_temperature  double precision NOT NULL,
  max_temperature  double precision NOT NULL,       -- highest measured value, not the limit
  avg_speed        double precision NOT NULL,       -- parts per minute
  running_seconds  integer NOT NULL CHECK (running_seconds >= 0),
  idle_seconds     integer NOT NULL CHECK (idle_seconds >= 0),
  error_seconds    integer NOT NULL CHECK (error_seconds >= 0),
  total_parts      integer NOT NULL CHECK (total_parts >= 0),
  scrap_parts      integer NOT NULL CHECK (scrap_parts BETWEEN 0 AND total_parts)
);

-- Speeds up queries such as "the last 60 minutes of machine M-01"
CREATE INDEX idx_metrics_machine_time
  ON machine_metrics (machine_id, bucket_start DESC);

-- Current state of every alarm.
-- An alarm is open until it is both acknowledged and cleared.
CREATE TABLE alarms (
  id                  integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  machine_id          text NOT NULL REFERENCES machines (id),
  type                text NOT NULL CHECK (type IN ('TEMPERATURE_HIGH')),
  trigger_value       double precision NOT NULL,    -- measured value that raised the alarm
  threshold           double precision NOT NULL,    -- limit when the alarm was raised
  escalation_level    smallint NOT NULL DEFAULT 1 CHECK (escalation_level BETWEEN 1 AND 3),
  raised_at           timestamptz NOT NULL DEFAULT now(),
  next_escalation_at  timestamptz,                  -- NULL = no more escalation
  acknowledged_at     timestamptz,                  -- NULL = not acknowledged yet
  cleared_at          timestamptz                   -- NULL = not cooled down yet
);

-- Allows only one open alarm per machine and type.
-- Closed alarms are not part of this index, so a machine can have many of them.
CREATE UNIQUE INDEX uq_open_alarm
  ON alarms (machine_id, type)
  WHERE acknowledged_at IS NULL OR cleared_at IS NULL;

-- Speeds up the alarm list: newest first, with a time range and for one machine
CREATE INDEX idx_alarms_raised
  ON alarms (raised_at DESC, id DESC);

CREATE INDEX idx_alarms_machine_raised
  ON alarms (machine_id, raised_at DESC, id DESC);

-- Speeds up the regular check for alarms that must be escalated
CREATE INDEX idx_alarms_escalation
  ON alarms (next_escalation_at)
  WHERE next_escalation_at IS NOT NULL;

-- History of every alarm (audit trail)
CREATE TABLE alarm_events (
  id                integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  alarm_id          integer NOT NULL REFERENCES alarms (id) ON DELETE CASCADE,
  event_type        text NOT NULL CHECK (event_type IN
                    ('RAISED', 'ESCALATED', 'ACKNOWLEDGED', 'CLEARED', 'REACTIVATED')),
  escalation_level  smallint NOT NULL CHECK (escalation_level BETWEEN 1 AND 3),
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_alarm_events_alarm
  ON alarm_events (alarm_id, created_at);

-- Supabase can make tables available through its own public API.
-- With RLS enabled and no policies, that API cannot read or change any rows.
-- Our backend connects as the table owner, so RLS does not block it.
ALTER TABLE machines        ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE alarms          ENABLE ROW LEVEL SECURITY;
ALTER TABLE alarm_events    ENABLE ROW LEVEL SECURITY;

COMMIT;
