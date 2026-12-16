package com.openplace.dto;

import com.openplace.model.*;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/** All request/response shapes for the API. */
public final class Dtos {
    private Dtos() {}

    // ---------- Auth ----------
    public record RegisterRequest(
            @NotBlank(message = "Name is required") @Size(max = 100, message = "Name must be at most 100 characters.") String name,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") String email,
            @Size(max = 30, message = "Mobile number must be at most 30 characters.") String phone,
            @NotBlank(message = "Password is required") @Size(min = 8, max = 100, message = "Password must be at least 8 characters") String password,
            Role role,
            @Size(max = 20, message = "In-game name can be at most 20 characters")
            @Pattern(regexp = "^$|^[\\p{L}\\p{N} ._-]{2,20}$", message = "In-game name: 2–20 letters, numbers, spaces, dots, dashes or underscores") String nickname) {}

    public record LoginRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password) {}

    public record UpdateProfileRequest(
            @NotBlank(message = "Name is required") @Size(max = 100, message = "Name must be at most 100 characters.") String name,
            @Size(max = 30, message = "Mobile number must be at most 30 characters.") String phone,
            @Size(max = 20, message = "In-game name can be at most 20 characters")
            @Pattern(regexp = "^$|^[\\p{L}\\p{N} ._-]{2,20}$", message = "In-game name: 2–20 letters, numbers, spaces, dots, dashes or underscores") String nickname) {}

    public record UserDto(Long id, String name, String email, String phone, Role role, Instant createdAt,
                          String avatarUrl, boolean google, String nickname) {
        public static UserDto of(User u) {
            return new UserDto(u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getRole(), u.getCreatedAt(),
                    u.getAvatarUrl(), u.getGoogleId() != null, u.getNickname());
        }
    }

    /** credential = the ID token from the Google button. role only applies when a new account is created. */
    public record GoogleLoginRequest(@NotBlank(message = "Missing Google credential") String credential, Role role) {}

    public record AuthResponse(String token, UserDto user) {}

    // ---------- Courts ----------
    public record CourtRequest(
            @NotBlank(message = "Court name is required") @Size(max = 120, message = "Court name must be at most 120 characters.") String name,
            @NotBlank(message = "Address is required") @Size(max = 255, message = "Address must be at most 255 characters.") String address,
            @NotBlank(message = "City is required") @Size(max = 80, message = "City must be at most 80 characters.") String city,
            @Size(max = 1000, message = "Description must be at most 1000 characters.") String description,
            @Size(max = 30, message = "Contact number must be at most 30 characters.") String contactNumber) {}

    public record CourtDto(Long id, String name, String address, String city, String description,
                           String contactNumber, CourtStatus status, String reviewNote,
                           Long ownerId, String ownerName, Instant createdAt) {
        public static CourtDto of(Court c) {
            return new CourtDto(c.getId(), c.getName(), c.getAddress(), c.getCity(), c.getDescription(),
                    c.getContactNumber(), c.getStatus(), c.getReviewNote(),
                    c.getOwner().getId(), c.getOwner().getName(), c.getCreatedAt());
        }
    }

    public record CourtDetailDto(CourtDto court, List<SessionDto> sessions) {}

    public record ReviewRequest(@Size(max = 500, message = "Note must be at most 500 characters.") String note) {}

    // ---------- Sessions ----------
    public record SessionRequest(
            @NotBlank(message = "Title is required") @Size(max = 120, message = "Title must be at most 120 characters.") String title,
            @NotNull(message = "Date is required") LocalDate date,
            @NotNull(message = "Start time is required") LocalTime startTime,
            @NotNull(message = "End time is required") LocalTime endTime,
            @NotNull(message = "Max players is required") @Min(value = 2, message = "At least 2 players")
            @Max(value = 200, message = "At most 200 players") Integer maxPlayers,
            @NotNull(message = "Fee is required") @DecimalMin(value = "0", message = "Fee can't be negative") BigDecimal fee,
            @Size(max = 1000, message = "Notes must be at most 1000 characters.") String notes) {}

    public record SessionDto(Long id, Long courtId, String courtName, String courtCity, String courtAddress,
                             String title, LocalDate date, LocalTime startTime, LocalTime endTime,
                             int maxPlayers, BigDecimal fee, String notes, SessionStatus status,
                             long confirmedCount, long waitlistCount, long spotsLeft, boolean started,
                             BookingStatus myStatus, Integer myWaitlistPosition, Boolean myPaid,
                             List<String> players) {}

    // ---------- Bookings ----------
    public record MyBookingDto(Long id, BookingStatus status, boolean paid, Integer waitlistPosition, SessionDto session) {}

    public record RosterEntryDto(Long bookingId, Long userId, String name, String nickname, String email, String phone,
                                 BookingStatus status, boolean paid, Instant joinedAt, Integer waitlistPosition) {}

    public record RosterDto(SessionDto session, List<RosterEntryDto> confirmed, List<RosterEntryDto> waitlist,
                            long paidCount) {}

    public record PaidRequest(@NotNull(message = "Say whether the player has paid") Boolean paid) {}

    // ---------- Landing page ----------
    public record PublicStatsDto(long courts, long players, long upcomingSessions, long sessionsToday,
                                 long openSpots, List<String> cities) {}

    // ---------- Owner dashboard ----------
    public record OwnerKpis(long sessionsToday, long upcomingSessions, long playersBooked, long capacity, int fillRate,
                            long waitlisted, BigDecimal collectedThisMonth, BigDecimal collectedAllTime,
                            BigDecimal outstanding, long unpaidPlayers, long pendingCourts) {}

    public record OwnerCourtSummary(CourtDto court, long upcomingSessions, int fillRate, long waitlisted,
                                    BigDecimal collected) {}

    public record OwnerSessionRow(SessionDto session, long paidCount, long unpaidCount, BigDecimal outstanding) {}

    public record WeekRevenue(LocalDate weekStart, BigDecimal collected, long players, long sessions) {}

    public record OwnerDashboardDto(OwnerKpis kpis, List<OwnerCourtSummary> courts, List<OwnerSessionRow> agenda,
                                    List<OwnerSessionRow> unpaid, List<OwnerSessionRow> waitlisted,
                                    List<WeekRevenue> weeks) {}

    // ---------- Admin ----------
    public record StatsDto(long players, long owners, long pendingCourts, long approvedCourts,
                           long upcomingSessions, long confirmedBookings) {}
}
