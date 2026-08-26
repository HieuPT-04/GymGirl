package com.gymgirl.backend.auth.service;

import com.gymgirl.backend.auth.dto.response.MeResponse;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.mapper.AuthMapper;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.common.util.PhoneNormalizer;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class UserLookupService {

    private final UserAccountRepository userAccountRepository;
    private final AuthMapper authMapper;

    public MeResponse findByPhone(UUID actorId, String phone) {
        String normalizedPhone = PhoneNormalizer.normalizeVietnamesePhone(phone);
        UserAccount account = userAccountRepository.findByNormalizedPhone(normalizedPhone)
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new AppException(ErrorCode.ACCOUNT_NOT_REGISTERED));
        if (account.getId().equals(actorId)) {
            throw new AppException(ErrorCode.INVALID_REQUEST);
        }
        return authMapper.toMeResponse(account);
    }
}
