package com.gymgirl.backend.room.services;

import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AdminDirectChatService {

    private final UserAccountRepository userAccountRepository;
    private final RoomService roomService;

    public void ensureDefaultAdminRooms(UUID userAccountId) {
        userAccountRepository.findAllByRolesCodeAndStatus(RoleCode.ADMIN.name(), "ACTIVE")
                .stream()
                .map(UserAccount::getId)
                .filter(adminId -> !adminId.equals(userAccountId))
                .forEach(adminId -> roomService.createDirectRoom(userAccountId, adminId));
    }

    public int ensureRoomsForAdmin(UUID adminId) {
        AtomicInteger count = new AtomicInteger();
        userAccountRepository.findAllActiveNonAdminAccounts()
                .stream()
                .map(UserAccount::getId)
                .filter(userId -> !userId.equals(adminId))
                .forEach(userId -> {
                    roomService.createDirectRoom(userId, adminId);
                    count.incrementAndGet();
                });
        return count.get();
    }
}
