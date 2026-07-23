package com.gymgirl.backend.auth.security;

import com.gymgirl.backend.auth.security.RefreshTokenCodec.RefreshTokenMaterial;
import com.gymgirl.backend.exception.AppException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RefreshTokenCodecTest {

    private final RefreshTokenCodec codec = new RefreshTokenCodec();

    @Test
    void generatesOpaqueTokenWithSessionIdAndHash() {
        RefreshTokenMaterial material = codec.generate();

        assertThat(codec.extractSessionId(material.token())).isEqualTo(material.sessionId());
        assertThat(codec.matches(material.token(), material.tokenHash())).isTrue();
        assertThat(material.tokenHash()).doesNotContain(material.token());
    }

    @Test
    void rejectsMalformedToken() {
        assertThatThrownBy(() -> codec.extractSessionId("not-a-refresh-token"))
                .isInstanceOf(AppException.class);
    }

    @Test
    void doesNotMatchChangedToken() {
        RefreshTokenMaterial material = codec.generate();

        assertThat(codec.matches(material.token() + "changed", material.tokenHash())).isFalse();
    }
}
