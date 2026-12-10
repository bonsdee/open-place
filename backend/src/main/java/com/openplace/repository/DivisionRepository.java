package com.openplace.repository;

import com.openplace.model.Division;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface DivisionRepository extends JpaRepository<Division, Long> {

    /** Row lock so two teams can't take the last spot at the same time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Division d where d.id = :id")
    Optional<Division> findByIdForUpdate(@Param("id") Long id);

    @Query("select d from Division d join fetch d.tournament t join fetch t.court c join fetch c.owner where d.id = :id")
    Optional<Division> findDetailed(@Param("id") Long id);

    @Query("select d from Division d where d.tournament.id = :tid order by d.sortOrder, d.id")
    List<Division> findByTournament(@Param("tid") Long tournamentId);

    @Query("select d from Division d where d.tournament.id in :tids order by d.sortOrder, d.id")
    List<Division> findByTournaments(@Param("tids") Collection<Long> tournamentIds);
}
