package com.openplace.service;

import com.openplace.dto.Dtos.SessionDto;
import com.openplace.model.Booking;
import com.openplace.model.BookingStatus;
import com.openplace.model.PlaySession;
import com.openplace.repository.BookingRepository;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Turns sessions into DTOs with live counts and (optionally) the current user's booking status. */
@Component
public class SessionMapper {

    private final BookingRepository bookings;
    private final AppClock clock;

    public SessionMapper(BookingRepository bookings, AppClock clock) {
        this.bookings = bookings;
        this.clock = clock;
    }

    public SessionDto toDto(PlaySession s, Long userId, boolean includePlayers) {
        return toDtos(List.of(s), userId, includePlayers).get(0);
    }

    public List<SessionDto> toDtos(List<PlaySession> sessions, Long userId, boolean includePlayers) {
        if (sessions.isEmpty()) return List.of();
        List<Long> ids = sessions.stream().map(PlaySession::getId).toList();

        Map<Long, Map<BookingStatus, Long>> counts = new HashMap<>();
        for (Object[] row : bookings.countsForSessions(ids)) {
            counts.computeIfAbsent((Long) row[0], k -> new EnumMap<>(BookingStatus.class))
                    .put((BookingStatus) row[1], (Long) row[2]);
        }

        Map<Long, Booking> mine = userId == null ? Map.of()
                : bookings.findForUserInSessions(userId, ids).stream()
                .collect(Collectors.toMap(b -> b.getSession().getId(), Function.identity()));

        List<SessionDto> out = new ArrayList<>();
        for (PlaySession s : sessions) {
            Map<BookingStatus, Long> c = counts.getOrDefault(s.getId(), Map.of());
            long confirmed = c.getOrDefault(BookingStatus.CONFIRMED, 0L);
            long waitlist = c.getOrDefault(BookingStatus.WAITLISTED, 0L);

            Booking my = mine.get(s.getId());
            BookingStatus myStatus = my == null || my.getStatus() == BookingStatus.CANCELLED ? null : my.getStatus();
            Integer position = myStatus == BookingStatus.WAITLISTED
                    ? (int) bookings.countWaitlistAhead(s.getId(), my.getJoinedAt()) + 1 : null;
            Boolean myPaid = myStatus == null ? null : my.isPaid();

            List<String> players = null;
            if (includePlayers) {
                players = bookings.findBySessionAndStatuses(s.getId(), List.of(BookingStatus.CONFIRMED)).stream()
                        .map(b -> shortName(b.getUser().getName()))
                        .toList();
            }

            out.add(new SessionDto(s.getId(), s.getCourt().getId(), s.getCourt().getName(), s.getCourt().getCity(),
                    s.getCourt().getAddress(), s.getTitle(), s.getDate(), s.getStartTime(), s.getEndTime(),
                    s.getMaxPlayers(), s.getFee(), s.getNotes(), s.getStatus(),
                    confirmed, waitlist, Math.max(0, s.getMaxPlayers() - confirmed), clock.hasStarted(s),
                    myStatus, position, myPaid, players));
        }
        return out;
    }

    /** "Juan Dela Cruz" -> "Juan D." so the public list doesn't expose full names. */
    static String shortName(String full) {
        String[] parts = full.trim().split("\\s+");
        if (parts.length == 1) return parts[0];
        return parts[0] + " " + parts[parts.length - 1].charAt(0) + ".";
    }
}
