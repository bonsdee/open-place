package com.openplace.payment;

import com.openplace.exception.ApiException;
import org.springframework.http.HttpStatus;

/** Holder for the active payment gateway (PayMongo, mock, or none). */
public class Payments {
    private final PaymentGateway gateway;

    public Payments(PaymentGateway gateway) { this.gateway = gateway; }

    public boolean enabled() { return gateway != null; }

    public boolean isMock() { return gateway instanceof MockGateway; }

    public PaymentGateway require() {
        if (gateway == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Online payment isn't set up yet. Please contact the organizer.");
        }
        return gateway;
    }

    public MockGateway mock() {
        if (!(gateway instanceof MockGateway m)) throw ApiException.notFound("Not found.");
        return m;
    }

    public String providerName() { return gateway == null ? "none" : gateway.name(); }
}
