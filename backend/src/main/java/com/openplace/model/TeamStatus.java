package com.openplace.model;

/**
 * PENDING_PAYMENT = spot held while the captain pays (not registered yet).
 * CONFIRMED = paid and registered. EXPIRED = hold ran out before payment. CANCELLED = captain gave up the hold.
 * REFUND_DUE = money received but the team can't be registered (late payment into a full division, tournament cancelled).
 */
public enum TeamStatus { PENDING_PAYMENT, CONFIRMED, EXPIRED, CANCELLED, REFUND_DUE }
