package com.gymgirl.backend.Message.controllers;

import com.gymgirl.backend.Message.dto.SendMessageRequest;
import com.gymgirl.backend.Message.services.MessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

import java.util.UUID;

@Controller
@RequiredArgsConstructor
@RequestMapping("/chat")
public class ChatController {

    private final MessageService messageService;

    @MessageMapping("/rooms/{roomId}/messages")
    public void sendMessage(
            @DestinationVariable UUID roomId,
            SendMessageRequest request
    ) {

        messageService.sendMessage(
                roomId,
                request.getSenderId(),
                request.getContent()
        );
    }
}
