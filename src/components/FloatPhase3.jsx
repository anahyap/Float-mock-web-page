import { useEffect, useState } from "react";
import "./FloatPhase3.css";

// Phase 3 is a LOCAL prototype: no authentication, payment, or real reservation.
const STORAGE = {
  profile: "float-phase3-profile",
  bookings: "float-phase3-bookings",
  blocked: "float-phase3-blocked",
};

const defaultProfile = {
  name: "Demo Beauty Professional",
  specialty: "Makeup Artist",
  city: "Columbus, Ohio",
};

function loadLocal(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function dollars(amount) {
  return Number(amount || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

function bookingId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function FloatPhase3({
  studios = [],
  hostStudios = [],
  viewMode = "renter",
}) {
  const [profile, setProfile] = useState(() =>
    loadLocal(STORAGE.profile, defaultProfile),
  );
  const [bookings, setBookings] = useState(() =>
    loadLocal(STORAGE.bookings, []),
  );
  const [blockedDates, setBlockedDates] = useState(() =>
    loadLocal(STORAGE.blocked, {}),
  );
  const [renterStudioId, setRenterStudioId] = useState("");
  const [hostStudioId, setHostStudioId] = useState("");
  const [rentalDate, setRentalDate] = useState("");
  const [blockDate, setBlockDate] = useState("");
  const [notice, setNotice] = useState("");
  const [hostNotice, setHostNotice] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE.profile, JSON.stringify(profile));
  }, [profile]);
  useEffect(() => {
    localStorage.setItem(STORAGE.bookings, JSON.stringify(bookings));
  }, [bookings]);
  useEffect(() => {
    localStorage.setItem(STORAGE.blocked, JSON.stringify(blockedDates));
  }, [blockedDates]);

  const today = new Date().toISOString().slice(0, 10);
  const renterStudio =
    studios.find((studio) => String(studio.id) === renterStudioId) || studios[0];
  const hostStudio =
    hostStudios.find((studio) => String(studio.id) === hostStudioId) ||
    hostStudios[0];
  const hostIds = new Set(hostStudios.map((studio) => String(studio.id)));
  const hostBookings = bookings.filter((booking) =>
    hostIds.has(String(booking.studioId)),
  );

  function isUnavailable(studio, date) {
    if (!studio || !date) return false;
    const manuallyBlocked = blockedDates[String(studio.id)] || [];
    const existingBlocked = studio.unavailableDates || [];
    const alreadyApproved = bookings.some(
      (booking) =>
        String(booking.studioId) === String(studio.id) &&
        booking.date === date &&
        booking.status === "Approved",
    );
    return (
      studio.available === false ||
      manuallyBlocked.includes(date) ||
      existingBlocked.includes(date) ||
      alreadyApproved
    );
  }

  const price = Number(renterStudio?.pricePerDay || 0);
  const serviceFee = Math.round(price * 0.1 * 100) / 100;
  const total = price + serviceFee;
  const requestedDateUnavailable = isUnavailable(renterStudio, rentalDate);
  const myBookings = bookings.filter(
    (booking) => booking.renterName === profile.name,
  );

  function requestBooking(event) {
    event.preventDefault();
    if (!renterStudio || !rentalDate || !profile.name.trim()) {
      setNotice("Please select a studio, a date, and enter your name.");
      return;
    }
    if (rentalDate < today || isUnavailable(renterStudio, rentalDate)) {
      setNotice("That date is unavailable. Please choose another date.");
      return;
    }
    const duplicate = bookings.some(
      (booking) =>
        String(booking.studioId) === String(renterStudio.id) &&
        booking.date === rentalDate &&
        booking.renterName === profile.name &&
        booking.status !== "Declined",
    );
    if (duplicate) {
      setNotice("You already have an active request for this studio and date.");
      return;
    }
    setBookings((current) => [
      ...current,
      {
        id: bookingId(),
        studioId: renterStudio.id,
        studioName: renterStudio.name,
        renterName: profile.name.trim(),
        specialty: profile.specialty,
        date: rentalDate,
        rentalPrice: price,
        serviceFee,
        total,
        status: "Pending",
      },
    ]);
    setNotice("Reservation request submitted! This is a demo, not a confirmed booking.");
  }

  function toggleBlockedDate(event) {
    event.preventDefault();
    if (!hostStudio || !blockDate) {
      setHostNotice("Select one of your studios and a date.");
      return;
    }
    const key = String(hostStudio.id);
    const dates = blockedDates[key] || [];
    const wasBlocked = dates.includes(blockDate);
    const hasApprovedBooking = bookings.some(
      (booking) =>
        String(booking.studioId) === key &&
        booking.date === blockDate &&
        booking.status === "Approved",
    );
    if (!wasBlocked && hasApprovedBooking) {
      setHostNotice("An approved demo booking already exists on that date.");
      return;
    }
    setBlockedDates((current) => ({
      ...current,
      [key]: wasBlocked
        ? dates.filter((date) => date !== blockDate)
        : [...dates, blockDate].sort(),
    }));
    setHostNotice(wasBlocked ? "Date reopened." : "Date blocked for new requests.");
  }

  function updateBookingStatus(id, nextStatus) {
    const target = bookings.find((booking) => booking.id === id);
    if (!target || target.status !== "Pending") return;
    if (nextStatus === "Approved") {
      const space = studios.find(
        (studio) => String(studio.id) === String(target.studioId),
      );
      if (isUnavailable(space, target.date)) {
        setHostNotice("This date is blocked or already approved. Cannot approve another request.");
        return;
      }
    }
    setBookings((current) =>
      current.map((booking) =>
        booking.id === id ? { ...booking, status: nextStatus } : booking,
      ),
    );
    setHostNotice(`Request ${nextStatus.toLowerCase()} (demo only).`);
  }

  return (
    <section className="p3-shell" aria-label="Float Phase 3 prototype">
      <div className="p3-heading">
        <span className="p3-eyebrow">FLOAT · PHASE 3 DEMO</span>
        <h2>{viewMode === "host" ? "Host availability & requests" : "Plan your next workspace day"}</h2>
        <p>
          An interactive front-end prototype. Requests, profiles, and blocked dates
          are saved only in this browser. No charges or real reservations occur.
        </p>
      </div>

      {viewMode === "host" ? (
        <div className="p3-columns">
          <div className="p3-panel">
            <h3>Manage availability</h3>
            <p className="p3-muted">Block or reopen dates for a studio you created.</p>
            {hostStudios.length === 0 ? (
              <p className="p3-empty">Create a listing in the Host Dashboard to manage its dates.</p>
            ) : (
              <form onSubmit={toggleBlockedDate} className="p3-form">
                <label htmlFor="p3-host-studio">My studio</label>
                <select
                  id="p3-host-studio"
                  value={String(hostStudio?.id ?? "")}
                  onChange={(event) => { setHostStudioId(event.target.value); setHostNotice(""); }}
                >
                  {hostStudios.map((studio) => (
                    <option key={studio.id} value={String(studio.id)}>{studio.name}</option>
                  ))}
                </select>
                <label htmlFor="p3-block-date">Date to block or reopen</label>
                <input
                  id="p3-block-date"
                  type="date"
                  min={today}
                  value={blockDate}
                  onChange={(event) => setBlockDate(event.target.value)}
                  required
                />
                <button type="submit" className="p3-primary">
                  {(blockedDates[String(hostStudio?.id)] || []).includes(blockDate)
                    ? "Reopen this date"
                    : "Block this date"}
                </button>
                {hostNotice && <p role="status" className="p3-notice">{hostNotice}</p>}
                <p className="p3-muted">
                  Blocked dates: {(blockedDates[String(hostStudio?.id)] || []).join(", ") || "None"}
                </p>
              </form>
            )}
          </div>

          <div className="p3-panel">
            <h3>Incoming requests</h3>
            <p className="p3-muted">Approve or decline mock requests for your studio listings.</p>
            {hostBookings.length === 0 ? (
              <p className="p3-empty">No incoming requests yet. Switch to Renter Mode to submit a demo request.</p>
            ) : (
              <div className="p3-list">
                {hostBookings.map((booking) => (
                  <div className="p3-list-item" key={booking.id}>
                    <div>
                      <strong>{booking.studioName}</strong>
                      <p>{booking.renterName} · {booking.date}</p>
                      <p>{dollars(booking.total)} total · {booking.status}</p>
                    </div>
                    {booking.status === "Pending" && (
                      <div className="p3-actions">
                        <button type="button" onClick={() => updateBookingStatus(booking.id, "Approved")}>Approve</button>
                        <button type="button" onClick={() => updateBookingStatus(booking.id, "Declined")}>Decline</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p3-columns">
          <div className="p3-panel">
            <h3>Demo professional profile</h3>
            <p className="p3-muted">Edit your profile for requests created on this browser.</p>
            <div className="p3-form">
              <label htmlFor="p3-name">Display name</label>
              <input
                id="p3-name"
                value={profile.name}
                onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))}
                placeholder="Your name"
              />
              <label htmlFor="p3-specialty">Specialty</label>
              <input
                id="p3-specialty"
                value={profile.specialty}
                onChange={(event) => setProfile((current) => ({ ...current, specialty: event.target.value }))}
                placeholder="Makeup Artist"
              />
              <label htmlFor="p3-city">Home city</label>
              <input
                id="p3-city"
                value={profile.city}
                onChange={(event) => setProfile((current) => ({ ...current, city: event.target.value }))}
                placeholder="City, State"
              />
              <p className="p3-muted">Changes save automatically. This is not a verified account.</p>
            </div>
          </div>

          <div className="p3-panel">
            <h3>Reservation request & checkout preview</h3>
            <form onSubmit={requestBooking} className="p3-form">
              <label htmlFor="p3-renter-studio">Workspace</label>
              <select
                id="p3-renter-studio"
                value={String(renterStudio?.id ?? "")}
                onChange={(event) => { setRenterStudioId(event.target.value); setNotice(""); }}
                disabled={studios.length === 0}
              >
                {studios.length === 0 && <option value="">No studios available</option>}
                {studios.map((studio) => (
                  <option key={studio.id} value={String(studio.id)}>
                    {studio.name} — {dollars(studio.pricePerDay)}/day
                  </option>
                ))}
              </select>
              <label htmlFor="p3-rental-date">Single-day rental date</label>
              <input
                id="p3-rental-date"
                type="date"
                min={today}
                value={rentalDate}
                onChange={(event) => { setRentalDate(event.target.value); setNotice(""); }}
                required
              />
              {rentalDate && requestedDateUnavailable && (
                <p className="p3-warning">This studio is unavailable on the selected date.</p>
              )}
              <div className="p3-costs" aria-label="Sample cost breakdown">
                <div><span>Studio rental (1 day)</span><strong>{dollars(price)}</strong></div>
                <div><span>Float demo service fee (10%)</span><strong>{dollars(serviceFee)}</strong></div>
                <div className="p3-total"><span>Total preview</span><strong>{dollars(total)}</strong></div>
              </div>
              <p className="p3-muted">Illustrative pricing only. No payment processing or processing fees are included.</p>
              <button
                type="submit"
                className="p3-primary"
                disabled={!renterStudio || !rentalDate || requestedDateUnavailable}
              >
                Submit demo request
              </button>
              {notice && <p role="status" className="p3-notice">{notice}</p>}
            </form>
          </div>

          <div className="p3-panel p3-wide">
            <h3>My demo reservation requests</h3>
            {myBookings.length === 0 ? (
              <p className="p3-empty">Your submitted requests will appear here.</p>
            ) : (
              <div className="p3-list">
                {myBookings.map((booking) => (
                  <div className="p3-list-item" key={booking.id}>
                    <div>
                      <strong>{booking.studioName}</strong>
                      <p>{booking.date} · {dollars(booking.total)}</p>
                    </div>
                    <span className="p3-status">{booking.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
