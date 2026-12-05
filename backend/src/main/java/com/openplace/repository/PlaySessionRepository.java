package com.openplace.repository;

import com.openplace.model.PlaySession;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PlaySessionRepository extends JpaRepository<PlaySession, Long> {

    /** Row lock so two players can't grab the last spot at the same time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from PlaySession s where s.id = :id")
    Optional<PlaySession> findByIdForUpdate(@Param("id") Long id);

    @Query("select s from PlaySession s join fetch s.court c join fetch c.owner where s.id = :id")
    Optional<PlaySession> findDetailed(@Param("id") Long id);

    @Query("""
            select s from PlaySession s join fetch s.court c
            where c.status = com.openplace.model.CourtStatus.APPROVED
              and s.status = com.openplace.model.SessionStatus.OPEN
              and s.date between :from and :to
              and (lower(c.name) like :q or lower(c.city) like :q or lower(s.title) like :q)
            order by s.date, s.startTime
            """)
    /** q must be a lowercase LIKE pattern, e.g. "%makati%" ("%%" matches all). */
    List<PlaySession> searchUpcoming(@Param("from") LocalDate from,
                                     @Param("to") LocalDate to,
                                     @Param("q") String q);

    @Query("select s from PlaySession s join fetch s.court c where c.id = :courtId and s.date >= :from order by s.date, s.startTime")
    List<PlaySession> findByCourtFrom(@Param("courtId") Long courtId, @Param("from") LocalDate from);

    @Query("select s from PlaySession s join fetch s.court c where c.id = :courtId order by s.date desc, s.startTime desc")
    List<PlaySession> findAllByCourt(@Param("courtId") Long courtId);

    @Query("""
            select coalesce(sum(s.maxPlayers), 0) from PlaySession s
            where s.court.status = com.openplace.model.CourtStatus.APPROVED
              and s.status = com.openplace.model.SessionStatus.OPEN and s.date >= :from
            """)
    long sumCapacityPublic(@Param("from") LocalDate from);

    @Query("""
            select count(s) from PlaySession s
            where s.court.status = com.openplace.model.CourtStatus.APPROVED
              and s.status = com.openplace.model.SessionStatus.OPEN and s.date between :from and :to
            """)
    long countPublic(@Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("select s from PlaySession s join fetch s.court c where c.owner.id = :ownerId order by s.date, s.startTime")
    List<PlaySession> findAllForOwner(@Param("ownerId") Long ownerId);

    @Query("select count(s) from PlaySession s where s.date >= :from and s.status = com.openplace.model.SessionStatus.OPEN")
    long countUpcoming(@Param("from") LocalDate from);
}
