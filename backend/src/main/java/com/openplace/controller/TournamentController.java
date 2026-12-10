package com.openplace.controller;

import com.openplace.dto.TournamentDtos.*;
import com.openplace.service.BracketService;
import com.openplace.service.RegistrationService;
import com.openplace.service.TournamentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class TournamentController {
    private final TournamentService tournaments;
    private final RegistrationService registrations;
    private final BracketService brackets;

    public TournamentController(TournamentService tournaments, RegistrationService registrations, BracketService brackets) {
        this.tournaments = tournaments;
        this.registrations = registrations;
        this.brackets = brackets;
    }

    // ---- Public ----
    @GetMapping("/tournaments")
    public List<TournamentDto> list(@RequestParam(required = false) String q,
                                    @RequestParam(defaultValue = "false") boolean past) {
        return past ? tournaments.listPast() : tournaments.listUpcoming(q);
    }

    @GetMapping("/tournaments/{id}")
    public TournamentDetailDto detail(@PathVariable Long id) { return tournaments.detail(id); }

    @GetMapping("/tournaments/divisions/{divisionId}/bracket")
    public BracketDto bracket(@PathVariable Long divisionId) { return brackets.get(divisionId); }

    // ---- Logged-in captains ----
    @PostMapping("/tournaments/divisions/{divisionId}/register")
    @ResponseStatus(HttpStatus.CREATED)
    public RegisterResponse register(@PathVariable Long divisionId, @Valid @RequestBody RegisterRequest req) {
        return registrations.register(divisionId, req);
    }

    @GetMapping("/me/registrations")
    public List<RegistrationDto> myRegistrations() { return registrations.mine(); }

    @GetMapping("/registrations/{id}")
    public RegistrationDto registration(@PathVariable Long id) { return registrations.get(id); }

    @PostMapping("/registrations/{id}/refresh")
    public RegistrationDto refresh(@PathVariable Long id) { return registrations.refresh(id); }

    @PostMapping("/registrations/{id}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@PathVariable Long id) { registrations.cancel(id); }

    /** Local test mode only (PAYMENTS_MOCK=true and no PayMongo key). */
    @PostMapping("/payments/mock/{id}/pay")
    public RegistrationDto mockPay(@PathVariable Long id) { return registrations.mockPay(id); }

    // ---- Owners ----
    @GetMapping("/owner/tournaments")
    public List<OwnerTournamentRow> ownerList() { return tournaments.ownerList(); }

    @PostMapping("/owner/tournaments")
    @ResponseStatus(HttpStatus.CREATED)
    public TournamentDto create(@Valid @RequestBody TournamentRequest req) { return tournaments.create(req); }

    @GetMapping("/owner/tournaments/{id}")
    public OwnerTournamentDto ownerDetail(@PathVariable Long id) { return tournaments.ownerDetail(id); }

    @PutMapping("/owner/tournaments/{id}")
    public TournamentDto update(@PathVariable Long id, @Valid @RequestBody TournamentRequest req) { return tournaments.update(id, req); }

    @PostMapping("/owner/tournaments/{id}/close")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void close(@PathVariable Long id) { tournaments.setRegistrationOpen(id, false); }

    @PostMapping("/owner/tournaments/{id}/reopen")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reopen(@PathVariable Long id) { tournaments.setRegistrationOpen(id, true); }

    @PostMapping("/owner/tournaments/{id}/cancel")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelTournament(@PathVariable Long id) { tournaments.cancel(id); }

    @PostMapping("/owner/registrations/{id}/refunded")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void refunded(@PathVariable Long id) { tournaments.markRefunded(id); }

    @PostMapping("/owner/divisions/{divisionId}/bracket")
    public BracketDto generate(@PathVariable Long divisionId) { return brackets.generate(divisionId); }

    @DeleteMapping("/owner/divisions/{divisionId}/bracket")
    public BracketDto reset(@PathVariable Long divisionId) { return brackets.reset(divisionId); }

    @PostMapping("/owner/matches/{matchId}/result")
    public BracketDto result(@PathVariable Long matchId, @Valid @RequestBody ResultRequest req) { return brackets.recordResult(matchId, req); }

    @DeleteMapping("/owner/matches/{matchId}/result")
    public BracketDto clear(@PathVariable Long matchId) { return brackets.clearResult(matchId); }
}
