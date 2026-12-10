package com.openplace.config;

import com.openplace.model.*;
import com.openplace.repository.BookingRepository;
import com.openplace.repository.DivisionRepository;
import com.openplace.repository.TeamRegistrationRepository;
import com.openplace.repository.TournamentRepository;
import com.openplace.repository.CourtRepository;
import com.openplace.repository.PlaySessionRepository;
import com.openplace.repository.UserRepository;
import com.openplace.service.AppClock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Local "dev" profile only: fills an EMPTY database with sample courts, past and upcoming sessions, and bookings
 * so both dashboards have something to show. Turn off with DEMO_DATA=false. Never runs on the supabase profile.
 * Logins (password "password123"): owner@demo.local, player@demo.local
 */
@Component
@Profile("dev")
@Order(2)
public class DemoDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final UserRepository users;
    private final CourtRepository courts;
    private final PlaySessionRepository sessions;
    private final BookingRepository bookings;
    private final PasswordEncoder encoder;
    private final AppClock clock;
    private final TournamentRepository tournaments;
    private final DivisionRepository divisions;
    private final TeamRegistrationRepository teams;

    @Value("${app.demo-data:true}")
    private boolean enabled;

    public DemoDataSeeder(UserRepository users, CourtRepository courts, PlaySessionRepository sessions,
                          BookingRepository bookings, PasswordEncoder encoder, AppClock clock,
                          TournamentRepository tournaments, DivisionRepository divisions, TeamRegistrationRepository teams) {
        this.tournaments = tournaments;
        this.divisions = divisions;
        this.teams = teams;
        this.users = users;
        this.courts = courts;
        this.sessions = sessions;
        this.bookings = bookings;
        this.encoder = encoder;
        this.clock = clock;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (!enabled || courts.count() > 0) return;
        Random rnd = new Random(42);
        String pw = encoder.encode("password123");

        User owner = user("Olivia Reyes", "owner@demo.local", "0917 555 0101", Role.OWNER, pw);
        User juan = user("Juan Dela Cruz", "player@demo.local", "0918 555 0202", Role.PLAYER, pw);
        String[] names = {"Maria Santos", "Paolo Garcia", "Bea Lim", "Carlo Tan", "Anna Cruz", "Miguel Ramos",
                "Liza Go", "Rico Villanueva", "Tess Aquino", "Mark Bautista", "Joy Mendoza", "Ken Uy", "Patty Sy",
                "Leo Navarro"};
        List<User> others = new ArrayList<>();
        for (int i = 0; i < names.length; i++) {
            others.add(user(names[i], "player" + (i + 1) + "@demo.local", null, Role.PLAYER, pw));
        }

        Court makati = court(owner, "Makati Smash Club", "123 Ayala Ave, Brgy. San Lorenzo", "Makati",
                "4 indoor courts, air-conditioned. Paddle rentals available. Parking at the basement.", CourtStatus.APPROVED);
        Court bgc = court(owner, "BGC Dink Yard", "5th Ave cor. 28th St", "Taguig",
                "2 outdoor courts with lights. Bring water.", CourtStatus.APPROVED);
        court(owner, "QC Paddle House", "Tomas Morato Ave", "Quezon City", "New indoor venue opening soon.", CourtStatus.PENDING);

        LocalDate today = clock.today();

        // Past 7 weeks: 2–3 sessions a week, mostly paid; the last week has a few unpaid players.
        for (int d = 49; d >= 1; d--) {
            LocalDate date = today.minusDays(d);
            int dow = date.getDayOfWeek().getValue();
            if (dow != 2 && dow != 5 && dow != 6) continue;
            Court c = dow == 6 ? bgc : makati;
            int fee = dow == 6 ? 200 : 150;
            PlaySession s = session(c, dow == 6 ? "Saturday Social" : dow == 5 ? "Friday Night Open Play" : "Tuesday Ladder",
                    date, dow == 6 ? 16 : 18, 21, 12, fee);
            int players = 6 + rnd.nextInt(7);
            boolean juanIn = rnd.nextInt(3) == 0;
            List<User> roster = pick(others, juanIn ? players - 1 : players, rnd);
            if (juanIn) roster.add(0, juan);
            for (User u : roster) book(s, u, BookingStatus.CONFIRMED, d > 6 || rnd.nextInt(3) > 0);
        }

        // Upcoming sessions with a mix of fill levels, including one full with a waitlist.
        PlaySession full = session(makati, "Friday Night Open Play", next(today, 5), 18, 21, 8, 150);
        PlaySession beginners = session(makati, "Beginners Morning", today.plusDays(2), 7, 9, 12, 100);
        PlaySession social = session(bgc, "Saturday Social", next(today, 6), 16, 19, 16, 200);
        PlaySession ladder = session(makati, "Tuesday Ladder", next(today, 2), 18, 21, 12, 150);
        session(bgc, "Sunday Drills", next(today, 7), 8, 10, 10, 0);
        PlaySession tonight = session(bgc, "Late Night Rally", today, 21, 23, 8, 150);

        for (User u : pick(others, 8, rnd)) book(full, u, BookingStatus.CONFIRMED, false);
        book(full, juan, BookingStatus.WAITLISTED, false);
        for (User u : pick(others, 2, rnd)) if (bookings.findBySessionIdAndUserId(full.getId(), u.getId()).isEmpty())
            book(full, u, BookingStatus.WAITLISTED, false);
        book(beginners, juan, BookingStatus.CONFIRMED, false);
        for (User u : pick(others, 4, rnd)) book(beginners, u, BookingStatus.CONFIRMED, false);
        for (User u : pick(others, 9, rnd)) book(social, u, BookingStatus.CONFIRMED, false);
        for (User u : pick(others, 5, rnd)) book(ladder, u, BookingStatus.CONFIRMED, false);
        for (User u : pick(others, 3, rnd)) book(tonight, u, BookingStatus.CONFIRMED, false);

        // An upcoming tournament with some paid duos (Juan is registered in Mixed Doubles).
        Tournament cup = new Tournament();
        cup.setCourt(makati);
        cup.setName("Makati Holiday Open");
        cup.setDescription("Our year-end doubles tournament. Games to 11, win by 2. Single elimination; finals are best of 3.\nFree drinks for all players. Bring your own paddle.");
        cup.setDate(today.plusDays(12));
        cup.setStartTime(LocalTime.of(8, 0));
        cup.setRegistrationDeadline(today.plusDays(10).atTime(23, 59));
        tournaments.save(cup);
        Division mens = division(cup, "Men's Doubles", 800, 16, 0);
        Division mixed = division(cup, "Mixed Doubles", 600, 12, 1);
        Division newbies = division(cup, "Beginners (3.0 & below)", 400, 8, 2);
        List<User> pool = new ArrayList<>(others);
        java.util.Collections.shuffle(pool, rnd);
        String[] partners = {"Rafa Lopez", "Nina Cruz", "Gab Reyes", "Iris Tan", "Jomar Dizon", "Kat Villar", "Benj Ong",
                "Mia Torres", "Zed Ramos", "Pia Lim", "Ryan Sy", "Toni Gomez"};
        for (int i = 0; i < 7; i++) team(mens, pool.get(i), partners[i], null);
        team(mixed, juan, "Maria Santos", "Smash & Dash");
        for (int i = 7; i < 10; i++) team(mixed, pool.get(i), partners[i], null);
        for (int i = 10; i < 12; i++) team(newbies, pool.get(i), partners[i], null);

        log.info("Demo data loaded. Log in as owner@demo.local or player@demo.local (password: password123)");
    }

    private Division division(Tournament t, String name, int fee, int max, int order) {
        Division d = new Division();
        d.setTournament(t); d.setName(name); d.setEntryFee(BigDecimal.valueOf(fee)); d.setMaxTeams(max); d.setSortOrder(order);
        return divisions.save(d);
    }

    private void team(Division d, User captain, String partner, String teamName) {
        TeamRegistration r = new TeamRegistration();
        r.setDivision(d); r.setCaptain(captain); r.setPartnerName(partner); r.setTeamName(teamName);
        r.setPartnerEmail(partner.toLowerCase().replace(' ', '.') + "@demo.local");
        r.setAmount(d.getEntryFee()); r.setStatus(TeamStatus.CONFIRMED);
        r.setPaymentMethod("gcash"); r.setPaymentId("demo_pay_" + captain.getId() + "_" + d.getId()); r.setPaidAt(Instant.now());
        teams.save(r);
    }

    private User user(String name, String email, String phone, Role role, String hash) {
        User u = new User();
        u.setName(name); u.setEmail(email); u.setPhone(phone); u.setRole(role); u.setPasswordHash(hash);
        return users.save(u);
    }

    private Court court(User owner, String name, String address, String city, String desc, CourtStatus status) {
        Court c = new Court();
        c.setOwner(owner); c.setName(name); c.setAddress(address); c.setCity(city); c.setDescription(desc);
        c.setContactNumber(owner.getPhone()); c.setStatus(status);
        return courts.save(c);
    }

    private PlaySession session(Court c, String title, LocalDate date, int start, int end, int max, int fee) {
        PlaySession s = new PlaySession();
        s.setCourt(c); s.setTitle(title); s.setDate(date);
        s.setStartTime(LocalTime.of(start, 0)); s.setEndTime(LocalTime.of(end, 0));
        s.setMaxPlayers(max); s.setFee(BigDecimal.valueOf(fee));
        s.setNotes(fee == 0 ? "Free drills session. All levels." : "All levels welcome. Rotating doubles, games to 11.");
        return sessions.save(s);
    }

    private void book(PlaySession s, User u, BookingStatus status, boolean paid) {
        Booking b = new Booking();
        b.setSession(s); b.setUser(u); b.setStatus(status); b.setPaid(paid && status == BookingStatus.CONFIRMED);
        b.setJoinedAt(Instant.now());
        bookings.save(b);
    }

    private static List<User> pick(List<User> from, int n, Random rnd) {
        List<User> copy = new ArrayList<>(from);
        java.util.Collections.shuffle(copy, rnd);
        return new ArrayList<>(copy.subList(0, Math.min(n, copy.size())));
    }

    /** Next date (after today) falling on the given ISO day of week. */
    private static LocalDate next(LocalDate today, int dow) {
        LocalDate d = today.plusDays(1);
        while (d.getDayOfWeek().getValue() != dow) d = d.plusDays(1);
        return d;
    }
}
