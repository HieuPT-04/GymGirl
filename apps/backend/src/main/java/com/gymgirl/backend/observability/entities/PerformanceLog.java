package com.gymgirl.backend.observability.entities;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "performance_logs")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PerformanceLog {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "class_name", nullable = false)
    private String className;

    @Column(name = "method_name", nullable = false)
    private String methodName;

    @Column(name = "duration_ms", nullable = false)
    private Long durationMs;

    @Column(name = "severity", nullable = false)
    private String severity;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}