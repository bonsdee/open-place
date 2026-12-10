package com.openplace.repository;

import com.openplace.model.BracketMatch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BracketMatchRepository extends JpaRepository<BracketMatch, Long> {

    @Query("""
            select m from BracketMatch m left join fetch m.team1 left join fetch m.team2 left join fetch m.winner
            where m.division.id = :divisionId order by m.round, m.position
            """)
    List<BracketMatch> findByDivision(@Param("divisionId") Long divisionId);

    @Query("select m from BracketMatch m join fetch m.division d join fetch d.tournament t join fetch t.court c join fetch c.owner where m.id = :id")
    Optional<BracketMatch> findDetailed(@Param("id") Long id);

    Optional<BracketMatch> findByDivisionIdAndRoundAndPosition(Long divisionId, int round, int position);

    @Query("select count(m) from BracketMatch m where m.division.id = :divisionId and m.status = com.openplace.model.MatchStatus.DONE")
    long countPlayed(@Param("divisionId") Long divisionId);

    @Modifying
    @Query("delete from BracketMatch m where m.division.id = :divisionId")
    void deleteByDivision(@Param("divisionId") Long divisionId);
}
