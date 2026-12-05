package com.openplace.controller;

import com.openplace.dto.Dtos.*;
import com.openplace.service.BookingService;
import com.openplace.service.CourtService;
import com.openplace.service.SessionService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class PublicController {
    private final CourtService courts;
    private final SessionService sessions;
    private final BookingService bookings;
    private final com.openplace.service.AdminService stats;

    public PublicController(CourtService courts, SessionService sessions, BookingService bookings,
                            com.openplace.service.AdminService stats) {
        this.stats = stats;
        this.courts = courts;
        this.sessions = sessions;
        this.bookings = bookings;
    }

    @GetMapping("/health")
    public Map<String, String> health() { return Map.of("status", "ok"); }

    @GetMapping("/stats")
    public PublicStatsDto stats() { return stats.publicStats(); }

    @GetMapping("/courts")
    public List<CourtDto> courts(@RequestParam(required = false) String q) { return courts.searchPublic(q); }

    @GetMapping("/courts/{id}")
    public CourtDetailDto court(@PathVariable Long id) { return courts.publicDetail(id); }

    @GetMapping("/sessions")
    public List<SessionDto> sessions(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String q) {
        return sessions.searchUpcoming(date, q);
    }

    @GetMapping("/sessions/{id}")
    public SessionDto session(@PathVariable Long id) { return sessions.detail(id); }

    // ---- Logged-in players ----
    @PostMapping("/sessions/{id}/join")
    public SessionDto join(@PathVariable Long id) { return bookings.join(id); }

    @PostMapping("/sessions/{id}/leave")
    public SessionDto leave(@PathVariable Long id) { return bookings.leave(id); }

    @GetMapping("/me/bookings")
    public List<MyBookingDto> myBookings() { return bookings.myBookings(); }
}
