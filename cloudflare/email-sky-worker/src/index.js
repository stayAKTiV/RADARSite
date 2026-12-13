/**
 * Living Sky email banner router.
 *
 * Serves the email-signature sky banner for the viewer's current Living Sky
 * phase. Mail clients load signature images from the reader's machine, so
 * Cloudflare's `request.cf.timezone` (derived from the reader's IP) gives us
 * their local clock without any JavaScript in the email — the piece email
 * clients otherwise forbid.
 *
 * The banners themselves are the committed phase assets on radarcharts.net;
 * this worker only routes. A 302 keeps the worker stateless and free of
 * bundled media. Gmail's image proxy follows the redirect once and caches the
 * result per reader region, so Gmail shows the region-correct phase frozen at
 * first render; clients that load images directly re-sync on every open.
 */

function phaseForHour(hour) {
  if (hour >= 5 && hour <= 10) return "morning";
  if (hour >= 11 && hour <= 15) return "afternoon";
  if (hour >= 16 && hour <= 18) return "evening";
  return "night";
}

export default {
  async fetch(request) {
    const tz = request.cf && request.cf.timezone ? request.cf.timezone : "UTC";
    let hour = 12;
    try {
      hour = Number(
        new Intl.DateTimeFormat("en-GB", {
          hour: "2-digit",
          hour12: false,
          timeZone: tz,
        }).format(new Date()),
      );
    } catch {
      // Unknown timezone identifier: keep the afternoon default.
    }
    if (!Number.isFinite(hour) || Number.isNaN(hour)) hour = 12;
    const phase = phaseForHour(hour);
    const target = "https://radarcharts.net/email-signatures/assets/sky-" + phase + ".jpg";
    return Response.redirect(target, 302);
  },
};
