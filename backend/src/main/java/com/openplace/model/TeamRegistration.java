package com.openplace.model;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;

/** A duo in a division. The captain registers both players and pays; the team counts only once CONFIRMED (paid). */
@Entity
@Table(name = "team_registrations", indexes = {
        @Index(name = "idx_team_checkout", columnList = "checkout_id"),
        @Index(name = "idx_team_division_status", columnList = "division_id,status")})
public class TeamRegistration {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "division_id", nullable = false)
    private Division division;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "captain_id", nullable = false)
    private User captain;

    @Column(name = "team_name", length = 60) private String teamName;
    @Column(name = "partner_name", nullable = false, length = 100) private String partnerName;
    @Column(name = "partner_email", nullable = false, length = 150) private String partnerEmail;
    @Column(name = "partner_phone", length = 30) private String partnerPhone;

    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private TeamStatus status = TeamStatus.PENDING_PAYMENT;

    @Column(nullable = false, precision = 10, scale = 2) private BigDecimal amount = BigDecimal.ZERO;
    @Column(name = "hold_expires_at") private Instant holdExpiresAt;

    // PayMongo
    @Column(name = "checkout_id", length = 80) private String checkoutId;
    @Column(name = "checkout_url", length = 500) private String checkoutUrl;
    @Column(name = "payment_id", length = 80) private String paymentId;
    @Column(name = "payment_method", length = 30) private String paymentMethod;
    @Column(name = "paid_at") private Instant paidAt;
    @Column(name = "status_note", length = 300) private String statusNote;

    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Division getDivision() { return division; }
    public void setDivision(Division division) { this.division = division; }
    public User getCaptain() { return captain; }
    public void setCaptain(User captain) { this.captain = captain; }
    public String getTeamName() { return teamName; }
    public void setTeamName(String teamName) { this.teamName = teamName; }
    public String getPartnerName() { return partnerName; }
    public void setPartnerName(String partnerName) { this.partnerName = partnerName; }
    public String getPartnerEmail() { return partnerEmail; }
    public void setPartnerEmail(String partnerEmail) { this.partnerEmail = partnerEmail; }
    public String getPartnerPhone() { return partnerPhone; }
    public void setPartnerPhone(String partnerPhone) { this.partnerPhone = partnerPhone; }
    public TeamStatus getStatus() { return status; }
    public void setStatus(TeamStatus status) { this.status = status; }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
    public Instant getHoldExpiresAt() { return holdExpiresAt; }
    public void setHoldExpiresAt(Instant holdExpiresAt) { this.holdExpiresAt = holdExpiresAt; }
    public String getCheckoutId() { return checkoutId; }
    public void setCheckoutId(String checkoutId) { this.checkoutId = checkoutId; }
    public String getCheckoutUrl() { return checkoutUrl; }
    public void setCheckoutUrl(String checkoutUrl) { this.checkoutUrl = checkoutUrl; }
    public String getPaymentId() { return paymentId; }
    public void setPaymentId(String paymentId) { this.paymentId = paymentId; }
    public String getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(String paymentMethod) { this.paymentMethod = paymentMethod; }
    public Instant getPaidAt() { return paidAt; }
    public void setPaidAt(Instant paidAt) { this.paidAt = paidAt; }
    public String getStatusNote() { return statusNote; }
    public void setStatusNote(String statusNote) { this.statusNote = statusNote; }
    public Instant getCreatedAt() { return createdAt; }

    public boolean holdActive(Instant now) {
        return status == TeamStatus.PENDING_PAYMENT && holdExpiresAt != null && holdExpiresAt.isAfter(now);
    }
}
