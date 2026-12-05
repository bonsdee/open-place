package com.openplace.security;

import com.openplace.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Set;

/**
 * Verifies an ID token from the "Sign in with Google" button:
 * signature (Google's public keys), expiry, issuer (accounts.google.com) and audience (our client ID).
 */
@Component
public class GoogleTokenVerifier {

    private static final Set<String> ISSUERS = Set.of("accounts.google.com", "https://accounts.google.com");

    private final String clientId;
    private final String jwksUri;
    private volatile JwtDecoder decoder;

    public GoogleTokenVerifier(@Value("${app.google.client-id:}") String clientId,
                               @Value("${app.google.jwks-uri}") String jwksUri) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.jwksUri = jwksUri;
    }

    public boolean isEnabled() { return !clientId.isEmpty(); }

    public record GoogleUser(String sub, String email, String name, String picture) {}

    public GoogleUser verify(String idToken) {
        if (!isEnabled()) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Google sign-in isn't set up on this server.");
        Jwt jwt;
        try {
            jwt = decoder().decode(idToken);
        } catch (JwtException e) {
            throw ApiException.unauthorized("Google sign-in failed. Please try again.");
        }
        Object verified = jwt.getClaims().get("email_verified");
        if (jwt.getClaimAsString("email") == null || !(Boolean.TRUE.equals(verified) || "true".equals(String.valueOf(verified)))) {
            throw ApiException.unauthorized("Your Google email address isn't verified.");
        }
        return new GoogleUser(jwt.getSubject(), jwt.getClaimAsString("email").toLowerCase(),
                jwt.getClaimAsString("name"), jwt.getClaimAsString("picture"));
    }

    private JwtDecoder decoder() {
        if (decoder == null) {
            synchronized (this) {
                if (decoder == null) {
                    NimbusJwtDecoder d = NimbusJwtDecoder.withJwkSetUri(jwksUri).build();
                    OAuth2TokenValidator<Jwt> issuer = jwt -> ISSUERS.contains(jwt.getClaimAsString("iss"))
                            ? OAuth2TokenValidatorResult.success()
                            : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Wrong issuer", null));
                    OAuth2TokenValidator<Jwt> audience = jwt -> jwt.getAudience() != null && jwt.getAudience().contains(clientId)
                            ? OAuth2TokenValidatorResult.success()
                            : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Wrong audience", null));
                    d.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                            new JwtTimestampValidator(Duration.ofSeconds(60)), issuer, audience));
                    decoder = d;
                }
            }
        }
        return decoder;
    }
}
