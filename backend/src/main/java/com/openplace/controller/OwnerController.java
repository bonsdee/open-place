package com.openplace.controller;

import com.openplace.dto.Dtos.*;
import com.openplace.service.BookingService;
import com.openplace.service.CourtService;
import com.openplace.service.SessionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/owner")
public class OwnerController {
    private final CourtService courts;
    private final SessionService sessions;
    private final BookingService bookings;
    private final com.openplace.service.OwnerDashboardService dashboard;

    public OwnerController(CourtService courts, SessionService sessions, BookingService bookings,
                           com.openplace.service.OwnerDashboardService dashboard) {
        this.dashboard = dashboard;
        this.courts = courts;
        this.sessions = sessions;
        this.bookings = bookings;
    }

    @GetMapping("/dashboard")
    public OwnerDashboardDto dashboard() { return dashboard.forCurrentOwner(); }

    @GetMapping("/courts")
    public List<CourtDto> myCourts() { return courts.myCourts(); }

    @PostMapping("/courts")
    @ResponseStatus(HttpStatus.CREATED)
    public CourtDto createCourt(@Valid @RequestBody CourtRequest req) { return courts.create(req); }

    @GetMapping("/courts/{id}")
    public CourtDetailDto court(@PathVariable Long id) { return courts.ownerDetail(id); }

    @PutMapping("/courts/{id}")
    public CourtDto updateCourt(@PathVariable Long id, @Valid @RequestBody CourtRequest req) { return courts.update(id, req); }

    @DeleteMapping("/courts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCourt(@PathVariable Long id) { courts.delete(id); }

    @PostMapping("/courts/{id}/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    public SessionDto createSession(@PathVariable Long id, @Valid @RequestBody SessionRequest req) {
        return sessions.create(id, req);
    }

    @PutMapping("/sessions/{id}")
    public SessionDto updateSession(@PathVariable Long id, @Valid @RequestBody SessionRequest req) {
        return sessions.update(id, req);
    }

    @PostMapping("/sessions/{id}/cancel")
    public SessionDto cancelSession(@PathVariable Long id) { return sessions.cancel(id); }

    @GetMapping("/sessions/{id}/roster")
    public RosterDto roster(@PathVariable Long id) { return sessions.roster(id); }

    @PatchMapping("/bookings/{id}/paid")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setPaid(@PathVariable Long id, @Valid @RequestBody PaidRequest req) { bookings.setPaid(id, req.paid()); }

    @DeleteMapping("/bookings/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removePlayer(@PathVariable Long id) { bookings.remove(id); }
}
