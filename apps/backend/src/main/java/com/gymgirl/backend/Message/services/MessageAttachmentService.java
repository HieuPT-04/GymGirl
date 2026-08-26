package com.gymgirl.backend.Message.services;

import com.gymgirl.backend.Message.dto.CreateAttachmentRequest;
import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.entities.MessageAttachment;
import com.gymgirl.backend.Message.repositories.MessageAttachmentRepository;
import com.gymgirl.backend.Message.repositories.MessageRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MessageAttachmentService {

    private final MessageAttachmentRepository attachmentRepository;
    private final MessageRepository messageRepository;
    private final MessageRealtimePublisher messageRealtimePublisher;
    private final Path uploadRoot = Paths.get("uploads", "message-attachments");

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

    @Transactional
    public MessageAttachment uploadAttachment(
            UUID messageId,
            MultipartFile file
    ) {
        Message message = messageRepository.findById(messageId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.MESSAGE_NOT_FOUND));

        if (file == null || file.isEmpty()) {
            throw new AppException(ErrorCode.MESSAGE_ATTACHMENT_URL_REQUIRED);
        }

        try {
            Files.createDirectories(uploadRoot);
            String originalFileName = StringUtils.cleanPath(
                    file.getOriginalFilename() == null
                            ? "attachment"
                            : file.getOriginalFilename()
            );
            String storedFileName = UUID.randomUUID() + "-" + originalFileName;
            Path target = uploadRoot.resolve(storedFileName).normalize();
            file.transferTo(target);

            MessageAttachment attachment = MessageAttachment.builder()
                    .messageId(messageId)
                    .url("/messages-attach/files/" + storedFileName)
                    .fileName(originalFileName)
                    .contentType(file.getContentType())
                    .fileSize(file.getSize())
                    .build();

            MessageAttachment saved =
                    attachmentRepository.save(attachment);

            messageRealtimePublisher.attachmentAdded(message.getRoomId(), saved);

            return saved;
        } catch (IOException exception) {
            throw new AppException(ErrorCode.MESSAGE_ATTACHMENT_URL_REQUIRED);
        }
    }

    public Resource readUploadedFile(String fileName) {
        try {
            Path file = uploadRoot.resolve(fileName).normalize();
            Resource resource = new UrlResource(file.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new AppException(ErrorCode.MESSAGE_ATTACHMENT_NOT_FOUND);
            }
            return resource;
        } catch (MalformedURLException exception) {
            throw new AppException(ErrorCode.MESSAGE_ATTACHMENT_NOT_FOUND);
        }
    }

    public List<MessageAttachment> getAttachments(UUID messageId) {
        if (!messageRepository.existsById(messageId)) {
            throw new AppException(ErrorCode.MESSAGE_NOT_FOUND);
        }

        return attachmentRepository.findByMessageId(messageId);
    }
}
