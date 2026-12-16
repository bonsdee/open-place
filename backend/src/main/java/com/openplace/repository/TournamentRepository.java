package com.openplace.repository;

import com.openplace.model.Tournament;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TournamentRepository extends JpaRepository<Tournament, Long> {

    boolean existsByCourtId(Long courtId);


    @Query("select t from Tournament t join fetch t.court c join fetch c.owner where t.id = :id")
    Optional<Tournament> findDetailed(@Param("id") Long id);

    @Query("""
            select t from Tournament t join fetch t.court c
            where c.status = com.openplace.model.CourtStatus.APPROVED
              and t.status <> com.openplace.model.TournamentStatus.CANCELLED
              and t.date >= :from
              and (lower(t.name) like :q or lower(c.name) like :q or lower(c.city) like :q)
            order by t.date, t.startTime
            """)
    List<Tournament> searchUpcoming(@Param("from") LocalDate from, @Param("q") String q);

    @Query("""
            select t from Tournament t join fetch t.court c
            where c.status = com.openplace.model.CourtStatus.APPROVED
              and t.status <> com.openplace.model.TournamentStatus.CANCELLED and t.date < :before
            order by t.date desc
            """)
    List<Tournament> findPast(@Param("before") LocalDate before);

    @Query("select t from Tournament t join fetch t.court c where c.owner.id = :ownerId order by t.date desc")
    List<Tournament> findForOwner(@Param("ownerId") Long ownerId);
}
