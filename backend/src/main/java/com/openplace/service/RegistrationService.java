package com.openplace.service;

import com.openplace.dto.TournamentDtos.*;
import com.openplace.exception.ApiException;
import com.openplace.model.*;
import com.openplace.payment.PaymentGateway;
import com.openplace.payment.Payments;
import com.openplace.repository.DivisionRepository;
import com.openplace.repository.TeamRegistrationRepository;
import com.openplace.repository.UserRepository;
import com.openplace.security.AuthUser;
import com.openplace.security.CurrentUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static com.openplace.service.AuthService.blankToNull;

/**
 * Duo registration with payment first:
 * 1. register() holds a spot (PENDING_PAYMENT) and creates a PayMongo checkout. The team is NOT registered yet.
 * 2. Payment is confirmed by the signed webhook, or by refresh() which asks PayMongo directly. Only then CONFIRMED.
 * 3. Holds that aren't paid in time expire and free the spot. Free divisions confirm immediately.
 */
@Service
public class RegistrationService {

    private static final Logger log = LoggerFactory.getLogger(RegistrationService.class);

    private final TeamRegistrationRepository teams;
    private final DivisionRepository divisions;
    private final UserRepository users;
    private final TournamentService tournamentService;
    private final Payments payments;
    private final Duration hold;
    private final String frontendUrl;

    public RegistrationService(TeamRegistrationRepository teams, DivisionRepository divisions, UserRepository users,
                               TournamentService tournamentService, Payments payments,
                               @Value("${app.payments.hold-minutes:30}") long holdMinutes,
                               @Value("${app.cors.allowed-origins}") String origins) {
        this.teams = teams;
        this.divisions = divisions;
        this.users = users;
        this.tournamentService = tournamentService;
        this.payments = payments;
        this.hold = Duration.ofMinutes(Math.max(1, holdMinutes));
        this.frontendUrl = origins.split(",")[0].trim().replaceAll("/+$", "");
    }

    @Transactional
    public RegisterResponse register(Long divisionId, RegisterRequest req) {
        AuthUser me = CurrentUser.require();
        Division d = divisions.findByIdForUpdate(divisionId).orElseThrow(() -> ApiException.notFound("Division not found."));
        d = divisions.findDetailed(divisionId).orElseThrow();
        Tournament t = d.getTournament();
        if (t.getCourt().getStatus() != CourtStatus.APPROVED) throw ApiException.notFound("Division not found.");
        if (!tournamentService.registrationOpen(t)) throw ApiException.badRequest("Registration for this tournament is closed.");

        User captain = users.findById(me.id()).orElseThrow(() -> ApiException.unauthorized("Please log in again."));
        String partnerEmail = req.partnerEmail().trim().toLowerCase();
        if (partnerEmail.equalsIgnoreCase(captain.getEmail())) throw ApiException.badRequest("Your partner needs a different email from yours.");

        Instant now = Instant.now();
        for (TeamRegistration r : teams.findActiveInDivision(divisionId)) {
            boolean active = r.getStatus() == TeamStatus.CONFIRMED || r.holdActive(now);
            if (!active) continue;
            String capEmail = r.getCaptain().getEmail().toLowerCase();
            if (r.getCaptain().getId().equals(me.id())) {
                throw ApiException.conflict(r.getStatus() == TeamStatus.CONFIRMED
                        ? "You're already registered in this division."
                        : "You already started a registration here. Use Complete payment under Your teams on this page to finish it.");
            }
            if (r.getPartnerEmail().equalsIgnoreCase(captain.getEmail())) throw ApiException.conflict("You're already on a team in this division.");
            if (r.getPartnerEmail().equalsIgnoreCase(partnerEmail) || capEmail.equals(partnerEmail)) {
                throw ApiException.conflict("Your partner is already on another team in this division.");
            }
        }
        if (teams.countTaken(divisionId, now) >= d.getMaxTeams()) {
            long confirmed = teams.countByDivisionIdAndStatus(divisionId, TeamStatus.CONFIRMED);
            throw ApiException.conflict(confirmed >= d.getMaxTeams()
                    ? "This division is full."
                    : "The last spots are on hold while other teams pay. Check back in " + hold.toMinutes()
                      + (hold.toMinutes() == 1 ? " minute" : " minutes") + " in case one opens up.");
        }

        TeamRegistration r = new TeamRegistration();
        r.setDivision(d);
        r.setCaptain(captain);
        r.setTeamName(blankToNull(req.teamName()));
        r.setPartnerName(req.partnerName().trim());
        r.setPartnerEmail(partnerEmail);
        r.setPartnerPhone(blankToNull(req.partnerPhone()));
        r.setAmount(d.getEntryFee());

        if (d.getEntryFee().signum() == 0) { // free division: nothing to pay
            r.setStatus(TeamStatus.CONFIRMED);
            r.setPaidAt(null);
            teams.save(r);
            return new RegisterResponse(tournamentService.registrationDto(r), null);
        }

        PaymentGateway gateway = payments.require();
        r.setStatus(TeamStatus.PENDING_PAYMENT);
        r.setHoldExpiresAt(now.plus(hold));
        teams.saveAndFlush(r); // need the id for the reference number

        String base = frontendUrl + "/tournaments/" + t.getId() + "/payment?reg=" + r.getId();
        var checkout = gateway.createCheckout(new PaymentGateway.CheckoutRequest(
                "OP-TEAM-" + r.getId(),
                t.getName() + " · " + d.getName() + " (team entry)",
                "Duo registration: " + Names.players(r),
                centavos(d.getEntryFee()),
                captain.getName(), captain.getEmail(),
                base + "&result=success", base + "&result=cancelled",
                Map.of("registration_id", String.valueOf(r.getId()), "tournament_id", String.valueOf(t.getId()))));
        r.setCheckoutId(checkout.id());
        r.setCheckoutUrl(checkout.url());
        return new RegisterResponse(tournamentService.registrationDto(r), checkout.url());
    }

    /** Called when the captain returns from checkout: asks the provider whether it's paid. */
    @Transactional
    public RegistrationDto refresh(Long id) {
        TeamRegistration r = requireOwn(id);
        if ((r.getStatus() == TeamStatus.PENDING_PAYMENT || r.getStatus() == TeamStatus.EXPIRED) && r.getCheckoutId() != null && payments.enabled()) {
            var status = payments.require().retrieve(r.getCheckoutId());
            if (status.paid()) applyPayment(r, status);
        }
        return tournamentService.registrationDto(r);
    }

    /** Captain gives up an unpaid hold. Paid registrations can't be cancelled here (contact the organizer). */
    @Transactional
    public void cancel(Long id) {
        TeamRegistration r = requireOwn(id);
        if (r.getStatus() != TeamStatus.PENDING_PAYMENT) throw ApiException.badRequest("Only unpaid registrations can be cancelled here.");
        if (r.getCheckoutId() != null && payments.enabled()) {
            var status = payments.require().retrieve(r.getCheckoutId());
            if (status.paid()) { applyPayment(r, status); throw ApiException.conflict("Your payment already went through, so you're registered."); }
            payments.require().expire(r.getCheckoutId());
        }
        r.setStatus(TeamStatus.CANCELLED);
    }

    @Transactional(readOnly = true)
    public List<RegistrationDto> mine() {
        return teams.findForCaptain(CurrentUser.require().id()).stream()
                .filter(r -> r.getStatus() != TeamStatus.CANCELLED || r.getStatusNote() != null)
                .map(tournamentService::registrationDto).toList();
    }

    // ---------- Payment confirmation (webhook / refresh / mock) ----------

    /** Webhook entry point: find the registration by checkout id (or our reference number) and apply the payment. */
    @Transactional
    public void onCheckoutPaid(String checkoutId, String referenceNumber, PaymentGateway.Status status) {
        TeamRegistration r = null;
        if (checkoutId != null) r = teams.findFirstByCheckoutId(checkoutId).orElse(null);
        if (r == null && referenceNumber != null && referenceNumber.startsWith("OP-TEAM-")) {
            try { r = teams.findById(Long.parseLong(referenceNumber.substring(8))).orElse(null); } catch (NumberFormatException ignored) { }
        }
        if (r == null) { log.warn("Paid checkout {} ({}) doesn't match any registration", checkoutId, referenceNumber); return; }
        applyPayment(r, status);
    }

    /** Idempotent. Confirms the team if the amount is right and there's still room; otherwise flags a refund. */
    void applyPayment(TeamRegistration r, PaymentGateway.Status status) {
        if (!status.paid()) return;
        if (r.getStatus() == TeamStatus.CONFIRMED || r.getStatus() == TeamStatus.REFUND_DUE) return; // already handled
        divisions.findByIdForUpdate(r.getDivision().getId()); // serialize with other registrations in this division

        r.setPaymentId(status.paymentId());
        r.setPaymentMethod(status.method());
        r.setPaidAt(Instant.now());

        long expected = centavos(r.getAmount());
        if (status.amountCentavos() != null && status.amountCentavos() < expected) {
            r.setStatus(TeamStatus.REFUND_DUE);
            r.setStatusNote("Paid amount (" + status.amountCentavos() + " centavos) was less than the entry fee.");
            log.warn("Registration {} underpaid: {} < {}", r.getId(), status.amountCentavos(), expected);
            return;
        }
        Instant now = Instant.now();
        boolean ownHoldActive = r.holdActive(now);
        Tournament t = r.getDivision().getTournament();
        boolean tournamentLive = t.getStatus() == TournamentStatus.OPEN || t.getStatus() == TournamentStatus.CLOSED;
        // Our own (possibly expired) hold doesn't count against capacity here.
        long othersTaken = teams.countTaken(r.getDivision().getId(), now) - (ownHoldActive ? 1 : 0);
        if (tournamentLive && !r.getDivision().isBracketGenerated() && (ownHoldActive || othersTaken < r.getDivision().getMaxTeams())) {
            r.setStatus(TeamStatus.CONFIRMED);
            r.setStatusNote(null);
        } else {
            r.setStatus(TeamStatus.REFUND_DUE);
            r.setStatusNote("Payment arrived after the spot was released and the division filled up. The organizer will refund you.");
            log.warn("Registration {} paid late into a full/closed division: refund due", r.getId());
        }
    }

    /** Local test mode only: simulate a successful payment. */
    @Transactional
    public RegistrationDto mockPay(Long id) {
        TeamRegistration r = requireOwn(id);
        if (r.getStatus() != TeamStatus.PENDING_PAYMENT && r.getStatus() != TeamStatus.EXPIRED) {
            return tournamentService.registrationDto(r);
        }
        var status = payments.mock().simulatePayment(r.getCheckoutId(), centavos(r.getAmount()), "gcash");
        applyPayment(r, status);
        return tournamentService.registrationDto(r);
    }

    @Transactional(readOnly = true)
    public RegistrationDto get(Long id) { return tournamentService.registrationDto(requireOwn(id)); }

    /** Every minute: release unpaid holds (after one last check with the provider in case a webhook was missed). */
    @Scheduled(fixedDelayString = "${app.payments.expiry-check-ms:60000}", initialDelay = 30000)
    @Transactional
    public void expireHolds() {
        List<TeamRegistration> due = teams.findExpiredHolds(Instant.now());
        for (TeamRegistration r : due) {
            try {
                if (r.getCheckoutId() != null && payments.enabled()) {
                    var status = payments.require().retrieve(r.getCheckoutId());
                    if (status.paid()) { applyPayment(r, status); continue; }
                    payments.require().expire(r.getCheckoutId());
                }
                r.setStatus(TeamStatus.EXPIRED);
            } catch (RuntimeException e) {
                log.warn("Couldn't check hold {}: {}", r.getId(), e.getMessage()); // try again next minute
            }
        }
        if (!due.isEmpty()) log.info("Processed {} expired registration holds", due.size());
    }

    private TeamRegistration requireOwn(Long id) {
        TeamRegistration r = teams.findDetailed(id).orElseThrow(() -> ApiException.notFound("Registration not found."));
        if (!r.getCaptain().getId().equals(CurrentUser.require().id())) throw ApiException.notFound("Registration not found.");
        return r;
    }

    static long centavos(BigDecimal pesos) {
        return pesos.movePointRight(2).setScale(0, java.math.RoundingMode.HALF_UP).longValueExact();
    }
}
