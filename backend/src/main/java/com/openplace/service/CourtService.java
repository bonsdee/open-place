package com.openplace.service;

import com.openplace.dto.Dtos.*;
import com.openplace.exception.ApiException;
import com.openplace.model.Court;
import com.openplace.model.CourtStatus;
import com.openplace.model.SessionStatus;
import com.openplace.model.User;
import com.openplace.repository.BookingRepository;
import com.openplace.repository.CourtRepository;
import com.openplace.repository.PlaySessionRepository;
import com.openplace.repository.UserRepository;
import com.openplace.security.AuthUser;
import com.openplace.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static com.openplace.service.AuthService.blankToNull;

@Service
@Transactional(readOnly = true)
public class CourtService {

    private final CourtRepository courts;
    private final PlaySessionRepository sessions;
    private final BookingRepository bookings;
    private final UserRepository users;
    private final SessionMapper mapper;
    private final AppClock clock;
    private final com.openplace.repository.TournamentRepository tournaments;

    public CourtService(CourtRepository courts, PlaySessionRepository sessions, BookingRepository bookings,
                        UserRepository users, SessionMapper mapper, AppClock clock,
                        com.openplace.repository.TournamentRepository tournaments) {
        this.tournaments = tournaments;
        this.courts = courts;
        this.sessions = sessions;
        this.bookings = bookings;
        this.users = users;
        this.mapper = mapper;
        this.clock = clock;
    }

    // ---------- Public ----------
    public List<CourtDto> searchPublic(String q) {
        return courts.searchApproved(likePattern(q)).stream().map(CourtDto::of).toList();
    }

    public CourtDetailDto publicDetail(Long id) {
        Court c = courts.findById(id).orElseThrow(() -> ApiException.notFound("Court not found."));
        AuthUser viewer = CurrentUser.optional().orElse(null);
        if (c.getStatus() != CourtStatus.APPROVED && !canManage(c, viewer)) {
            throw ApiException.notFound("Court not found.");
        }
        var upcoming = sessions.findByCourtFrom(id, clock.today(), clock.now().toLocalTime()).stream()
                .filter(s -> s.getStatus() == SessionStatus.OPEN)
                .toList();
        return new CourtDetailDto(CourtDto.of(c),
                mapper.toDtos(upcoming, viewer == null ? null : viewer.id(), false));
    }

    // ---------- Owner ----------
    public List<CourtDto> myCourts() {
        return courts.findByOwner(CurrentUser.require().id()).stream().map(CourtDto::of).toList();
    }

    public CourtDetailDto ownerDetail(Long id) {
        Court c = requireManageable(id);
        return new CourtDetailDto(CourtDto.of(c), mapper.toDtos(sessions.findAllByCourt(id), null, false));
    }

    @Transactional
    public CourtDto create(CourtRequest req) {
        User owner = users.findById(CurrentUser.require().id())
                .orElseThrow(() -> ApiException.unauthorized("Please log in again."));
        Court c = new Court();
        c.setOwner(owner);
        apply(c, req);
        c.setStatus(CourtStatus.PENDING);
        return CourtDto.of(courts.save(c));
    }

    @Transactional
    public CourtDto update(Long id, CourtRequest req) {
        Court c = requireManageable(id);
        apply(c, req);
        if (c.getStatus() == CourtStatus.REJECTED) { // edited after rejection -> resubmit for review
            c.setStatus(CourtStatus.PENDING);
            c.setReviewNote(null);
        }
        return CourtDto.of(c);
    }

    @Transactional
    public void delete(Long id) {
        Court c = requireManageable(id);
        if (!sessions.findAllByCourt(id).isEmpty()) {
            throw ApiException.conflict("This court has sessions. Cancel them instead of deleting the court.");
        }
        if (tournaments.existsByCourtId(id)) {
            throw ApiException.conflict("This court has tournaments. Cancel them instead of deleting the court.");
        }
        courts.delete(c);
    }

    // ---------- Admin ----------
    public List<CourtDto> adminList(CourtStatus status) {
        var list = status == null ? courts.findAllWithOwner() : courts.findByStatus(status);
        return list.stream().map(CourtDto::of).toList();
    }

    @Transactional
    public CourtDto review(Long id, CourtStatus decision, String note) {
        Court c = courts.findById(id).orElseThrow(() -> ApiException.notFound("Court not found."));
        c.setStatus(decision);
        c.setReviewNote(blankToNull(note));
        return CourtDto.of(c);
    }

    // ---------- Helpers ----------
    /** Owner of the court, or an admin. */
    public Court requireManageable(Long courtId) {
        Court c = courts.findById(courtId).orElseThrow(() -> ApiException.notFound("Court not found."));
        if (!canManage(c, CurrentUser.require())) throw ApiException.forbidden("You don't manage this court.");
        return c;
    }

    static boolean canManage(Court c, AuthUser u) {
        return u != null && (u.isAdmin() || c.getOwner().getId().equals(u.id()));
    }

    private void apply(Court c, CourtRequest req) {
        c.setName(req.name().trim());
        c.setAddress(req.address().trim());
        c.setCity(req.city().trim());
        c.setDescription(blankToNull(req.description()));
        c.setContactNumber(blankToNull(req.contactNumber()));
    }

    static String likePattern(String q) {
        return q == null || q.isBlank() ? "%%" : "%" + q.trim().toLowerCase() + "%";
    }
}
