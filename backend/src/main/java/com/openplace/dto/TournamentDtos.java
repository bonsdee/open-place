package com.openplace.dto;

import com.openplace.model.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

public final class TournamentDtos {
    private TournamentDtos() {}

    // ---------- Requests ----------
    public record DivisionRequest(
            Long id,
            @NotBlank(message = "Division name is required") @Size(max = 80, message = "Division name must be at most 80 characters.") String name,
            @NotNull(message = "Entry fee is required") @DecimalMin(value = "0", message = "Fee can't be negative") BigDecimal entryFee,
            @NotNull(message = "Max teams is required") @Min(value = 2, message = "A division needs at least 2 teams")
            @Max(value = 128, message = "At most 128 teams per division") Integer maxTeams) {}

    public record TournamentRequest(
            @NotNull(message = "Pick a court") Long courtId,
            @NotBlank(message = "Name is required") @Size(max = 120, message = "Tournament name must be at most 120 characters.") String name,
            @Size(max = 2000, message = "Description must be at most 2000 characters.") String description,
            @NotNull(message = "Date is required") LocalDate date,
            @NotNull(message = "Start time is required") LocalTime startTime,
            @NotNull(message = "Registration deadline is required") LocalDateTime registrationDeadline,
            @NotEmpty(message = "Add at least one division") @Size(max = 12, message = "A tournament can have at most 12 divisions.") List<@Valid DivisionRequest> divisions) {}

    public record RegisterRequest(
            @Size(max = 60, message = "Team name must be at most 60 characters.") String teamName,
            @NotBlank(message = "Partner's name is required") @Size(max = 100, message = "Partner's name must be at most 100 characters.") String partnerName,
            @NotBlank(message = "Partner's email is required") @Email(message = "Enter a valid partner email") String partnerEmail,
            @Size(max = 30, message = "Partner's mobile number must be at most 30 characters.") String partnerPhone) {}

    public record ResultRequest(@NotNull(message = "Pick the winner") Long winnerTeamId, @Size(max = 60, message = "Score must be at most 60 characters.") String score) {}

    // ---------- Responses ----------
    public record DivisionDto(Long id, String name, BigDecimal entryFee, int maxTeams, long confirmedTeams,
                              long heldSpots, long spotsLeft, boolean bracketGenerated, TeamDto champion) {}

    public record TournamentDto(Long id, Long courtId, String courtName, String courtCity, String courtAddress,
                                String name, String description, LocalDate date, LocalTime startTime,
                                LocalDateTime registrationDeadline, TournamentStatus status, boolean registrationOpen,
                                List<DivisionDto> divisions, BigDecimal minFee, long teamsConfirmed, long spotsLeft) {}

    /** Public view of a team: no contact details. */
    public record TeamDto(Long id, String name, String players) {}

    public record RegistrationDto(Long id, Long tournamentId, String tournamentName, LocalDate date, LocalTime startTime,
                                 String courtName, Long divisionId, String divisionName, String teamName,
                                 String partnerName, String partnerEmail, TeamStatus status, BigDecimal amount,
                                 Instant holdExpiresAt, boolean canPay, String checkoutUrl, Instant paidAt,
                                 String paymentMethod, String statusNote) {}

    public record RegisterResponse(RegistrationDto registration, String checkoutUrl) {}

    public record TournamentDetailDto(TournamentDto tournament, Map<Long, List<TeamDto>> teams,
                                      List<RegistrationDto> myRegistrations, String paymentProvider) {}

    /** Owner view of a team: includes contacts and payment info. */
    public record OwnerTeamDto(Long id, String name, String captainName, String captainEmail, String captainPhone,
                               String partnerName, String partnerEmail, String partnerPhone, TeamStatus status,
                               BigDecimal amount, String paymentMethod, String paymentId, Instant paidAt,
                               Instant holdExpiresAt, Instant createdAt, String statusNote) {}

    public record OwnerTournamentDto(TournamentDto tournament, Map<Long, List<OwnerTeamDto>> teams,
                                     BigDecimal collected, long refundDue, long pendingPayments) {}

    public record OwnerTournamentRow(TournamentDto tournament, BigDecimal collected, long refundDue) {}

    public record MatchDto(Long id, int round, int position, TeamDto team1, TeamDto team2, Long winnerId,
                           String score, MatchStatus status) {}

    public record BracketDto(Long divisionId, String divisionName, int rounds, List<MatchDto> matches, TeamDto champion) {}
}
