create table error_logs (
    id uuid primary key,
    exception_type varchar(255) not null,
    message text,
    stack_trace text,
    request_id varchar(128),
    request_method varchar(16),
    request_path varchar(1024),
    status_code integer,
    created_at timestamp not null
);

create index idx_error_logs_created_at on error_logs (created_at desc);
create index idx_error_logs_status_code on error_logs (status_code);
create index idx_error_logs_request_id on error_logs (request_id);
create index idx_error_logs_request_method on error_logs (request_method);
