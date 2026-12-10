package com.openplace.model;

import jakarta.persistence.*;

import java.math.BigDecimal;

/** e.g. "Men's Doubles · Intermediate". Each division has its own team cap, entry fee and bracket. */
@Entity
@Table(name = "divisions")
public class Division {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tournament_id", nullable = false)
    private Tournament tournament;

    @Column(nullable = false, length = 80) private String name;
    /** Per team (the captain pays for both players). */
    @Column(name = "entry_fee", nullable = false, precision = 10, scale = 2) private BigDecimal entryFee = BigDecimal.ZERO;
    @Column(name = "max_teams", nullable = false) private int maxTeams;
    @Column(name = "sort_order", nullable = false) private int sortOrder;
    @Column(name = "bracket_generated", nullable = false) private boolean bracketGenerated = false;

    public Long getId() { return id; }
    public Tournament getTournament() { return tournament; }
    public void setTournament(Tournament tournament) { this.tournament = tournament; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public BigDecimal getEntryFee() { return entryFee; }
    public void setEntryFee(BigDecimal entryFee) { this.entryFee = entryFee; }
    public int getMaxTeams() { return maxTeams; }
    public void setMaxTeams(int maxTeams) { this.maxTeams = maxTeams; }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
    public boolean isBracketGenerated() { return bracketGenerated; }
    public void setBracketGenerated(boolean b) { this.bracketGenerated = b; }
}
