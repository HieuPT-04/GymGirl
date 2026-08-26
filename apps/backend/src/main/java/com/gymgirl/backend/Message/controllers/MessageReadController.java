package com.gymgirl.backend.Message.controllers;

import com.gymgirl.backend.Message.entities.MessageRead;
import com.gymgirl.backend.Message.services.MessageReadService;
import com.gymgirl.backend.common.api.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/messages-read")
@RequiredArgsConstructor
public class MessageReadController {

    private final MessageReadService messageReadService;

    @PostMapping("/{messageId}/read")
    public ApiResponse<MessageRead> markAsRead(
            @PathVariable UUID messageId,
            @RequestParam UUID userId
    ) {
        return ApiResponse.success(
                messageReadService.markAsRead(messageId, userId)
        );
    }

    @PostMapping("/rooms/{roomId}/read")
    public ApiResponse<Void> markRoomAsRead(
            @PathVariable UUID roomId,
            @RequestParam UUID userId
    ) {
        messageReadService.markRoomAsRead(roomId, userId);

        return ApiResponse.success("Đã đánh dấu hội thoại là đã đọc", null);
    }

    @GetMapping("/{messageId}/reads")
    public ApiResponse<List<MessageRead>> getMessageReads(
            @PathVariable UUID messageId
    ) {
        return ApiResponse.success(messageReadService.getMessageReads(messageId));
    }
}
