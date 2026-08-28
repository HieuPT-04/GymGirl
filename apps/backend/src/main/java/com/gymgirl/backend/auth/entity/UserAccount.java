package com.gymgirl.backend.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "user_accounts")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserAccount {

    @Id
    UUID id;

    @Column(name = "normalized_phone", nullable = false, unique = true)
    String normalizedPhone;

    @Column(nullable = false)
    String status;

    @Column(name = "password_hash")
    String passwordHash;

    @Column(name = "password_change_required", nullable = false)
    boolean passwordChangeRequired = true;

    @Version
    long version;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
            name = "user_roles",
            joinColumns = @JoinColumn(name = "user_id"),
            inverseJoinColumns = @JoinColumn(name = "role_id")
    )
    Set<Role> roles = new HashSet<>();

    public UserAccount(UUID id, String normalizedPhone, Role role) {
        this.id = id;
        this.normalizedPhone = normalizedPhone;
        this.status = "ACTIVE";
        this.roles.add(role);
    }

    public boolean isActive() {
        return "ACTIVE".equals(status);
    }

    public void changePhone(String normalizedPhone) {
        this.normalizedPhone = normalizedPhone;
    }

    public void changeActiveStatus(boolean active) {
        status = active ? "ACTIVE" : "INACTIVE";
    }

    public void changePassword(String passwordHash) {
        this.passwordHash = passwordHash;
        this.passwordChangeRequired = false;
    }
}
