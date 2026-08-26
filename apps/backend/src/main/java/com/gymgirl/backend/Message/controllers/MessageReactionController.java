package com.gymgirl.backend.Message.controllers;

import com.gymgirl.backend.Message.entities.MessageReaction;
import com.gymgirl.backend.Message.services.MessageReactionService;
import com.gymgirl.backend.common.api.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/messages-reaction")
@RequiredArgsConstructor
public class MessageReactionController {

    private final MessageReactionService messageReactionService;

    @PostMapping("/{messageId}/reactions")
    public ApiResponse<MessageReaction> addReaction(
            @PathVariable UUID messageId,
            @RequestParam UUID userId,
            @RequestParam String reaction
    ) {
        return ApiResponse.success(
                messageReactionService.addReaction(messageId, userId, reaction)
        );
    }

    @DeleteMapping("/{messageId}/reactions")
    public ApiResponse<Void> removeReaction(
            @PathVariable UUID messageId,
            @RequestParam UUID userId,
            @RequestParam String reaction
    ) {
        messageReactionService.removeReaction(
                messageId,
                userId,
                reaction
        );

        return ApiResponse.success("Xóa reaction thành công", null);
    }

    @GetMapping("/{messageId}/reactions")
    public ApiResponse<List<MessageReaction>> getReactions(
            @PathVariable UUID messageId
    ) {
        return ApiResponse.success(messageReactionService.getReactions(messageId));
    }
}
