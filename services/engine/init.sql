CREATE TABLE IF NOT EXISTS engine_runs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    model text NOT NULL,
    status text NOT NULL,
    input_tokens integer,
    output_tokens integer
);
