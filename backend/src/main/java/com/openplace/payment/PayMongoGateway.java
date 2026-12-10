package com.openplace.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.openplace.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;

/**
 * PayMongo Hosted Checkout (Checkout Sessions API).
 * Create: POST {base}/checkout_sessions  ·  Retrieve: GET {base}/checkout_sessions/{id}  ·  Expire: POST {base}/checkout_sessions/{id}/expire
 * Amounts are in centavos. Auth: HTTP basic with the secret key as username and an empty password.
 */
public class PayMongoGateway implements PaymentGateway {

    private static final Logger log = LoggerFactory.getLogger(PayMongoGateway.class);

    private final String base;
    private final String authHeader;
    private final List<String> methods;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public PayMongoGateway(String secretKey, String apiBase, List<String> methods) {
        this.base = apiBase.replaceAll("/+$", "");
        this.authHeader = "Basic " + Base64.getEncoder().encodeToString((secretKey + ":").getBytes(StandardCharsets.UTF_8));
        this.methods = methods;
    }

    @Override public String name() { return "paymongo"; }

    @Override
    public Checkout createCheckout(CheckoutRequest req) {
        ObjectNode attrs = json.createObjectNode();
        ArrayNode items = attrs.putArray("line_items");
        ObjectNode item = items.addObject();
        item.put("name", req.itemName());
        item.put("amount", req.amountCentavos());
        item.put("currency", "PHP");
        item.put("quantity", 1);
        ArrayNode pm = attrs.putArray("payment_method_types");
        methods.forEach(pm::add);
        attrs.put("success_url", req.successUrl());
        attrs.put("cancel_url", req.cancelUrl());
        attrs.put("reference_number", req.referenceNumber());
        attrs.put("description", req.description());
        attrs.put("send_email_receipt", true);
        ObjectNode billing = attrs.putObject("billing");
        billing.put("name", req.customerName());
        billing.put("email", req.customerEmail());
        ObjectNode meta = attrs.putObject("metadata");
        req.metadata().forEach(meta::put);
        ObjectNode body = json.createObjectNode();
        body.putObject("data").set("attributes", attrs);

        JsonNode res = send("POST", "/checkout_sessions", body.toString());
        String id = res.path("data").path("id").asText(null);
        String url = res.path("data").path("attributes").path("checkout_url").asText(null);
        if (id == null || url == null) {
            log.error("Unexpected PayMongo create response: {}", res);
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Payment provider returned an unexpected response. Please try again.");
        }
        return new Checkout(id, url);
    }

    @Override
    public Status retrieve(String checkoutId) {
        JsonNode res = send("GET", "/checkout_sessions/" + checkoutId, null);
        return parsePaid(res.path("data"));
    }

    @Override
    public void expire(String checkoutId) {
        try {
            send("POST", "/checkout_sessions/" + checkoutId + "/expire", "{}");
        } catch (RuntimeException e) {
            // 400 if a payment is already paid/in progress; the payment will then reach us via webhook or refresh.
            log.info("Could not expire checkout {}: {}", checkoutId, e.getMessage());
        }
    }

    /**
     * Reads a checkout session object (as returned by retrieve, or inside a webhook) and finds a paid payment.
     * Looks at attributes.payments[] and, as a fallback, attributes.payment_intent.attributes.payments[].
     */
    public static Status parsePaid(JsonNode session) {
        JsonNode attrs = session.path("attributes");
        for (JsonNode list : List.of(attrs.path("payments"), attrs.path("payment_intent").path("attributes").path("payments"))) {
            if (!list.isArray()) continue;
            for (JsonNode p : list) {
                JsonNode pa = p.path("attributes");
                if ("paid".equalsIgnoreCase(pa.path("status").asText())) {
                    String method = pa.path("source").path("type").asText(null);
                    if (method == null) method = pa.path("payment_method_type").asText(null);
                    Long amount = pa.has("amount") ? pa.path("amount").asLong() : null;
                    return new Status(true, p.path("id").asText(null), method, amount);
                }
            }
        }
        return Status.unpaid();
    }

    private JsonNode send(String method, String path, String body) {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(base + path))
                .timeout(Duration.ofSeconds(20))
                .header("Authorization", authHeader)
                .header("Accept", "application/json");
        if (body != null) b.header("Content-Type", "application/json").method(method, HttpRequest.BodyPublishers.ofString(body));
        else b.method(method, HttpRequest.BodyPublishers.noBody());
        try {
            HttpResponse<String> r = http.send(b.build(), HttpResponse.BodyHandlers.ofString());
            if (r.statusCode() >= 400) {
                log.warn("PayMongo {} {} -> {} {}", method, path, r.statusCode(), r.body());
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Payment provider error (" + r.statusCode() + "). Please try again.");
            }
            return json.readTree(r.body());
        } catch (ApiException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Payment provider didn't respond. Please try again.");
        } catch (Exception e) {
            log.warn("PayMongo {} {} failed: {}", method, path, e.toString());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Payment provider didn't respond. Please try again.");
        }
    }
}
