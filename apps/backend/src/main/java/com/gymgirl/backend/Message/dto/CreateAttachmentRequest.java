package com.gymgirl.backend.Message.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CreateAttachmentRequest {

    private String url;
    private String fileName;
    private String contentType;
    private Long fileSize;
}