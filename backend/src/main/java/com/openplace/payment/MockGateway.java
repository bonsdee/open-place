package com.openplace.payment;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Local test mode (no PayMongo keys): "checkout" is a page in our own frontend with Pay / Cancel buttons.
 * Never enabled unless PAYMENTS_MOCK=true (on by default only in the dev profile).
 */
public class MockGateway implements PaymentGateway {

    private final String frontendUrl;
    private final Map<String, Status> paid = new ConcurrentHashMap<>();
    private final Map<String, Long> regByCheckout = new ConcurrentHashMap<>();

    public MockGateway(String frontendUrl) { this.frontendUrl = frontendUrl; }

    @Override public String name() { return "mock"; }

    @Override
    public Checkout createCheckout(CheckoutRequest req) {
        String id = "mock_cs_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        long regId = Long.parseLong(req.metadata().get("registration_id"));
        regByCheckout.put(id, regId);
        return new Checkout(id, frontendUrl + "/pay/mock/" + regId);
    }

    @Override
    public Status retrieve(String checkoutId) { return paid.getOrDefault(checkoutId, Status.unpaid()); }

    @Override
    public void expire(String checkoutId) { /* nothing to do */ }

    /** Simulates the customer paying on the hosted page. */
    public Status simulatePayment(String checkoutId, long amountCentavos, String method) {
        Status s = new Status(true, "mock_pay_" + UUID.randomUUID().toString().substring(0, 12), method, amountCentavos);
        paid.put(checkoutId, s);
        return s;
    }
}
