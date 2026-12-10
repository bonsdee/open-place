package com.openplace.payment;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

/**
 * Verifies the Paymongo-Signature header: "t=<timestamp>,te=<test sig>,li=<live sig>".
 * Expected signature = hex(HMAC-SHA256(webhookSecret, t + "." + rawBody)), compared against te (test) or li (live).
 */
@Component
public class WebhookVerifier {

    private final String secret;

    public WebhookVerifier(@Value("${app.payments.paymongo-webhook-secret:}") String secret) {
        this.secret = secret == null ? "" : secret.trim();
    }

    public boolean configured() { return !secret.isEmpty(); }

    public boolean verify(String header, String rawBody) {
        if (!configured() || header == null || rawBody == null) return false;
        String t = null, te = null, li = null;
        for (String part : header.split(",")) {
            int eq = part.indexOf('=');
            if (eq < 0) continue;
            String k = part.substring(0, eq).trim(), v = part.substring(eq + 1).trim();
            switch (k) {
                case "t" -> t = v;
                case "te" -> te = v;
                case "li" -> li = v;
                default -> { }
            }
        }
        if (t == null) return false;
        String expected = hmac(t + "." + rawBody);
        return matches(expected, te) || matches(expected, li);
    }

    private static boolean matches(String expected, String given) {
        return given != null && !given.isEmpty()
                && MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), given.toLowerCase().getBytes(StandardCharsets.UTF_8));
    }

    private String hmac(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
