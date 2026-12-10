package com.openplace.service;

import com.openplace.dto.TournamentDtos.*;
import com.openplace.exception.ApiException;
import com.openplace.model.*;
import com.openplace.payment.Payments;
import com.openplace.repository.*;
import com.openplace.security.AuthUser;
import com.openplace.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

import static com.openplace.service.AuthService.blankToNull;

@Service
@Transactional(readOnly = true)
public class TournamentService {

    private final TournamentRepository tournaments;
    private final DivisionRepository divisions;
    private final TeamRegistrationRepository teams;
    private final BracketMatchRepository matches;
    private final CourtService courtService;
    private final Payments payments;
    private final AppClock clock;

    public TournamentService(TournamentRepository tournaments, DivisionRepository divisions, TeamRegistrationRepository teams,
                             BracketMatchRepository matches, CourtService courtService, Payments payments, AppClock clock) {
        this.tournaments = tournaments;
        this.divisions = divisions;
        this.teams = teams;
        this.matches = matches;
        this.courtService = courtService;
        this.payments = payments;
        this.clock = clock;
    }

    // ================= Public =================

    public List<TournamentDto> listUpcoming(String q) {
        return toDtos(tournaments.searchUpcoming(clock.today(), CourtService.likePattern(q)));
    }

    public List<TournamentDto> listPast() {
        return toDtos(tournaments.findPast(clock.today()).stream().limit(20).toList());
    }

    public TournamentDetailDto detail(Long id) {
        Tournament t = tournaments.findDetailed(id).orElseThrow(() -> ApiException.notFound("Tournament not found."));
        AuthUser viewer = CurrentUser.optional().orElse(null);
        boolean manager = CourtService.canManage(t.getCourt(), viewer);
        if (t.getCourt().getStatus() != CourtStatus.APPROVED && !manager) throw ApiException.notFound("Tournament not found.");

        List<Division> divs = divisions.findByTournament(id);
        List<TeamRegistration> regs = divs.isEmpty() ? List.of()
                : teams.findByDivisions(divs.stream().map(Division::getId).toList());

        Map<Long, List<TeamDto>> confirmed = new LinkedHashMap<>();
        for (Division d : divs) confirmed.put(d.getId(), new ArrayList<>());
        for (TeamRegistration r : regs) {
            if (r.getStatus() == TeamStatus.CONFIRMED) confirmed.get(r.getDivision().getId()).add(Names.team(r));
        }
        List<RegistrationDto> mine = viewer == null ? List.of() : regs.stream()
                .filter(r -> r.getCaptain().getId().equals(viewer.id()))
                .filter(r -> r.getStatus() != TeamStatus.CANCELLED && r.getStatus() != TeamStatus.EXPIRED)
                .map(this::registrationDto).toList();
        return new TournamentDetailDto(toDto(t, divs, regs), confirmed, mine, payments.providerName());
    }

    // ================= Owner =================

    public List<OwnerTournamentRow> ownerList() {
        List<Tournament> list = tournaments.findForOwner(CurrentUser.require().id());
        if (list.isEmpty()) return List.of();
        Map<Long, List<Division>> divs = divisionsByTournament(list);
        Map<Long, List<TeamRegistration>> regs = registrationsByTournament(divs);
        return list.stream().map(t -> {
            var r = regs.getOrDefault(t.getId(), List.of());
            return new OwnerTournamentRow(toDto(t, divs.getOrDefault(t.getId(), List.of()), r), collected(r),
                    r.stream().filter(x -> x.getStatus() == TeamStatus.REFUND_DUE).count());
        }).toList();
    }

    public OwnerTournamentDto ownerDetail(Long id) {
        Tournament t = requireManageable(id);
        List<Division> divs = divisions.findByTournament(id);
        List<TeamRegistration> regs = divs.isEmpty() ? List.of() : teams.findByDivisions(divs.stream().map(Division::getId).toList());
        Map<Long, List<OwnerTeamDto>> byDiv = new LinkedHashMap<>();
        for (Division d : divs) byDiv.put(d.getId(), new ArrayList<>());
        Instant now = Instant.now();
        for (TeamRegistration r : regs) {
            // Hide abandoned holds; keep everything the owner might need to act on.
            if (r.getStatus() == TeamStatus.CANCELLED || r.getStatus() == TeamStatus.EXPIRED) continue;
            if (r.getStatus() == TeamStatus.PENDING_PAYMENT && !r.holdActive(now)) continue;
            byDiv.get(r.getDivision().getId()).add(ownerTeam(r));
        }
        return new OwnerTournamentDto(toDto(t, divs, regs), byDiv, collected(regs),
                regs.stream().filter(r -> r.getStatus() == TeamStatus.REFUND_DUE).count(),
                regs.stream().filter(r -> r.holdActive(now)).count());
    }

    @Transactional
    public TournamentDto create(TournamentRequest req) {
        Court court = courtService.requireManageable(req.courtId());
        if (court.getStatus() != CourtStatus.APPROVED) throw ApiException.badRequest("Your court must be approved before you can host a tournament.");
        validateDates(req);
        Tournament t = new Tournament();
        t.setCourt(court);
        applyBasics(t, req);
        tournaments.save(t);
        int order = 0;
        for (DivisionRequest dr : req.divisions()) {
            Division d = new Division();
            d.setTournament(t);
            d.setName(dr.name().trim());
            d.setEntryFee(dr.entryFee());
            d.setMaxTeams(dr.maxTeams());
            d.setSortOrder(order++);
            divisions.save(d);
        }
        return toDto(t, divisions.findByTournament(t.getId()), List.of());
    }

    @Transactional
    public TournamentDto update(Long id, TournamentRequest req) {
        Tournament t = requireManageable(id);
        if (t.getStatus() == TournamentStatus.CANCELLED || t.getStatus() == TournamentStatus.COMPLETED) {
            throw ApiException.badRequest("This tournament can no longer be edited.");
        }
        if (!t.getCourt().getId().equals(req.courtId())) throw ApiException.badRequest("The court can't be changed after creating a tournament.");
        validateDates(req);
        applyBasics(t, req);

        List<Division> existing = divisions.findByTournament(id);
        Map<Long, Division> byId = existing.stream().collect(Collectors.toMap(Division::getId, d -> d));
        Set<Long> kept = new HashSet<>();
        int order = 0;
        for (DivisionRequest dr : req.divisions()) {
            Division d;
            if (dr.id() != null) {
                d = byId.get(dr.id());
                if (d == null) throw ApiException.badRequest("Unknown division.");
                kept.add(d.getId());
                long taken = teams.countTaken(d.getId(), Instant.now());
                boolean hasPaid = teams.findActiveInDivision(d.getId()).stream().anyMatch(r -> r.getStatus() == TeamStatus.CONFIRMED);
                if (dr.maxTeams() < taken) throw ApiException.badRequest(d.getName() + " already has " + taken + " teams. Max teams can't be lower.");
                if (hasPaid && dr.entryFee().compareTo(d.getEntryFee()) != 0) {
                    throw ApiException.badRequest("Teams have already paid for " + d.getName() + ", so its entry fee can't change.");
                }
                if (d.isBracketGenerated() && dr.maxTeams() != d.getMaxTeams()) {
                    throw ApiException.badRequest("The bracket for " + d.getName() + " is already set. Reset it to change the team cap.");
                }
            } else {
                d = new Division();
                d.setTournament(t);
            }
            d.setName(dr.name().trim());
            d.setEntryFee(dr.entryFee());
            d.setMaxTeams(dr.maxTeams());
            d.setSortOrder(order++);
            divisions.save(d);
        }
        for (Division d : existing) {
            if (kept.contains(d.getId())) continue;
            if (!teams.findActiveInDivision(d.getId()).isEmpty()) {
                throw ApiException.badRequest(d.getName() + " has teams registered, so it can't be removed.");
            }
            matches.deleteByDivision(d.getId());
            teams.deleteAll(teams.findByDivisions(List.of(d.getId())));
            divisions.delete(d);
        }
        divisions.flush();
        var divs = divisions.findByTournament(id);
        return toDto(t, divs, divs.isEmpty() ? List.of() : teams.findByDivisions(divs.stream().map(Division::getId).toList()));
    }

    @Transactional
    public void setRegistrationOpen(Long id, boolean open) {
        Tournament t = requireManageable(id);
        if (t.getStatus() == TournamentStatus.CANCELLED || t.getStatus() == TournamentStatus.COMPLETED) {
            throw ApiException.badRequest("This tournament is " + t.getStatus().name().toLowerCase() + ".");
        }
        if (open && divisions.findByTournament(id).stream().anyMatch(Division::isBracketGenerated)) {
            throw ApiException.badRequest("Brackets are already set. Reset them before reopening registration.");
        }
        t.setStatus(open ? TournamentStatus.OPEN : TournamentStatus.CLOSED);
    }

    /** Cancels the tournament. Paid teams are flagged REFUND_DUE (refund them from the PayMongo dashboard). */
    @Transactional
    public void cancel(Long id) {
        Tournament t = requireManageable(id);
        t.setStatus(TournamentStatus.CANCELLED);
        var divs = divisions.findByTournament(id);
        if (divs.isEmpty()) return;
        for (TeamRegistration r : teams.findByDivisions(divs.stream().map(Division::getId).toList())) {
            if (r.getStatus() == TeamStatus.CONFIRMED) {
                if (r.getAmount().signum() > 0) {
                    r.setStatus(TeamStatus.REFUND_DUE);
                    r.setStatusNote("Tournament cancelled by the organizer.");
                } else {
                    r.setStatus(TeamStatus.CANCELLED);
                }
            } else if (r.getStatus() == TeamStatus.PENDING_PAYMENT) {
                r.setStatus(TeamStatus.CANCELLED);
                r.setStatusNote("Tournament cancelled by the organizer.");
                if (r.getCheckoutId() != null && payments.enabled()) payments.require().expire(r.getCheckoutId());
            }
        }
    }

    /** Owner marks a refund as done after refunding in the PayMongo dashboard. */
    @Transactional
    public void markRefunded(Long registrationId) {
        TeamRegistration r = teams.findDetailed(registrationId).orElseThrow(() -> ApiException.notFound("Team not found."));
        if (!CourtService.canManage(r.getDivision().getTournament().getCourt(), CurrentUser.require())) throw ApiException.forbidden("Not your tournament.");
        if (r.getStatus() != TeamStatus.REFUND_DUE) throw ApiException.badRequest("This team isn't waiting for a refund.");
        r.setStatus(TeamStatus.CANCELLED);
        r.setStatusNote("Refunded by the organizer.");
    }

    // ================= Helpers =================

    public Tournament requireManageable(Long id) {
        Tournament t = tournaments.findDetailed(id).orElseThrow(() -> ApiException.notFound("Tournament not found."));
        if (!CourtService.canManage(t.getCourt(), CurrentUser.require())) throw ApiException.forbidden("You don't manage this tournament.");
        return t;
    }

    public boolean registrationOpen(Tournament t) {
        return t.getStatus() == TournamentStatus.OPEN && clock.now().isBefore(t.getRegistrationDeadline());
    }

    private void validateDates(TournamentRequest req) {
        LocalDateTime start = LocalDateTime.of(req.date(), req.startTime());
        if (!start.isAfter(clock.now())) throw ApiException.badRequest("The tournament must start in the future.");
        if (req.registrationDeadline().isAfter(start)) throw ApiException.badRequest("Registration must close before the tournament starts.");
        Set<String> names = new HashSet<>();
        for (DivisionRequest d : req.divisions()) {
            if (!names.add(d.name().trim().toLowerCase())) throw ApiException.badRequest("Division names must be different.");
            if (d.entryFee().signum() > 0 && d.entryFee().compareTo(new BigDecimal("20")) < 0) {
                throw ApiException.badRequest("Paid entry fees must be at least ₱20, or 0 for free.");
            }
        }
    }

    private void applyBasics(Tournament t, TournamentRequest req) {
        t.setName(req.name().trim());
        t.setDescription(blankToNull(req.description()));
        t.setDate(req.date());
        t.setStartTime(req.startTime());
        t.setRegistrationDeadline(req.registrationDeadline());
    }

    private List<TournamentDto> toDtos(List<Tournament> list) {
        if (list.isEmpty()) return List.of();
        Map<Long, List<Division>> divs = divisionsByTournament(list);
        Map<Long, List<TeamRegistration>> regs = registrationsByTournament(divs);
        return list.stream().map(t -> toDto(t, divs.getOrDefault(t.getId(), List.of()), regs.getOrDefault(t.getId(), List.of()))).toList();
    }

    private Map<Long, List<Division>> divisionsByTournament(List<Tournament> list) {
        return divisions.findByTournaments(list.stream().map(Tournament::getId).toList()).stream()
                .collect(Collectors.groupingBy(d -> d.getTournament().getId(), LinkedHashMap::new, Collectors.toList()));
    }

    private Map<Long, List<TeamRegistration>> registrationsByTournament(Map<Long, List<Division>> divs) {
        List<Long> ids = divs.values().stream().flatMap(List::stream).map(Division::getId).toList();
        if (ids.isEmpty()) return Map.of();
        return teams.findByDivisions(ids).stream()
                .collect(Collectors.groupingBy(r -> r.getDivision().getTournament().getId()));
    }

    TournamentDto toDto(Tournament t, List<Division> divs, List<TeamRegistration> regs) {
        Instant now = Instant.now();
        boolean open = registrationOpen(t);
        List<DivisionDto> dd = new ArrayList<>();
        long totalConfirmed = 0, totalLeft = 0;
        BigDecimal minFee = null;
        for (Division d : divs) {
            long confirmed = regs.stream().filter(r -> r.getDivision().getId().equals(d.getId()) && r.getStatus() == TeamStatus.CONFIRMED).count();
            long held = regs.stream().filter(r -> r.getDivision().getId().equals(d.getId()) && r.holdActive(now)).count();
            long left = Math.max(0, d.getMaxTeams() - confirmed - held);
            TeamDto champion = null;
            if (d.isBracketGenerated()) {
                var all = matches.findByDivision(d.getId());
                if (!all.isEmpty()) {
                    BracketMatch fin = all.get(all.size() - 1); // highest round = the final
                    if (fin.getStatus() == MatchStatus.DONE) champion = Names.team(fin.getWinner());
                }
            }
            dd.add(new DivisionDto(d.getId(), d.getName(), d.getEntryFee(), d.getMaxTeams(), confirmed, held, left,
                    d.isBracketGenerated(), champion));
            totalConfirmed += confirmed;
            totalLeft += left;
            if (minFee == null || d.getEntryFee().compareTo(minFee) < 0) minFee = d.getEntryFee();
        }
        Court c = t.getCourt();
        return new TournamentDto(t.getId(), c.getId(), c.getName(), c.getCity(), c.getAddress(), t.getName(), t.getDescription(),
                t.getDate(), t.getStartTime(), t.getRegistrationDeadline(), t.getStatus(), open, dd,
                minFee == null ? BigDecimal.ZERO : minFee, totalConfirmed, totalLeft);
    }

    RegistrationDto registrationDto(TeamRegistration r) {
        Tournament t = r.getDivision().getTournament();
        boolean canPay = r.getStatus() == TeamStatus.PENDING_PAYMENT && r.holdActive(Instant.now()) && r.getCheckoutUrl() != null;
        return new RegistrationDto(r.getId(), t.getId(), t.getName(), t.getDate(), t.getStartTime(), t.getCourt().getName(),
                r.getDivision().getId(), r.getDivision().getName(), Names.teamName(r), r.getPartnerName(), r.getPartnerEmail(),
                r.getStatus(), r.getAmount(), r.getHoldExpiresAt(), canPay, canPay ? r.getCheckoutUrl() : null, r.getPaidAt(),
                r.getPaymentMethod(), r.getStatusNote());
    }

    private static OwnerTeamDto ownerTeam(TeamRegistration r) {
        User c = r.getCaptain();
        return new OwnerTeamDto(r.getId(), Names.teamName(r), c.getName(), c.getEmail(), c.getPhone(), r.getPartnerName(),
                r.getPartnerEmail(), r.getPartnerPhone(), r.getStatus(), r.getAmount(), r.getPaymentMethod(), r.getPaymentId(),
                r.getPaidAt(), r.getHoldExpiresAt(), r.getCreatedAt(), r.getStatusNote());
    }

    private static BigDecimal collected(List<TeamRegistration> regs) {
        return regs.stream().filter(r -> r.getStatus() == TeamStatus.CONFIRMED && r.getPaidAt() != null)
                .map(TeamRegistration::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
