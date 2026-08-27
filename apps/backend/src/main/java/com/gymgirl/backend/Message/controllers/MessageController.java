package com.gymgirl.backend.Message.controllers;

import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.dto.SendMessageRequest;
import com.gymgirl.backend.Message.services.MessageService;
import com.gymgirl.backend.common.api.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/messages")
@RequiredArgsConstructor
public class MessageController {

    private final MessageService messageService;

    @GetMapping("/{roomId}")
    public ApiResponse<?> getMessages(
            @PathVariable UUID roomId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) UUID userId
    ) {
        if (page != null || size != null || userId != null) {
            Page<Message> messages = messageService.getMessagesPage(
                    roomId,
                    userId,
                    page == null ? 0 : page,
                    size == null ? 30 : size
            );
            return ApiResponse.success(messages);
        }
        return ApiResponse.success(messageService.getMessages(roomId));
    }

    @PostMapping("/{roomId}")
    public ApiResponse<Message> sendMessage(
            @PathVariable UUID roomId,
            @RequestBody SendMessageRequest request
    ) {
        return ApiResponse.created(
                "Gửi tin nhắn thành công",
                messageService.sendMessage(roomId, request.getSenderId(), request.getContent())
        );
    }
}
