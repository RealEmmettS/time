// Copyright QubeTX — tikset.com
import { FRESH_MS } from "./timing.js";

export function duration(ms) {
  if (!Number.isFinite(ms)) return "Not measured";
  return Math.abs(ms) >= 1000
    ? `${(ms / 1000).toFixed(1)} s`
    : `${Math.round(ms)} ms`;
}

function deviceDuration(ms, inSeconds = ms >= 1000) {
  if (ms >= 60_000) {
    const hours = Math.floor(ms / 3_600_000);
    const minutes = Math.floor(ms / 60_000) % 60;
    const seconds = (ms % 60_000) / 1000;
    return [
      hours && `${hours} h`,
      minutes && `${minutes} min`,
      seconds && `${seconds} s`,
    ]
      .filter(Boolean)
      .join(" ");
  }
  return inSeconds ? `${ms / 1000} s` : `${ms} ms`;
}

// Round both ends outward so the text includes the entire measured interval.
function deviceRange(offset, uncertainty) {
  const low = Math.floor(offset - uncertainty);
  const high = Math.ceil(offset + uncertainty);
  const inSeconds = Math.max(-low, high) >= 1000;
  const format = (ms) => deviceDuration(ms, inSeconds);
  if (low >= 0) return `${format(low)} to ${format(high)} behind`;
  if (high <= 0) return `${format(-high)} to ${format(-low)} ahead`;
  return `${format(-low)} ahead to ${format(high)} behind`;
}

function deviceAdvice(info, fresh) {
  if (!fresh) {
    if (info.status === "syncing")
      return {
        result: "Checking your clock…",
        action: info.hasReference
          ? "The large clock is using the last reading while we check again."
          : "The large clock shows your device time until we can compare it with network time.",
      };
    if (info.status === "conflict")
      return {
        result: "The time sources disagree",
        action:
          "Leave your clock as it is. Check again in a minute to see if the readings agree.",
      };
    return {
      result: info.hasReference
        ? "This reading is out of date"
        : "We couldn’t check your clock",
      action: info.hasReference
        ? "The large clock is using an earlier reading. Check your connection and try again."
        : "You’re seeing your device time. Check your connection and try again.",
    };
  }
  if (info.agreeingNtp < 2 || info.rejectedSources.length)
    return {
      result: "Let’s double-check",
      action: info.rejectedSources.length
        ? "One reading didn’t match. Check again before adjusting your clock."
        : "We’re missing a reading. Check again before adjusting your clock.",
    };
  const magnitude = Math.abs(info.offset);
  const minimum = magnitude - info.offsetUncertainty;
  const maximum = magnitude + info.offsetUncertainty;
  if (maximum <= 100)
    return {
      result: "Your clock looks good",
      action:
        "It’s within a tenth of a second of internet time. No changes needed.",
    };
  if (minimum <= 0)
    return {
      result: "The result is unclear",
      action:
        "We can’t tell if your clock is fast or slow. Try again on a steadier connection.",
    };
  const corroborated = Math.min(
    minimum,
    Math.sign(info.offset) * info.corroboratedMinimum,
  );
  const result = info.offset > 0 ? "Your clock is slow" : "Your clock is fast";
  if (corroborated >= 1000)
    return {
      result,
      action:
        "It’s off by at least one second. Follow Sync help, then check again.",
    };
  const repeated = Math.sign(info.offset) * info.repeatedMinimum;
  if (Math.min(corroborated, repeated) >= 100)
    return {
      result,
      action: "Two checks confirmed it. Follow Sync help, then check again.",
    };
  if (corroborated >= 100)
    return {
      result:
        info.offset > 0 ? "Your clock may be slow" : "Your clock may be fast",
      action:
        "Keep this tab open for the next minute. We’ll check again to be sure.",
    };
  return {
    result: "Your clock is close",
    action:
      "The difference may be under a tenth of a second. Leave automatic time on.",
  };
}

function watchAdvice(info, fresh, metrics) {
  if (!fresh) return "Wait for a fresh reading before setting your watch.";
  if (!info.upstream || info.agreeingNtp < 2 || info.rejectedSources.length)
    return "Wait for the time sources to agree before setting your watch.";
  if (info.uncertainty > 100)
    return "Before setting a watch, check again on a steadier connection.";
  const ticks = metrics?.callbackLateness;
  if (ticks?.count >= 5 && ticks.p95 > 100)
    return "Recent ticks ran late. Keep this tab visible and wait before setting your watch.";
  return "Start your watch as the digits change to the next second.";
}

export function describeClock(info, metrics) {
  const fresh =
    info.hasReference &&
    info.age <= FRESH_MS &&
    !["stale", "conflict", "error"].includes(info.status) &&
    !info.issue;
  const zero =
    info.hasReference && Math.abs(info.offset) <= info.offsetUncertainty;
  const direction = info.offset > 0 ? "behind" : "ahead";
  const difference = `${deviceDuration(Math.round(Math.abs(info.offset)))} ${direction}`;
  let summary = "Your computer clock has not been checked yet.";
  if (fresh) {
    const range = deviceRange(info.offset, info.offsetUncertainty);
    summary = zero
      ? `The range includes an on-time clock. Your device could be anywhere from ${range}.`
      : `Your device looks ${difference}. The estimated range is ${range}.`;
    if (info.agreement !== "agree" || !info.upstream)
      summary += ` Relative to ${info.endpoint.name}.`;
    if (!info.upstream)
      summary += " This source’s upstream clock error is unknown.";
  } else if (info.hasReference) {
    summary =
      "A fresh reference is needed to measure your current computer-clock difference.";
  }
  return {
    fresh,
    headline:
      info.status === "conflict"
        ? "Sources disagree"
        : !info.hasReference
          ? "Device time"
          : !fresh
            ? "Check needed"
            : zero
              ? "Within measurement range"
              : difference,
    summary,
    ...deviceAdvice(info, fresh),
    correction: fresh
      ? "The large clock uses network time. This page can’t change your device settings."
      : info.hasReference
        ? "The large clock is using the last successful check."
        : "The large clock is showing your device time.",
    watch: watchAdvice(info, fresh, metrics),
    agreement: describeAgreement(info),
  };
}

function describeAgreement(info) {
  if (info.agreement === "disagree")
    return "The measured ranges conflict. A fresh check is needed to resolve the difference.";
  if (!info.hasReference || info.agreement === "unchecked")
    return "Waiting for a usable reference.";
  if (info.agreement !== "agree")
    return "Only the selected source has a current supporting measurement.";
  let text =
    info.agreeingNtp >= 2
      ? `The Cloudflare and NIST estimates were ${info.ntpSpread < 1 ? "under 1 ms" : duration(info.ntpSpread)} apart. Their timing ranges overlap.`
      : "The available sources overlap within their measured ranges.";
  if (info.rejectedSources?.length)
    text += ` The majority excludes ${info.rejectedSources.join(", ")}.`;
  return text;
}
