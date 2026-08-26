CREATE TABLE message_attachments (
                                     id UUID PRIMARY KEY,
                                     message_id UUID NOT NULL,
                                     url VARCHAR(255) NOT NULL,
                                     file_name VARCHAR(255),
                                     content_type VARCHAR(255),
                                     file_size BIGINT
);