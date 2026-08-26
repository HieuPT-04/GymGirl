package com.gymgirl.backend.Message.controllers;

import com.gymgirl.backend.Message.dto.CreateAttachmentRequest;
import com.gymgirl.backend.Message.entities.MessageAttachment;
import com.gymgirl.backend.Message.services.MessageAttachmentService;
import com.gymgirl.backend.common.api.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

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

    @GetMapping("/{messageId}/attachments")
    public ApiResponse<List<MessageAttachment>> getAttachments(
            @PathVariable UUID messageId
    ) {
        return ApiResponse.success(attachmentService.getAttachments(messageId));
    }
}
