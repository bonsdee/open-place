package com.openplace.controller;

import com.openplace.dto.Dtos.*;
import com.openplace.model.CourtStatus;
import com.openplace.service.AdminService;
import com.openplace.service.CourtService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService admin;
    private final CourtService courts;

    public AdminController(AdminService admin, CourtService courts) {
        this.admin = admin;
        this.courts = courts;
    }

    @GetMapping("/stats")
    public StatsDto stats() { return admin.stats(); }

    @GetMapping("/users")
    public List<UserDto> users() { return admin.users(); }

    @GetMapping("/courts")
    public List<CourtDto> courts(@RequestParam(required = false) CourtStatus status) { return courts.adminList(status); }

    @PostMapping("/courts/{id}/approve")
    public CourtDto approve(@PathVariable Long id) { return courts.review(id, CourtStatus.APPROVED, null); }

    @PostMapping("/courts/{id}/reject")
    public CourtDto reject(@PathVariable Long id, @Valid @RequestBody(required = false) ReviewRequest req) {
        return courts.review(id, CourtStatus.REJECTED, req == null ? null : req.note());
    }
}
