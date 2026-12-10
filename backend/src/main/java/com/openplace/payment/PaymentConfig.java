package com.openplace.payment;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

import java.util.Arrays;
import java.util.List;

@Configuration
public class PaymentConfig {
    private static final Logger log = LoggerFactory.getLogger(PaymentConfig.class);

    /** PayMongo if a secret key is set; the local mock if PAYMENTS_MOCK=true; otherwise payments are off. */
    @Bean
    public Payments payments(
            @Value("${app.payments.paymongo-secret-key:}") String secretKey,
            @Value("${app.payments.paymongo-api-base}") String apiBase,
            @Value("${app.payments.methods}") String methods,
            @Value("${app.payments.mock:false}") boolean mock,
            @Value("${app.cors.allowed-origins}") String origins,
            Environment env) {
        if (secretKey != null && !secretKey.isBlank()) {
            List<String> m = Arrays.stream(methods.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
            log.info("Payments: PayMongo ({} mode), methods {}", secretKey.startsWith("sk_live") ? "LIVE" : "test", m);
            return new Payments(new PayMongoGateway(secretKey.trim(), apiBase, m));
        }
        if (mock && !env.acceptsProfiles(Profiles.of("dev"))) {
            // Safety: the fake checkout must never be reachable on a real deployment.
            log.error("PAYMENTS_MOCK is ignored outside the dev profile. Set PAYMONGO_SECRET_KEY instead.");
            mock = false;
        }
        if (mock) {
            log.warn("Payments: MOCK mode. No real money moves. Set PAYMONGO_SECRET_KEY to use PayMongo.");
            return new Payments(new MockGateway(origins.split(",")[0].trim().replaceAll("/+$", "")));
        }
        log.warn("Payments are not set up (PAYMONGO_SECRET_KEY missing). Paid tournament registration is disabled.");
        return new Payments(null);
    }
}
