package com.openplace.repository;

import com.openplace.model.Booking;
import com.openplace.model.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    Optional<Booking> findBySessionIdAndUserId(Long sessionId, Long userId);

    long countBySessionIdAndStatus(Long sessionId, BookingStatus status);

    @Query("""
            select b from Booking b join fetch b.user
            where b.session.id = :sessionId and b.status in :statuses
            order by b.joinedAt
            """)
    List<Booking> findBySessionAndStatuses(@Param("sessionId") Long sessionId,
                                           @Param("statuses") Collection<BookingStatus> statuses);

    @Query("""
            select b from Booking b join fetch b.session s join fetch s.court
            where b.user.id = :userId and b.status <> com.openplace.model.BookingStatus.CANCELLED
            order by s.date desc, s.startTime desc
            """)
    List<Booking> findActiveForUser(@Param("userId") Long userId);

    @Query("""
            select b from Booking b join fetch b.session s join fetch s.court c join fetch c.owner join fetch b.user
            where b.id = :id
            """)
    Optional<Booking> findDetailed(@Param("id") Long id);

    /** Confirmed + waitlisted counts for many sessions in one query: [sessionId, status, count]. */
    @Query("""
            select b.session.id, b.status, count(b) from Booking b
            where b.session.id in :sessionIds and b.status <> com.openplace.model.BookingStatus.CANCELLED
            group by b.session.id, b.status
            """)
    List<Object[]> countsForSessions(@Param("sessionIds") Collection<Long> sessionIds);

    long countByStatus(BookingStatus status);

    /** [sessionId, status, paid, count] for every active booking at an owner's courts. */
    @Query("""
            select b.session.id, b.status, b.paid, count(b) from Booking b
            where b.session.court.owner.id = :ownerId and b.status <> com.openplace.model.BookingStatus.CANCELLED
            group by b.session.id, b.status, b.paid
            """)
    List<Object[]> statsForOwner(@Param("ownerId") Long ownerId);

    @Query("""
            select count(b) from Booking b
            where b.status = com.openplace.model.BookingStatus.CONFIRMED
              and b.session.status = com.openplace.model.SessionStatus.OPEN
              and b.session.court.status = com.openplace.model.CourtStatus.APPROVED
              and b.session.date >= :today
              and (b.session.date > :today or b.session.endTime > :nowTime)
            """)
    long countConfirmedPublicFrom(@Param("today") java.time.LocalDate today, @Param("nowTime") java.time.LocalTime nowTime);

    @Query("select b from Booking b where b.user.id = :userId and b.session.id in :sessionIds")
    List<Booking> findForUserInSessions(@Param("userId") Long userId, @Param("sessionIds") Collection<Long> sessionIds);

    @Query("""
            select count(b) from Booking b
            where b.session.id = :sessionId and b.status = com.openplace.model.BookingStatus.WAITLISTED
              and b.joinedAt < :joinedAt
            """)
    long countWaitlistAhead(@Param("sessionId") Long sessionId, @Param("joinedAt") java.time.Instant joinedAt);

}
