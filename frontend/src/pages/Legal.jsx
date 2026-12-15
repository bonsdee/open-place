import { Link } from 'react-router-dom'

const CONTACT = 'jibonsayness@gmail.com'
const UPDATED = 'December 15, 2026'

function Shell({ title, children }) {
  return (
    <article className="legal">
      <h1>{title}</h1>
      <p className="muted small">Last updated {UPDATED}</p>
      {children}
      <p className="muted small" style={{ marginTop: 32 }}>
        Questions? Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. See also our{' '}
        {title === 'Privacy Policy' ? <Link to="/terms">Terms of Service</Link> : <Link to="/privacy">Privacy Policy</Link>}.
      </p>
    </article>
  )
}

export function Privacy() {
  return (
    <Shell title="Privacy Policy">
      <p>Open Place ("we") helps players join open play pickleball sessions and tournaments, and helps court owners run them. This policy explains what we collect and why.</p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your name, email address, optional mobile number, and password (stored only as a secure hash). If you sign in with Google, we receive your name, email address and profile photo from Google. We don't get your Google password or any other Google data.</li>
        <li><strong>Activity:</strong> sessions you join or leave, waitlist positions, whether an organizer marked you as paid, and tournament teams you register (including the partner name, email and optional mobile number you enter).</li>
        <li><strong>Court owners:</strong> court names, addresses, contact numbers, sessions and tournaments you post.</li>
        <li><strong>Payments:</strong> tournament entry fees are paid through PayMongo. We receive the payment status, amount, method (e.g. GCash) and a payment reference. We never see or store your card, e-wallet or bank details.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To run your account, bookings, waitlists, tournament registrations and brackets.</li>
        <li>To let organizers manage the sessions and tournaments you join (see below).</li>
        <li>To confirm payments, handle refunds, prevent abuse, and keep the service working.</li>
      </ul>
      <p>We don't sell your personal data or use it for advertising.</p>

      <h2>Who can see it</h2>
      <ul>
        <li><strong>Other players</strong> see only your first name and last initial (e.g. "Juan D.") on session and team lists.</li>
        <li><strong>Court owners and organizers</strong> see the name, email and mobile number of players in their own sessions and tournaments, so they can contact you and check payments.</li>
        <li><strong>Service providers</strong> that run Open Place for us: Render (hosting), Supabase (database), Google (sign-in) and PayMongo (payments), each only as needed for their part.</li>
        <li>Authorities, if the law requires it.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>We keep your data while your account is active. Booking and payment records may be kept longer where needed for refunds, disputes or legal obligations.</p>

      <h2>Your rights</h2>
      <p>Under the Philippine Data Privacy Act of 2012 (RA 10173), you can ask to access, correct or delete your personal data, or object to its processing. Email us at <a href={`mailto:${CONTACT}`}>{CONTACT}</a> and we'll respond within a reasonable time. You can update your name and mobile number in your account at any time.</p>

      <h2>Security</h2>
      <p>Passwords are hashed, connections are encrypted (HTTPS), and access to the database is restricted. No system is perfectly secure, so please use a strong, unique password.</p>

      <h2>Changes</h2>
      <p>If we change this policy, we'll update the date above. Significant changes will be announced in the app.</p>
    </Shell>
  )
}

export function Terms() {
  return (
    <Shell title="Terms of Service">
      <p>By creating an account or using Open Place, you agree to these terms.</p>

      <h2>Accounts</h2>
      <p>Give accurate details and keep your login secure. You're responsible for activity on your account. We may suspend accounts that misuse the service.</p>

      <h2>Open play sessions</h2>
      <ul>
        <li>Joining a session reserves a spot. If a session is full, you join the waitlist and may be moved in automatically when a spot opens.</li>
        <li>Session fees are paid directly to the organizer at the venue, unless stated otherwise. Open Place doesn't collect them.</li>
        <li>Please leave sessions you can't attend so the next player gets your spot.</li>
      </ul>

      <h2>Tournaments</h2>
      <ul>
        <li>The captain registers a doubles team and pays the full team entry fee online through PayMongo. A team is registered only after payment is confirmed.</li>
        <li>A spot is held for a limited time while you pay. If payment isn't completed in time, the spot is released.</li>
        <li>Refunds, withdrawals, schedules, rules and results are decided by the organizer. If a tournament is cancelled, the organizer refunds paid teams.</li>
        <li>Make sure your partner agrees to be registered and to share their contact details with the organizer.</li>
      </ul>

      <h2>Court owners and organizers</h2>
      <p>Owners are responsible for their courts, sessions, tournaments, fees, refunds and the accuracy of what they post, and must use players' contact details only to run their events. Courts appear publicly after admin approval, and we may remove listings that break these terms.</p>

      <h2>Play safely</h2>
      <p>Pickleball is a physical activity. You take part at your own risk and are responsible for your own health and safety at the venue. Open Place is a booking platform and doesn't operate the courts.</p>

      <h2>Liability</h2>
      <p>Open Place is provided "as is". To the extent the law allows, we aren't liable for indirect losses, or for issues between players and organizers such as cancellations, venue conditions or refunds. Nothing here limits rights you have under Philippine consumer law.</p>

      <h2>Changes</h2>
      <p>We may update these terms. We'll update the date above, and continued use means you accept the new terms.</p>
    </Shell>
  )
}
