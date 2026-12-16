package com.openplace.service;

import com.openplace.dto.Dtos.*;
import com.openplace.exception.ApiException;
import com.openplace.model.Role;
import com.openplace.model.User;
import com.openplace.repository.UserRepository;
import com.openplace.security.CurrentUser;
import com.openplace.security.GoogleTokenVerifier;
import com.openplace.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final GoogleTokenVerifier google;

    public AuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt, GoogleTokenVerifier google) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.google = google;
    }

    public boolean googleEnabled() { return google.isEnabled(); }

    /**
     * Sign in with Google. Matches by Google account first, then by (Google-verified) email so people who
     * registered with a password can use Google too. Otherwise creates a new account with the chosen role.
     */
    @Transactional
    public AuthResponse google(GoogleLoginRequest req) {
        GoogleTokenVerifier.GoogleUser g = google.verify(req.credential());

        User u = users.findByGoogleId(g.sub())
                .or(() -> users.findByEmailIgnoreCase(g.email()))
                .orElse(null);

        if (u == null) {
            u = new User();
            u.setEmail(g.email());
            u.setName(g.name() == null || g.name().isBlank() ? g.email().substring(0, g.email().indexOf('@')) : g.name());
            u.setRole(req.role() == Role.OWNER ? Role.OWNER : Role.PLAYER);
            // No password: an unguessable random hash, so password login can't be used until they set one.
            u.setPasswordHash(encoder.encode(java.util.UUID.randomUUID() + "-" + java.util.UUID.randomUUID()));
        } else if (u.getGoogleId() != null && !u.getGoogleId().equals(g.sub())) {
            throw ApiException.conflict("This email is linked to a different Google account.");
        } else if (u.getGoogleId() == null) {
            // First Google sign-in for an account created with a password. Password sign-up doesn't prove the
            // email belongs to that person, but Google does, so clear the old password to stop someone who
            // pre-registered this email from keeping access. From now on this account signs in with Google.
            u.setPasswordHash(encoder.encode(java.util.UUID.randomUUID() + "-" + java.util.UUID.randomUUID()));
        }
        u.setGoogleId(g.sub());
        if (g.picture() != null) u.setAvatarUrl(g.picture());
        users.save(u);
        return new AuthResponse(jwt.generate(u), UserDto.of(u));
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) throw ApiException.conflict("That email is already registered.");
        // Only players and court owners can sign up; admins are created from config.
        Role role = req.role() == Role.OWNER ? Role.OWNER : Role.PLAYER;

        User u = new User();
        u.setName(req.name().trim());
        u.setEmail(email);
        u.setPhone(blankToNull(req.phone()));
        u.setNickname(cleanNickname(req.nickname(), null));
        u.setPasswordHash(encoder.encode(req.password()));
        u.setRole(role);
        users.save(u);
        return new AuthResponse(jwt.generate(u), UserDto.of(u));
    }

    public AuthResponse login(LoginRequest req) {
        User u = users.findByEmailIgnoreCase(req.email().trim()).orElse(null);
        if (u == null || !encoder.matches(req.password(), u.getPasswordHash())) {
            if (u != null && u.getGoogleId() != null) {
                throw ApiException.unauthorized("This account uses Google. Tap \"Continue with Google\" instead.");
            }
            throw ApiException.unauthorized("Wrong email or password.");
        }
        return new AuthResponse(jwt.generate(u), UserDto.of(u));
    }

    public UserDto me() {
        return UserDto.of(load(CurrentUser.require().id()));
    }

    @Transactional
    public UserDto updateProfile(UpdateProfileRequest req) {
        User u = load(CurrentUser.require().id());
        u.setName(req.name().trim());
        u.setPhone(blankToNull(req.phone()));
        u.setNickname(cleanNickname(req.nickname(), u.getId()));
        return UserDto.of(u);
    }

    /** Trims and collapses spaces; null if blank. In-game names are unique, ignoring capital letters. */
    private String cleanNickname(String raw, Long selfId) {
        String n = blankToNull(raw);
        if (n == null) return null;
        n = n.replaceAll("\\s+", " ");
        users.findByNicknameIgnoreCase(n)
                .filter(other -> !other.getId().equals(selfId))
                .ifPresent(other -> { throw ApiException.conflict("That in-game name is taken. Try another one."); });
        return n;
    }

    private User load(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.unauthorized("Please log in again."));
    }

    static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
