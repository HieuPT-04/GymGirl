DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'performance_logs'
    ) THEN
        CREATE INDEX IF NOT EXISTS idx_performance_logs_duration_created_at
            ON performance_logs (duration_ms, created_at DESC);

        CREATE INDEX IF NOT EXISTS idx_performance_logs_severity_created_at
            ON performance_logs (severity, created_at DESC);

        CREATE INDEX IF NOT EXISTS idx_performance_logs_created_at
            ON performance_logs (created_at DESC);
    END IF;
END $$;
