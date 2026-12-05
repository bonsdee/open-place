package com.openplace.service;

import com.openplace.dto.Dtos.*;
import com.openplace.exception.ApiException;
import com.openplace.model.*;
import com.openplace.repository.BookingRepository;
import com.openplace.repository.PlaySessionRepository;
import com.openplace.repository.UserRepository;
import com.openplace.security.AuthUser;
import com.openplace.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class BookingService {

    private final BookingRepository bookings;
    private final PlaySessionRepository sessions;
    private final UserRepository users;
    private final SessionMapper mapper;
    private final AppClock clock;

    public BookingService(BookingRepository bookings, PlaySessionRepository sessions, UserRepository users,
                          SessionMapper mapper, AppClock clock) {
        this.bookings = bookings;
        this.sessions = sessions;
        this.users = users;
        this.mapper = mapper;
        this.clock = clock;
    }

    /** Join a session. If it's full, the player goes on the waitlist. */
    @Transactional
    public SessionDto join(Long sessionId) {
        AuthUser me = CurrentUser.require();
        PlaySession s = sessions.findByIdForUpdate(sessionId)
                .orElseThrow(() -> ApiException.notFound("Session not found."));
        if (s.getCourt().getStatus() != CourtStatus.APPROVED) throw ApiException.notFound("Session not found.");
        if (s.getStatus() == SessionStatus.CANCELLED) throw ApiException.badRequest("This session was cancelled.");
        if (clock.hasStarted(s)) throw ApiException.badRequest("This session has already started.");

        Booking b = bookings.findBySessionIdAndUserId(sessionId, me.id()).orElse(null);
        if (b != null && b.getStatus() == BookingStatus.CONFIRMED) throw ApiException.conflict("You're already in this session.");
        if (b != null && b.getStatus() == BookingStatus.WAITLISTED) throw ApiException.conflict("You're already on the waitlist.");
        if (b == null) {
            b = new Booking();
            b.setSession(s);
            b.setUser(users.getReferenceById(me.id()));
        }

        long confirmed = bookings.countBySessionIdAndStatus(sessionId, BookingStatus.CONFIRMED);
        long waiting = bookings.countBySessionIdAndStatus(sessionId, BookingStatus.WAITLISTED);
        // Nobody skips the queue: if people are already waiting, newcomers wait too.
        b.setStatus(confirmed < s.getMaxPlayers() && waiting == 0 ? BookingStatus.CONFIRMED : BookingStatus.WAITLISTED);
        b.setPaid(false);
        b.setJoinedAt(Instant.now());
        bookings.save(b);
        return mapper.toDto(s, me.id(), true);
    }

    /** Leave a session or its waitlist. Frees the spot for the next person in line. */
    @Transactional
    public SessionDto leave(Long sessionId) {
        AuthUser me = CurrentUser.require();
        PlaySession s = sessions.findByIdForUpdate(sessionId)
                .orElseThrow(() -> ApiException.notFound("Session not found."));
        Booking b = bookings.findBySessionIdAndUserId(sessionId, me.id())
                .filter(x -> x.getStatus() != BookingStatus.CANCELLED)
                .orElseThrow(() -> ApiException.badRequest("You haven't joined this session."));
        if (b.getStatus() == BookingStatus.CONFIRMED && clock.hasStarted(s)) {
            throw ApiException.badRequest("This session has already started. Please message the organizer.");
        }
        cancelBooking(b, s);
        return mapper.toDto(s, me.id(), true);
    }

    @Transactional(readOnly = true)
    public List<MyBookingDto> myBookings() {
        Long userId = CurrentUser.require().id();
        var list = bookings.findActiveForUser(userId);
        var dtos = mapper.toDtos(list.stream().map(Booking::getSession).toList(), userId, false);
        return java.util.stream.IntStream.range(0, list.size())
                .mapToObj(i -> new MyBookingDto(list.get(i).getId(), list.get(i).getStatus(), list.get(i).isPaid(),
                        dtos.get(i).myWaitlistPosition(), dtos.get(i)))
                .toList();
    }

    // ---------- Owner actions ----------
    @Transactional
    public void setPaid(Long bookingId, boolean paid) {
        Booking b = requireManagedBooking(bookingId);
        if (b.getStatus() != BookingStatus.CONFIRMED) throw ApiException.badRequest("Only confirmed players can be marked paid.");
        b.setPaid(paid);
    }

    @Transactional
    public void remove(Long bookingId) {
        Booking b = requireManagedBooking(bookingId);
        PlaySession s = sessions.findByIdForUpdate(b.getSession().getId()).orElseThrow();
        if (b.getStatus() == BookingStatus.CANCELLED) return;
        cancelBooking(b, s);
    }

    // ---------- Waitlist ----------
    private void cancelBooking(Booking b, PlaySession s) {
        boolean wasConfirmed = b.getStatus() == BookingStatus.CONFIRMED;
        b.setStatus(BookingStatus.CANCELLED);
        b.setPaid(false);
        bookings.saveAndFlush(b);
        if (wasConfirmed) promoteWaitlist(s);
    }

    /** Move waitlisted players into open spots, first come first served. Call with the session row locked. */
    void promoteWaitlist(PlaySession s) {
        if (s.getStatus() == SessionStatus.CANCELLED) return;
        long confirmed = bookings.countBySessionIdAndStatus(s.getId(), BookingStatus.CONFIRMED);
        long open = s.getMaxPlayers() - confirmed;
        if (open <= 0) return;
        var waitlist = bookings.findBySessionAndStatuses(s.getId(), List.of(BookingStatus.WAITLISTED));
        for (int i = 0; i < open && i < waitlist.size(); i++) {
            waitlist.get(i).setStatus(BookingStatus.CONFIRMED);
        }
        bookings.flush();
    }

    private Booking requireManagedBooking(Long bookingId) {
        Booking b = bookings.findDetailed(bookingId).orElseThrow(() -> ApiException.notFound("Booking not found."));
        if (!CourtService.canManage(b.getSession().getCourt(), CurrentUser.require())) {
            throw ApiException.forbidden("You don't manage this court.");
        }
        return b;
    }
}
