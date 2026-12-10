package com.openplace.service;

import com.openplace.dto.TournamentDtos.*;
import com.openplace.exception.ApiException;
import com.openplace.model.*;
import com.openplace.repository.BracketMatchRepository;
import com.openplace.repository.DivisionRepository;
import com.openplace.repository.TeamRegistrationRepository;
import com.openplace.security.AuthUser;
import com.openplace.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * Single-elimination brackets. Teams are drawn at random, the bracket is padded to a power of two,
 * and byes go to the top of the draw (standard seeding) so a bye never meets a bye.
 */
@Service
@Transactional(readOnly = true)
public class BracketService {

    private final DivisionRepository divisions;
    private final TeamRegistrationRepository teams;
    private final BracketMatchRepository matches;
    private final TournamentService tournamentService;

    public BracketService(DivisionRepository divisions, TeamRegistrationRepository teams, BracketMatchRepository matches,
                          TournamentService tournamentService) {
        this.divisions = divisions;
        this.teams = teams;
        this.matches = matches;
        this.tournamentService = tournamentService;
    }

    public BracketDto get(Long divisionId) {
        Division d = divisions.findDetailed(divisionId).orElseThrow(() -> ApiException.notFound("Division not found."));
        AuthUser viewer = CurrentUser.optional().orElse(null);
        if (d.getTournament().getCourt().getStatus() != CourtStatus.APPROVED && !CourtService.canManage(d.getTournament().getCourt(), viewer)) {
            throw ApiException.notFound("Division not found.");
        }
        return dto(d);
    }

    @Transactional
    public BracketDto generate(Long divisionId) {
        Division d = requireManageable(divisionId);
        Tournament t = d.getTournament();
        if (t.getStatus() == TournamentStatus.CANCELLED) throw ApiException.badRequest("This tournament was cancelled.");
        if (tournamentService.registrationOpen(t)) throw ApiException.badRequest("Close registration before generating brackets.");
        if (d.isBracketGenerated()) throw ApiException.conflict("The bracket for this division already exists.");
        long paying = teams.findActiveInDivision(divisionId).stream().filter(r -> r.holdActive(Instant.now())).count();
        if (paying > 0) throw ApiException.conflict(paying + " team(s) are still paying. Try again once their payment window ends.");

        List<TeamRegistration> entrants = new ArrayList<>(teams.findByDivisionAndStatus(divisionId, TeamStatus.CONFIRMED));
        if (entrants.size() < 2) throw ApiException.badRequest("At least 2 paid teams are needed for a bracket.");
        Collections.shuffle(entrants); // random draw

        int n = entrants.size();
        int size = 1;
        while (size < n) size *= 2;
        int rounds = Integer.numberOfTrailingZeros(size);
        int[] order = seedOrder(size);

        Map<String, BracketMatch> slots = new HashMap<>();
        for (int r = 1; r <= rounds; r++) {
            int count = size >> r;
            for (int p = 0; p < count; p++) {
                BracketMatch m = new BracketMatch();
                m.setDivision(d);
                m.setRound(r);
                m.setPosition(p);
                if (r == 1) {
                    m.setTeam1(seed(entrants, order[2 * p]));
                    m.setTeam2(seed(entrants, order[2 * p + 1]));
                }
                slots.put(r + ":" + p, matches.save(m));
            }
        }
        // Byes: the lone team goes straight through.
        for (int p = 0; p < size / 2; p++) {
            BracketMatch m = slots.get("1:" + p);
            TeamRegistration solo = m.getTeam1() == null ? m.getTeam2() : m.getTeam2() == null ? m.getTeam1() : null;
            if (solo != null) {
                m.setWinner(solo);
                m.setStatus(MatchStatus.BYE);
                place(slots.get("2:" + (p / 2)), p, solo);
            }
        }
        d.setBracketGenerated(true);
        if (t.getStatus() == TournamentStatus.OPEN) t.setStatus(TournamentStatus.CLOSED);
        matches.flush();
        return dto(d);
    }

    @Transactional
    public BracketDto reset(Long divisionId) {
        Division d = requireManageable(divisionId);
        if (matches.countPlayed(divisionId) > 0) throw ApiException.conflict("Results have been recorded. Clear them first, from the final backwards.");
        matches.deleteByDivision(divisionId);
        d.setBracketGenerated(false);
        return dto(d);
    }

    @Transactional
    public BracketDto recordResult(Long matchId, ResultRequest req) {
        BracketMatch m = requireManageableMatch(matchId);
        if (m.getStatus() == MatchStatus.BYE) throw ApiException.badRequest("This is a bye. The team goes through automatically.");
        if (m.getTeam1() == null || m.getTeam2() == null) throw ApiException.badRequest("Both teams must be known before recording a result.");
        TeamRegistration winner = Objects.equals(m.getTeam1().getId(), req.winnerTeamId()) ? m.getTeam1()
                : Objects.equals(m.getTeam2().getId(), req.winnerTeamId()) ? m.getTeam2() : null;
        if (winner == null) throw ApiException.badRequest("The winner must be one of the two teams in this match.");

        Optional<BracketMatch> next = next(m);
        if (next.isPresent() && next.get().getStatus() == MatchStatus.DONE && m.getWinner() != null && !m.getWinner().getId().equals(winner.getId())) {
            throw ApiException.conflict("The next match already has a result. Clear it first to change this winner.");
        }
        m.setWinner(winner);
        m.setScore(req.score() == null || req.score().isBlank() ? null : req.score().trim());
        m.setStatus(MatchStatus.DONE);
        next.ifPresent(n -> place(n, m.getPosition(), winner));
        updateCompletion(m.getDivision().getTournament());
        return dto(m.getDivision());
    }

    @Transactional
    public BracketDto clearResult(Long matchId) {
        BracketMatch m = requireManageableMatch(matchId);
        if (m.getStatus() != MatchStatus.DONE) throw ApiException.badRequest("There's no result to clear.");
        Optional<BracketMatch> next = next(m);
        if (next.isPresent() && next.get().getStatus() == MatchStatus.DONE) throw ApiException.conflict("Clear the next match's result first.");
        m.setWinner(null);
        m.setScore(null);
        m.setStatus(MatchStatus.PENDING);
        next.ifPresent(n -> place(n, m.getPosition(), null));
        Tournament t = m.getDivision().getTournament();
        if (t.getStatus() == TournamentStatus.COMPLETED) t.setStatus(TournamentStatus.CLOSED);
        return dto(m.getDivision());
    }

    // ---------- helpers ----------

    /** Standard bracket order: for 8 → [1,8,4,5,2,7,3,6], so seed 1 meets 8, and 1 and 2 can only meet in the final. */
    static int[] seedOrder(int size) {
        List<Integer> order = new ArrayList<>(List.of(1, 2));
        while (order.size() < size) {
            int n = order.size() * 2;
            List<Integer> next = new ArrayList<>();
            for (int s : order) { next.add(s); next.add(n + 1 - s); }
            order = next;
        }
        return order.stream().mapToInt(Integer::intValue).toArray();
    }

    private static TeamRegistration seed(List<TeamRegistration> entrants, int seed) {
        return seed <= entrants.size() ? entrants.get(seed - 1) : null;
    }

    private Optional<BracketMatch> next(BracketMatch m) {
        return matches.findByDivisionIdAndRoundAndPosition(m.getDivision().getId(), m.getRound() + 1, m.getPosition() / 2);
    }

    /** Puts a team into the right slot of the next match (top slot for even positions). */
    private static void place(BracketMatch next, int fromPosition, TeamRegistration team) {
        if (next == null) return;
        if (fromPosition % 2 == 0) next.setTeam1(team); else next.setTeam2(team);
    }

    private void updateCompletion(Tournament t) {
        boolean allDone = true;
        for (Division d : divisions.findByTournament(t.getId())) {
            var all = matches.findByDivision(d.getId());
            if (all.isEmpty() || all.get(all.size() - 1).getStatus() != MatchStatus.DONE) { allDone = false; break; }
        }
        if (allDone) t.setStatus(TournamentStatus.COMPLETED);
    }

    private Division requireManageable(Long divisionId) {
        Division d = divisions.findDetailed(divisionId).orElseThrow(() -> ApiException.notFound("Division not found."));
        if (!CourtService.canManage(d.getTournament().getCourt(), CurrentUser.require())) throw ApiException.forbidden("You don't manage this tournament.");
        return d;
    }

    private BracketMatch requireManageableMatch(Long matchId) {
        BracketMatch m = matches.findDetailed(matchId).orElseThrow(() -> ApiException.notFound("Match not found."));
        if (!CourtService.canManage(m.getDivision().getTournament().getCourt(), CurrentUser.require())) throw ApiException.forbidden("You don't manage this tournament.");
        return m;
    }

    private BracketDto dto(Division d) {
        var all = matches.findByDivision(d.getId());
        int rounds = all.stream().mapToInt(BracketMatch::getRound).max().orElse(0);
        TeamDto champion = null;
        if (!all.isEmpty()) {
            BracketMatch fin = all.get(all.size() - 1);
            if (fin.getStatus() == MatchStatus.DONE) champion = Names.team(fin.getWinner());
        }
        List<MatchDto> list = all.stream().map(m -> new MatchDto(m.getId(), m.getRound(), m.getPosition(),
                Names.team(m.getTeam1()), Names.team(m.getTeam2()),
                m.getWinner() == null ? null : m.getWinner().getId(), m.getScore(), m.getStatus())).toList();
        return new BracketDto(d.getId(), d.getName(), rounds, list, champion);
    }
}
