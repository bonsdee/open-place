package com.openplace.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.openplace.payment.PayMongoGateway;
import com.openplace.payment.PaymentGateway;
import com.openplace.payment.Payments;
import com.openplace.payment.WebhookVerifier;
import com.openplace.service.RegistrationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * PayMongo webhook. Register this URL in the PayMongo dashboard for the event checkout_session.payment.paid:
 *   https://<your-api>/api/payments/paymongo/webhook
 * The signature is checked against the raw body before anything is parsed.
 */
@RestController
@RequestMapping("/api/payments/paymongo")
public class PaymentWebhookController {

    private static final Logger log = LoggerFactory.getLogger(PaymentWebhookController.class);
    private final WebhookVerifier verifier;
    private final RegistrationService registrations;
    private final Payments payments;
    private final ObjectMapper json = new ObjectMapper();

    public PaymentWebhookController(WebhookVerifier verifier, RegistrationService registrations, Payments payments) {
        this.verifier = verifier;
        this.registrations = registrations;
        this.payments = payments;
    }

    @PostMapping("/webhook")
    public ResponseEntity<Map<String, String>> webhook(@RequestHeader(value = "Paymongo-Signature", required = false) String signature,
                                                       @RequestBody String rawBody) {
        if (!verifier.configured()) {
            log.error("PayMongo webhook received but PAYMONGO_WEBHOOK_SECRET isn't set. Ignoring.");
            return ResponseEntity.status(503).body(Map.of("message", "Webhook secret not configured"));
        }
        if (!verifier.verify(signature, rawBody)) {
            log.warn("Rejected PayMongo webhook with an invalid signature");
            return ResponseEntity.status(401).body(Map.of("message", "Invalid signature"));
        }
        try {
            JsonNode root = json.readTree(rawBody);
            JsonNode data = root.path("data");
            // Event envelope: data.attributes.type + data.attributes.data (also accept data.type + data.data)
            String type = firstText(data.path("attributes").path("type"), data.path("type"));
            JsonNode session = data.path("attributes").path("data");
            if (session.isMissingNode() || session.isNull()) session = data.path("data");

            if (!"checkout_session.payment.paid".equals(type)) {
                return ResponseEntity.ok(Map.of("message", "ignored " + type));
            }
            String checkoutId = session.path("id").asText(null);
            String reference = session.path("attributes").path("reference_number").asText(null);
            PaymentGateway.Status status = PayMongoGateway.parsePaid(session);
            if (!status.paid() && checkoutId != null && payments.enabled()) {
                status = payments.require().retrieve(checkoutId); // payload didn't include payments; ask PayMongo
            }
            registrations.onCheckoutPaid(checkoutId, reference, status);
            return ResponseEntity.ok(Map.of("message", "ok"));
        } catch (Exception e) {
            log.error("Failed to process PayMongo webhook", e);
            return ResponseEntity.status(500).body(Map.of("message", "error")); // PayMongo will retry
        }
    }

    private static String firstText(JsonNode... nodes) {
        for (JsonNode n : nodes) if (n != null && n.isTextual()) return n.asText();
        return null;
    }
}
