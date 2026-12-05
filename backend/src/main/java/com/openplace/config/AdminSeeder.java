package com.openplace.config;

import com.openplace.model.Role;
import com.openplace.model.User;
import com.openplace.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Creates the super-admin account on startup from ADMIN_EMAIL / ADMIN_PASSWORD. */
@Component
public class AdminSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminSeeder.class);

    private final UserRepository users;
    private final PasswordEncoder encoder;

    @Value("${app.admin.email:}") private String email;
    @Value("${app.admin.password:}") private String password;
    @Value("${app.admin.name:Open Place Admin}") private String name;

    public AdminSeeder(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @Override
    public void run(String... args) {
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            if (users.countByRole(Role.ADMIN) == 0) {
                log.warn("No admin account exists. Set ADMIN_EMAIL and ADMIN_PASSWORD to create one.");
            }
            return;
        }
        if (users.existsByEmailIgnoreCase(email)) return;
        User admin = new User();
        admin.setName(name);
        admin.setEmail(email.trim().toLowerCase());
        admin.setPasswordHash(encoder.encode(password));
        admin.setRole(Role.ADMIN);
        users.save(admin);
        log.info("Created admin account {}", admin.getEmail());
    }
}
