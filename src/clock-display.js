// Copyright QubeTX — tikset.com

/**
 * Clock display — renders atomic-corrected time to the DOM.
 * Renders on corrected second boundaries and keeps diagnostics separate from time transfer.
 */

import {
  formatTime,
  formatDateString,
  getTimezoneAbbr,
  getUtcOffsetString,
} from "./timezone.js";
import { SecondScheduler } from "./second-scheduler.js";
import {
  read24HourPreference,
  save24HourPreference,
} from "./hour-preference.js";
import { describeClock } from "./diagnostics.js";
import { mountClockPanel, updateClockPanel } from "./clock-panel.js";
import { mountHands, mountStatusWatch } from "./watches/display.js";

export class ClockDisplay {
  constructor(atomicSync) {
    this.sync = atomicSync;
    this.use24Hour = false;
    this.scheduler = new SecondScheduler({
      now: () => this.sync.nowMs(),
      render: (value) => this._tick(value),
    });
    this._lastRenderedSecond = -1;
    this._lastRenderedMinute = -1;

    // DOM references (set in mount)
    this.els = {};
  }

  mount() {
    this.els = {
      hours: document.getElementById("clock-hours"),
      minutes: document.getElementById("clock-minutes"),
      seconds: document.getElementById("clock-seconds"),
      ampm: document.getElementById("clock-ampm"),
      timezone: document.getElementById("clock-timezone"),
      date: document.getElementById("clock-date"),
      statusDot: document.getElementById("sync-dot"),
      statusText: document.getElementById("sync-text"),
      checking: document.getElementById("sync-checking"),
      statusOffset: document.getElementById("sync-offset"),
      toggle: document.getElementById("toggle-24"),
    };

    this.renderHands = mountHands(document.querySelector(".watch-watermark"));
    this.animateCheck = mountStatusWatch(
      document.querySelector(".sync-watch-deco"),
    );

    // Restore both the switch and the display before the first tick.
    this.use24Hour = read24HourPreference();
    if (this.els.toggle) {
      this.els.toggle.checked = this.use24Hour;
      this.els.toggle.addEventListener("change", () => {
        this.use24Hour = this.els.toggle.checked;
        save24HourPreference(this.use24Hour);
        this._forceUpdate();
      });
    }

    // Listen for sync status changes
    this.sync.addEventListener("statuschange", (e) => {
      this._updateSyncStatus();
      this.scheduler.refresh();
      this.animateCheck(e.detail.status === "syncing");
    });

    mountClockPanel({
      refresh: () => this._updateSyncStatus(),
      recheck: () => {
        if (this.sync.status !== "syncing")
          this.sync.sync({ crossCheck: true });
      },
    });
    this._updateSyncStatus();

    this.start();
  }

  start() {
    this.scheduler.start();
  }

  stop() {
    this.scheduler.stop();
  }

  _tick(nowMs = this.sync.nowMs()) {
    const now = new Date(nowMs);
    const currentSecond = Math.floor(nowMs / 1000);
    if (currentSecond !== this._lastRenderedSecond) {
      this._lastRenderedSecond = currentSecond;
      this._renderTime(now);
      const currentMinute = Math.floor(nowMs / 60_000);
      if (currentMinute !== this._lastRenderedMinute) {
        this._lastRenderedMinute = currentMinute;
        this._renderMeta(now);
      }
      // Give the browser a chance to paint the tick before laying out diagnostics.
      setTimeout(() => this._updateSyncStatus(), 0);
    }
  }

  _forceUpdate() {
    this._lastRenderedSecond = -1;
    this._lastRenderedMinute = -1;
    this._tick();
  }

  _renderTime(date) {
    const { hours, minutes, seconds, ampm } = formatTime(date, this.use24Hour);

    if (this.els.hours) this.els.hours.textContent = hours;
    if (this.els.minutes) this.els.minutes.textContent = minutes;
    if (this.els.seconds) this.els.seconds.textContent = seconds;

    this.renderHands(date);

    if (this.els.ampm) {
      if (this.use24Hour) {
        this.els.ampm.style.display = "none";
      } else {
        this.els.ampm.style.display = "";
        this.els.ampm.textContent = ampm;
      }
    }

    // Update browser tab title with corrected time
    const timeStr = this.use24Hour
      ? `${hours}:${minutes}:${seconds}`
      : `${hours}:${minutes}:${seconds} ${ampm}`;
    document.title = `${timeStr} \u2014 ATOMIC TIME`;
  }

  _renderMeta(date) {
    const tzAbbr = getTimezoneAbbr(date);
    const utcOffset = getUtcOffsetString(date);
    const dateStr = formatDateString(date);

    if (this.els.timezone) {
      this.els.timezone.textContent =
        tzAbbr.replace(/^GMT/, "UTC") === utcOffset
          ? utcOffset
          : `${tzAbbr} (${utcOffset})`;
    }

    if (this.els.date) {
      this.els.date.textContent = dateStr;
    }
  }

  _updateSyncStatus() {
    if (!this.els.statusText) return;
    const info = this.sync.getStatus();
    const panelOpen = !document.getElementById("sync-tooltip").hidden;
    const metrics = panelOpen ? this.scheduler.getMetrics() : null;
    const copy = describeClock(info, metrics);
    const set = (id, value) => {
      const element = document.getElementById(id);
      if (!element || element.textContent === value) return false;
      element.textContent = value;
      return true;
    };
    const checking = info.status === "syncing";
    this.els.checking.setAttribute("aria-hidden", String(!checking));
    this.els.statusDot.classList.toggle("sync-pulse", checking);
    const reveal = (element) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      element.getAnimations().forEach((animation) => animation.cancel());
      element.animate([{ opacity: copy.fresh ? 0.4 : 0.78 }, { opacity: 1 }], {
        duration: 180,
        easing: "ease-out",
      });
    };
    if (this._statusHeadline !== copy.headline) {
      // Numbers may drift by a millisecond each tick. Fade changes of meaning only.
      const kind = copy.headline.match(/(ahead|behind)$/)?.[0] ?? copy.headline;
      if (this._headlineKind && this._headlineKind !== kind)
        reveal(this.els.statusText);
      this._headlineKind = kind;
      this.els.statusText.style.setProperty(
        "--characters",
        Math.max(24, copy.headline.length),
      );
      this._statusHeadline = copy.headline;
      const measurement = copy.headline.match(/^(\d+(?:\.\d+)?) (ms|s)( .+)$/);
      if (measurement) {
        const unit = document.createElement("span");
        unit.className = "status-unit";
        unit.textContent = measurement[2];
        this.els.statusText.replaceChildren(
          measurement[1],
          unit,
          measurement[3],
        );
      } else {
        set("sync-text", copy.headline);
      }
    }
    const offsetChanged = set(
      "sync-offset",
      info.hasReference
        ? copy.fresh
          ? "Corrected time displayed."
          : info.status === "syncing"
            ? "Verifying the previous reference"
            : "Recheck needed."
        : "Uncorrected device time",
    );
    if (offsetChanged) reveal(this.els.statusOffset);
    this.els.statusDot.dataset.color =
      info.status === "conflict" || info.status === "error"
        ? "red"
        : copy.fresh && !checking
          ? "green"
          : "yellow";
    if (panelOpen) updateClockPanel(info, copy, metrics, this.sync.monotonic());
  }
}
