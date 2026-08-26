package com.gymgirl.backend.Message.controllers;

import com.gymgirl.backend.Message.dto.CreateAttachmentRequest;
import com.gymgirl.backend.Message.entities.MessageAttachment;
import com.gymgirl.backend.Message.services.MessageAttachmentService;
import com.gymgirl.backend.common.api.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/messages-attach")
@RequiredArgsConstructor
public class MessageAttachmentController {

    private final MessageAttachmentService attachmentService;

    @PostMapping("/{messageId}/attachments")
    public ApiResponse<MessageAttachment> addAttachment(
            @PathVariable UUID messageId,
            @RequestBody CreateAttachmentRequest request
    ) {
        return ApiResponse.created(
                "Thêm attachment thành công",
                attachmentService.addAttachment(messageId, request)
        );
    }

    @PostMapping(
            value = "/{messageId}/attachments/file",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ApiResponse<MessageAttachment> uploadAttachment(
            @PathVariable UUID messageId,
            @RequestPart("file") MultipartFile file
    ) {
        return ApiResponse.created(
                "Upload attachment thành công",
                attachmentService.uploadAttachment(messageId, file)
        );
    }

    @GetMapping("/files/{fileName}")
    public ResponseEntity<Resource> getUploadedFile(
            @PathVariable String fileName
    ) {
        Resource resource = attachmentService.readUploadedFile(fileName);

        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"" + resource.getFilename() + "\""
                )
                .body(resource);
    }

    @GetMapping("/{messageId}/attachments")
    public ApiResponse<List<MessageAttachment>> getAttachments(
            @PathVariable UUID messageId
    ) {
        return ApiResponse.success(attachmentService.getAttachments(messageId));
    }
}
