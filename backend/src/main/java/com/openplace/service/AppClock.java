package com.openplace.service;

import com.openplace.model.PlaySession;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** "Now" in the app's timezone (Asia/Manila by default), regardless of where the server runs. */
@Component
public class AppClock {
    private final ZoneId zone;

    public AppClock(@Value("${app.timezone:Asia/Manila}") String timezone) {
        this.zone = ZoneId.of(timezone);
    }

    public LocalDate today() { return LocalDate.now(zone); }
    public LocalDateTime now() { return LocalDateTime.now(zone); }

    public boolean hasStarted(PlaySession s) {
        return !LocalDateTime.of(s.getDate(), s.getStartTime()).isAfter(now());
    }
}
