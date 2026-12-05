package com.openplace.security;

import com.openplace.model.Role;

/** The logged-in user, stored as the Spring Security principal. */
public record AuthUser(Long id, String email, String name, Role role) {
    public boolean isAdmin() { return role == Role.ADMIN; }
}
