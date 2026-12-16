package com.openplace.service;

import com.openplace.dto.Dtos.StatsDto;
import com.openplace.dto.Dtos.UserDto;
import com.openplace.model.BookingStatus;
import com.openplace.model.CourtStatus;
import com.openplace.model.Role;
import com.openplace.repository.BookingRepository;
import com.openplace.repository.CourtRepository;
import com.openplace.repository.PlaySessionRepository;
import com.openplace.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class AdminService {
    private final UserRepository users;
    private final CourtRepository courts;
    private final PlaySessionRepository sessions;
    private final BookingRepository bookings;
    private final AppClock clock;

    public AdminService(UserRepository users, CourtRepository courts, PlaySessionRepository sessions,
                        BookingRepository bookings, AppClock clock) {
        this.users = users;
        this.courts = courts;
        this.sessions = sessions;
        this.bookings = bookings;
        this.clock = clock;
    }

    public StatsDto stats() {
        return new StatsDto(users.countByRole(Role.PLAYER), users.countByRole(Role.OWNER),
                courts.countByStatus(CourtStatus.PENDING), courts.countByStatus(CourtStatus.APPROVED),
                sessions.countUpcoming(clock.today()), bookings.countByStatus(BookingStatus.CONFIRMED));
    }

    /** Live numbers for the public landing page. */
    public com.openplace.dto.Dtos.PublicStatsDto publicStats() {
        var today = clock.today();
        var nowTime = clock.now().toLocalTime();
        long capacity = sessions.sumCapacityPublic(today, nowTime);
        long taken = bookings.countConfirmedPublicFrom(today, nowTime);
        return new com.openplace.dto.Dtos.PublicStatsDto(
                courts.countByStatus(CourtStatus.APPROVED), users.countByRole(Role.PLAYER),
                sessions.countPublic(today, java.time.LocalDate.of(9999, 12, 31), nowTime), sessions.countPublic(today, today, nowTime),
                Math.max(0, capacity - taken), courts.approvedCities());
    }

    public List<UserDto> users() {
        return users.findAllByOrderByCreatedAtDesc().stream().map(UserDto::of).toList();
    }
}
