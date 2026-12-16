package com.openplace.repository;

import com.openplace.model.Role;
import com.openplace.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByGoogleId(String googleId);
    Optional<User> findByNicknameIgnoreCase(String nickname);
    boolean existsByEmailIgnoreCase(String email);
    long countByRole(Role role);
    List<User> findAllByOrderByCreatedAtDesc();
}
