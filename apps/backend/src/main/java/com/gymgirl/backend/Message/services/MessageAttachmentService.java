package com.gymgirl.backend.Message.services;

import com.gymgirl.backend.Message.dto.CreateAttachmentRequest;
import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.entities.MessageAttachment;
import com.gymgirl.backend.Message.repositories.MessageAttachmentRepository;
import com.gymgirl.backend.Message.repositories.MessageRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MessageAttachmentService {

    private final MessageAttachmentRepository attachmentRepository;
    private final MessageRepository messageRepository;
    private final MessageRealtimePublisher messageRealtimePublisher;

    @Transactional
    public MessageAttachment addAttachment(
            UUID messageId,
            CreateAttachmentRequest request
    ) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.MESSAGE_NOT_FOUND));

        if (request.getUrl() == null || request.getUrl().isBlank()) {
            throw new AppException(ErrorCode.MESSAGE_ATTACHMENT_URL_REQUIRED);
        }

        MessageAttachment attachment = MessageAttachment.builder()
                .messageId(messageId)
                .url(request.getUrl())
                .fileName(request.getFileName())
                .contentType(request.getContentType())
                .fileSize(request.getFileSize())
                .build();

        MessageAttachment saved =
                attachmentRepository.save(attachment);

        messageRealtimePublisher.attachmentAdded(message.getRoomId(), saved);

        return saved;
    }

    public List<MessageAttachment> getAttachments(UUID messageId) {
        if (!messageRepository.existsById(messageId)) {
            throw new AppException(ErrorCode.MESSAGE_NOT_FOUND);
        }

        return attachmentRepository.findByMessageId(messageId);
    }
}
