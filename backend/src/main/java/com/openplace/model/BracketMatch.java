package com.openplace.model;

import jakarta.persistence.*;

/** One match in a single-elimination bracket. Round 1 is the first round; the winner of (r, p) moves to (r+1, p/2). */
@Entity
@Table(name = "bracket_matches",
        uniqueConstraints = @UniqueConstraint(name = "uk_match_slot", columnNames = {"division_id", "round_no", "position"}))
public class BracketMatch {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "division_id", nullable = false)
    private Division division;

    @Column(name = "round_no", nullable = false) private int round;
    @Column(nullable = false) private int position;

    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "team1_id") private TeamRegistration team1;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "team2_id") private TeamRegistration team2;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "winner_id") private TeamRegistration winner;

    @Column(length = 60) private String score;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 10)
    private MatchStatus status = MatchStatus.PENDING;

    public Long getId() { return id; }
    public Division getDivision() { return division; }
    public void setDivision(Division division) { this.division = division; }
    public int getRound() { return round; }
    public void setRound(int round) { this.round = round; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public TeamRegistration getTeam1() { return team1; }
    public void setTeam1(TeamRegistration team1) { this.team1 = team1; }
    public TeamRegistration getTeam2() { return team2; }
    public void setTeam2(TeamRegistration team2) { this.team2 = team2; }
    public TeamRegistration getWinner() { return winner; }
    public void setWinner(TeamRegistration winner) { this.winner = winner; }
    public String getScore() { return score; }
    public void setScore(String score) { this.score = score; }
    public MatchStatus getStatus() { return status; }
    public void setStatus(MatchStatus status) { this.status = status; }
}
