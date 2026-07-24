package com.gymgirl.backend.access.entity;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "admin_permissions")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AdminPermission {

    @EmbeddedId
    AdminPermissionId id;

    public AdminPermission(AdminPermissionId id) {
        this.id = id;
    }
}
