package com.gymgirl.backend.auth.service;

import com.gymgirl.backend.auth.dto.response.UserSummaryResponse;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.common.util.PhoneNormalizer;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class UserLookupService {

    private final UserAccountRepository userAccountRepository;
    private final CustomerRepository customerRepository;
    private final CoachRepository coachRepository;

    public UserSummaryResponse findByPhone(UUID actorId, String phone) {
        String normalizedPhone = PhoneNormalizer.normalizeVietnamesePhone(phone);
        UserAccount account = userAccountRepository.findByNormalizedPhone(normalizedPhone)
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new AppException(ErrorCode.ACCOUNT_NOT_REGISTERED));
        if (account.getId().equals(actorId)) {
            throw new AppException(ErrorCode.INVALID_REQUEST);
        }
        return toSummary(account);
    }

    public List<UserSummaryResponse> summaries(Collection<UUID> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        Map<UUID, UserAccount> accounts = userAccountRepository.findAllById(ids).stream()
                .filter(UserAccount::isActive)
                .collect(Collectors.toMap(UserAccount::getId, Function.identity()));
        return ids.stream()
                .map(accounts::get)
                .filter(account -> account != null)
                .map(this::toSummary)
                .toList();
    }

    private UserSummaryResponse toSummary(UserAccount account) {
        List<String> roles = account.getRoles().stream()
                .map(role -> role.getCode())
                .sorted()
                .toList();
        String displayName = customerRepository.findByUserAccountId(account.getId())
                .map(customer -> customer.getFullName())
                .or(() -> coachRepository.findByUserAccountId(account.getId())
                        .map(coach -> coach.getFullName()))
                .orElseGet(() -> roles.contains("ADMIN") ? "Admin" : account.getNormalizedPhone());
        return new UserSummaryResponse(
                account.getId(),
                account.getNormalizedPhone(),
                displayName,
                null,
                roles
        );
    }
}
