package com.openplace.payment;

/** What the registration flow needs from a payment provider. */
public interface PaymentGateway {

    record Checkout(String id, String url) {}

    /** Result of checking a checkout session. amountCentavos/paymentId/method are set when paid. */
    record Status(boolean paid, String paymentId, String method, Long amountCentavos) {
        public static Status unpaid() { return new Status(false, null, null, null); }
    }

    record CheckoutRequest(String referenceNumber, String itemName, String description, long amountCentavos,
                           String customerName, String customerEmail, String successUrl, String cancelUrl,
                           java.util.Map<String, String> metadata) {}

    String name();

    Checkout createCheckout(CheckoutRequest req);

    Status retrieve(String checkoutId);

    /** Best effort: stop a session from being paid after our hold ends. */
    void expire(String checkoutId);
}
