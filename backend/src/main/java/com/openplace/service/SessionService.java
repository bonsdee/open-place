package com.openplace.service;

import com.openplace.dto.Dtos.*;
import com.openplace.exception.ApiException;
import com.openplace.model.*;
import com.openplace.repository.BookingRepository;
import com.openplace.repository.PlaySessionRepository;
import com.openplace.security.AuthUser;
import com.openplace.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static com.openplace.service.AuthService.blankToNull;

@Service
@Transactional(readOnly = true)
public class SessionService {

    private static final LocalDate FAR_FUTURE = LocalDate.of(9999, 12, 31);

    private final PlaySessionRepository sessions;
    private final BookingRepository bookings;
    private final CourtService courtService;
    private final BookingService bookingService;
    private final SessionMapper mapper;
    private final AppClock clock;

    public SessionService(PlaySessionRepository sessions, BookingRepository bookings, CourtService courtService,
                          BookingService bookingService, SessionMapper mapper, AppClock clock) {
        this.sessions = sessions;
        this.bookings = bookings;
        this.courtService = courtService;
        this.bookingService = bookingService;
        this.mapper = mapper;
        this.clock = clock;
    }

    // ---------- Public ----------
    public List<SessionDto> searchUpcoming(LocalDate date, String q) {
        LocalDate today = clock.today();
        LocalDate from = date == null || date.isBefore(today) ? today : date;
        LocalDate to = date == null ? FAR_FUTURE : date;
        if (to.isBefore(from)) return List.of();
        var list = sessions.searchUpcoming(from, to, CourtService.likePattern(q), today, clock.now().toLocalTime());
        return mapper.toDtos(list, CurrentUser.optional().map(AuthUser::id).orElse(null), false);
    }

    public SessionDto detail(Long id) {
        PlaySession s = sessions.findDetailed(id).orElseThrow(() -> ApiException.notFound("Session not found."));
        AuthUser viewer = CurrentUser.optional().orElse(null);
        if (s.getCourt().getStatus() != CourtStatus.APPROVED && !CourtService.canManage(s.getCourt(), viewer)) {
            throw ApiException.notFound("Session not found.");
        }
        return mapper.toDto(s, viewer == null ? null : viewer.id(), true);
    }

    // ---------- Owner ----------
    @Transactional
    public SessionDto create(Long courtId, SessionRequest req) {
        Court court = courtService.requireManageable(courtId);
        if (court.getStatus() != CourtStatus.APPROVED) {
            throw ApiException.badRequest("Your court must be approved before you can post sessions.");
        }
        validateTimes(req);
        PlaySession s = new PlaySession();
        s.setCourt(court);
        apply(s, req);
        return mapper.toDto(sessions.save(s), null, false);
    }

    @Transactional
    public SessionDto update(Long id, SessionRequest req) {
        PlaySession s = sessions.findByIdForUpdate(id).orElseThrow(() -> ApiException.notFound("Session not found."));
        courtService.requireManageable(s.getCourt().getId());
        if (s.getStatus() == SessionStatus.CANCELLED) throw ApiException.badRequest("This session was cancelled.");
        validateTimes(req);
        long confirmed = bookings.countBySessionIdAndStatus(id, BookingStatus.CONFIRMED);
        if (req.maxPlayers() < confirmed) {
            throw ApiException.badRequest(confirmed + " players have already joined. Max players can't be lower than that.");
        }
        apply(s, req);
        bookingService.promoteWaitlist(s); // more spots may have opened up
        return mapper.toDto(s, null, false);
    }

    @Transactional
    public SessionDto cancel(Long id) {
        PlaySession s = sessions.findByIdForUpdate(id).orElseThrow(() -> ApiException.notFound("Session not found."));
        courtService.requireManageable(s.getCourt().getId());
        s.setStatus(SessionStatus.CANCELLED);
        return mapper.toDto(s, null, false);
    }

    public RosterDto roster(Long id) {
        PlaySession s = sessions.findDetailed(id).orElseThrow(() -> ApiException.notFound("Session not found."));
        courtService.requireManageable(s.getCourt().getId());
        var active = bookings.findBySessionAndStatuses(id, List.of(BookingStatus.CONFIRMED, BookingStatus.WAITLISTED));
        var confirmed = active.stream().filter(b -> b.getStatus() == BookingStatus.CONFIRMED)
                .map(b -> entry(b, null)).toList();
        var waitlisted = active.stream().filter(b -> b.getStatus() == BookingStatus.WAITLISTED).toList();
        var waitlist = new java.util.ArrayList<RosterEntryDto>();
        for (int i = 0; i < waitlisted.size(); i++) waitlist.add(entry(waitlisted.get(i), i + 1));
        long paid = confirmed.stream().filter(RosterEntryDto::paid).count();
        return new RosterDto(mapper.toDto(s, null, false), confirmed, waitlist, paid);
    }

    private static RosterEntryDto entry(Booking b, Integer position) {
        User u = b.getUser();
        return new RosterEntryDto(b.getId(), u.getId(), u.getName(), u.getNickname(), u.getEmail(), u.getPhone(),
                b.getStatus(), b.isPaid(), b.getJoinedAt(), position);
    }

    private void validateTimes(SessionRequest req) {
        if (!req.endTime().isAfter(req.startTime())) throw ApiException.badRequest("End time must be after start time.");
        if (!LocalDateTime.of(req.date(), req.startTime()).isAfter(clock.now())) {
            throw ApiException.badRequest("The session must start in the future.");
        }
    }

    private void apply(PlaySession s, SessionRequest req) {
        s.setTitle(req.title().trim());
        s.setDate(req.date());
        s.setStartTime(req.startTime());
        s.setEndTime(req.endTime());
        s.setMaxPlayers(req.maxPlayers());
        s.setFee(req.fee());
        s.setNotes(blankToNull(req.notes()));
    }
}
