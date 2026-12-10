package com.openplace.service;

import com.openplace.dto.TournamentDtos.TeamDto;
import com.openplace.model.TeamRegistration;

public final class Names {
    private Names() {}

    /** "Juan Dela Cruz" -> "Juan D." */
    public static String shortName(String full) {
        if (full == null || full.isBlank()) return "";
        String[] parts = full.trim().split("\\s+");
        if (parts.length == 1) return parts[0];
        return parts[0] + " " + parts[parts.length - 1].charAt(0) + ".";
    }

    public static String players(TeamRegistration t) {
        return shortName(t.getCaptain().getName()) + " & " + shortName(t.getPartnerName());
    }

    public static String teamName(TeamRegistration t) {
        return t.getTeamName() != null && !t.getTeamName().isBlank() ? t.getTeamName() : players(t);
    }

    public static TeamDto team(TeamRegistration t) {
        return t == null ? null : new TeamDto(t.getId(), teamName(t), players(t));
    }
}
