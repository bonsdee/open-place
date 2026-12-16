package com.openplace.repository;

import com.openplace.model.TeamRegistration;
import com.openplace.model.TeamStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TeamRegistrationRepository extends JpaRepository<TeamRegistration, Long> {

    @Query("""
            select r from TeamRegistration r join fetch r.captain join fetch r.division d join fetch d.tournament t join fetch t.court c join fetch c.owner
            where r.id = :id
            """)
    Optional<TeamRegistration> findDetailed(@Param("id") Long id);

    Optional<TeamRegistration> findFirstByCheckoutId(String checkoutId);

    @Query("select r from TeamRegistration r join fetch r.captain where r.division.id in :divisionIds order by r.createdAt")
    List<TeamRegistration> findByDivisions(@Param("divisionIds") Collection<Long> divisionIds);

    @Query("select r from TeamRegistration r join fetch r.captain where r.division.id = :divisionId and r.status = :status order by r.paidAt, r.createdAt")
    List<TeamRegistration> findByDivisionAndStatus(@Param("divisionId") Long divisionId, @Param("status") TeamStatus status);

    @Query("""
            select count(r) from TeamRegistration r where r.division.id = :divisionId
              and (r.status = com.openplace.model.TeamStatus.CONFIRMED
                   or (r.status = com.openplace.model.TeamStatus.PENDING_PAYMENT and r.holdExpiresAt > :now))
            """)
    long countTaken(@Param("divisionId") Long divisionId, @Param("now") Instant now);

    @Query("""
            select r from TeamRegistration r join fetch r.captain join fetch r.division d join fetch d.tournament t join fetch t.court
            where r.captain.id = :userId order by t.date desc, r.createdAt desc
            """)
    List<TeamRegistration> findForCaptain(@Param("userId") Long userId);

    @Query("""
            select r from TeamRegistration r where r.division.id = :divisionId
              and r.status in (com.openplace.model.TeamStatus.CONFIRMED, com.openplace.model.TeamStatus.PENDING_PAYMENT)
            """)
    List<TeamRegistration> findActiveInDivision(@Param("divisionId") Long divisionId);

    @Query("select r from TeamRegistration r where r.status = com.openplace.model.TeamStatus.PENDING_PAYMENT and r.holdExpiresAt <= :now")
    List<TeamRegistration> findExpiredHolds(@Param("now") Instant now);

    long countByDivisionIdAndStatus(Long divisionId, com.openplace.model.TeamStatus status);
}
