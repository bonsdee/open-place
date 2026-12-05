package com.openplace.repository;

import com.openplace.model.Court;
import com.openplace.model.CourtStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CourtRepository extends JpaRepository<Court, Long> {

    @Query("select c from Court c join fetch c.owner where c.owner.id = :ownerId order by c.createdAt desc")
    List<Court> findByOwner(@Param("ownerId") Long ownerId);

    @Query("select c from Court c join fetch c.owner where c.status = :status order by c.createdAt desc")
    List<Court> findByStatus(@Param("status") CourtStatus status);

    @Query("select c from Court c join fetch c.owner order by c.createdAt desc")
    List<Court> findAllWithOwner();

    @Query("""
            select c from Court c join fetch c.owner
            where c.status = com.openplace.model.CourtStatus.APPROVED
              and (lower(c.name) like :q or lower(c.city) like :q or lower(c.address) like :q)
            order by c.name
            """)
    /** q must be a lowercase LIKE pattern, e.g. "%makati%" ("%%" matches all). */
    List<Court> searchApproved(@Param("q") String q);

    long countByStatus(CourtStatus status);

    @Query("select distinct c.city from Court c where c.status = com.openplace.model.CourtStatus.APPROVED order by c.city")
    List<String> approvedCities();
}
