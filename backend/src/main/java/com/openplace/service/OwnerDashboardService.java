package com.openplace.service;

import com.openplace.dto.Dtos.*;
import com.openplace.model.BookingStatus;
import com.openplace.model.Court;
import com.openplace.model.CourtStatus;
import com.openplace.model.PlaySession;
import com.openplace.model.SessionStatus;
import com.openplace.repository.BookingRepository;
import com.openplace.repository.CourtRepository;
import com.openplace.repository.PlaySessionRepository;
import com.openplace.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.function.Predicate;

/** Everything a court owner sees on their dashboard, computed in one pass over their sessions. */
@Service
@Transactional(readOnly = true)
public class OwnerDashboardService {

    private static final int WEEKS = 8;

    private final CourtRepository courts;
    private final PlaySessionRepository sessions;
    private final BookingRepository bookings;
    private final SessionMapper mapper;
    private final AppClock clock;

    public OwnerDashboardService(CourtRepository courts, PlaySessionRepository sessions, BookingRepository bookings,
                                 SessionMapper mapper, AppClock clock) {
        this.courts = courts;
        this.sessions = sessions;
        this.bookings = bookings;
        this.mapper = mapper;
        this.clock = clock;
    }

    /** Booking counts for one session. */
    private static final class Counts {
        long confirmed, waitlisted, paid;
        long unpaid() { return confirmed - paid; }
    }

    public OwnerDashboardDto forCurrentOwner() {
        Long ownerId = CurrentUser.require().id();
        LocalDate today = clock.today();

        List<Court> myCourts = courts.findByOwner(ownerId);
        List<PlaySession> all = sessions.findAllForOwner(ownerId).stream()
                .filter(s -> s.getStatus() == SessionStatus.OPEN)
                .toList();

        Map<Long, Counts> counts = new HashMap<>();
        for (Object[] row : bookings.statsForOwner(ownerId)) {
            Counts c = counts.computeIfAbsent((Long) row[0], k -> new Counts());
            long n = (Long) row[3];
            if (row[1] == BookingStatus.CONFIRMED) {
                c.confirmed += n;
                if ((Boolean) row[2]) c.paid += n;
            } else if (row[1] == BookingStatus.WAITLISTED) {
                c.waitlisted += n;
            }
        }
        Counts none = new Counts();
        java.util.function.Function<PlaySession, Counts> cnt = s -> counts.getOrDefault(s.getId(), none);

        List<PlaySession> upcoming = all.stream().filter(s -> !clock.hasStarted(s)).toList();
        List<PlaySession> started = all.stream().filter(clock::hasStarted).toList();

        // ---- KPIs ----
        long playersBooked = upcoming.stream().mapToLong(s -> cnt.apply(s).confirmed).sum();
        long capacity = upcoming.stream().mapToLong(PlaySession::getMaxPlayers).sum();
        long waitlisted = upcoming.stream().mapToLong(s -> cnt.apply(s).waitlisted).sum();
        LocalDate monthStart = today.withDayOfMonth(1);
        BigDecimal month = collected(all, cnt, s -> !s.getDate().isBefore(monthStart) && !s.getDate().isAfter(today));
        BigDecimal allTime = collected(all, cnt, s -> true);
        List<PlaySession> unpaidSessions = started.stream()
                .filter(s -> s.getFee().signum() > 0 && cnt.apply(s).unpaid() > 0)
                .sorted(Comparator.comparing(PlaySession::getDate).reversed())
                .toList();
        BigDecimal outstanding = unpaidSessions.stream()
                .map(s -> s.getFee().multiply(BigDecimal.valueOf(cnt.apply(s).unpaid())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long unpaidPlayers = unpaidSessions.stream().mapToLong(s -> cnt.apply(s).unpaid()).sum();

        OwnerKpis kpis = new OwnerKpis(
                all.stream().filter(s -> s.getDate().equals(today)).count(),
                upcoming.size(), playersBooked, capacity, percent(playersBooked, capacity), waitlisted,
                month, allTime, outstanding, unpaidPlayers,
                myCourts.stream().filter(c -> c.getStatus() == CourtStatus.PENDING).count());

        // ---- Per court ----
        List<OwnerCourtSummary> courtRows = myCourts.stream().map(c -> {
            var up = upcoming.stream().filter(s -> s.getCourt().getId().equals(c.getId())).toList();
            long booked = up.stream().mapToLong(s -> cnt.apply(s).confirmed).sum();
            long cap = up.stream().mapToLong(PlaySession::getMaxPlayers).sum();
            long wait = up.stream().mapToLong(s -> cnt.apply(s).waitlisted).sum();
            BigDecimal coll = collected(all, cnt, s -> s.getCourt().getId().equals(c.getId()));
            return new OwnerCourtSummary(CourtDto.of(c), up.size(), percent(booked, cap), wait, coll);
        }).toList();

        // ---- Lists ----
        var agenda = rows(upcoming.stream().limit(6).toList(), cnt);
        var unpaid = rows(unpaidSessions.stream().limit(6).toList(), cnt);
        var withWaitlist = rows(upcoming.stream().filter(s -> cnt.apply(s).waitlisted > 0).limit(6).toList(), cnt);

        // ---- Weekly money collected (by session date, Monday-start weeks) ----
        LocalDate thisWeek = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<WeekRevenue> weeks = new ArrayList<>();
        for (int i = WEEKS - 1; i >= 0; i--) {
            LocalDate start = thisWeek.minusWeeks(i);
            LocalDate end = start.plusDays(6);
            Predicate<PlaySession> inWeek = s -> !s.getDate().isBefore(start) && !s.getDate().isAfter(end);
            var weekSessions = all.stream().filter(inWeek).toList();
            weeks.add(new WeekRevenue(start, collected(weekSessions, cnt, s -> true),
                    weekSessions.stream().mapToLong(s -> cnt.apply(s).confirmed).sum(), weekSessions.size()));
        }

        return new OwnerDashboardDto(kpis, courtRows, agenda, unpaid, withWaitlist, weeks);
    }

    private List<OwnerSessionRow> rows(List<PlaySession> list, java.util.function.Function<PlaySession, Counts> cnt) {
        var dtos = mapper.toDtos(list, null, false);
        List<OwnerSessionRow> out = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            Counts c = cnt.apply(list.get(i));
            out.add(new OwnerSessionRow(dtos.get(i), c.paid, c.unpaid(),
                    list.get(i).getFee().multiply(BigDecimal.valueOf(c.unpaid()))));
        }
        return out;
    }

    private static BigDecimal collected(List<PlaySession> list, java.util.function.Function<PlaySession, Counts> cnt,
                                        Predicate<PlaySession> filter) {
        return list.stream().filter(filter)
                .map(s -> s.getFee().multiply(BigDecimal.valueOf(cnt.apply(s).paid)))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static int percent(long part, long whole) {
        return whole == 0 ? 0 : (int) Math.round(part * 100.0 / whole);
    }
}
