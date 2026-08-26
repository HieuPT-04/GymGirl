package com.gymgirl.backend.Message.controllers;

import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.dto.SendMessageRequest;
import com.gymgirl.backend.Message.services.MessageService;
import com.gymgirl.backend.common.api.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/messages")
@RequiredArgsConstructor
public class MessageController {

    private final MessageService messageService;

    @GetMapping("/{roomId}")
    public ApiResponse<List<Message>> getMessages(
            @PathVariable UUID roomId
    ) {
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
