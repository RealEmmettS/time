// Copyright QubeTX — tikset.com

import { detectPlatform, renderClockHelp } from "./clock-help.js";
import { duration } from "./diagnostics.js";

const byId = (id) => document.getElementById(id);

export function isRecheckShortcut(event) {
  if (
    (event.key !== "r" && event.key !== "R") ||
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  )
    return false;
  const target = event.composedPath()[0] ?? event.target;
  return (
    !target?.isContentEditable &&
    !target?.closest?.(
      'input:not([type="checkbox"]), textarea, select, [role="textbox"], [role="searchbox"]',
    )
  );
}

// The tab, reading position and chosen device belong to the reader. Clock ticks
// update the values in place and never navigate or remount this panel.
export function mountClockPanel({ refresh, recheck }) {
  const container = byId("sync-container");
  const button = byId("sync-btn");
  const panel = byId("sync-tooltip");
  const tabs = [...panel.querySelectorAll('[role="tab"]')];
  const body = panel.querySelector(".panel-body");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let selected = tabs[0];

  let platform = detectPlatform(navigator);
  renderClockHelp(document, platform);

  function showPage(tab, detail = null) {
    const page = byId(tab.getAttribute("aria-controls"));
    if (tab !== tabs[0]) {
      const start =
        page.id === "help-panel" && platform === "unknown"
          ? byId("devices")
          : page.firstElementChild;
      for (const child of page.children) {
        child.hidden = child !== (detail || start);
      }
    }
    body.scrollTop = 0;
    if (!reduced.matches) {
      page.getAnimations().forEach((a) => a.cancel());
      page.animate(
        [
          { opacity: 0.45, transform: "translateY(3px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 150, easing: "ease-out" },
      );
    }
  }

  function select(tab) {
    selected = tab;
    for (const item of tabs) {
      const active = item === tab;
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
      byId(item.getAttribute("aria-controls")).hidden = !active;
    }
    showPage(tab);
  }

  function open(value) {
    panel.hidden = !value;
    button.setAttribute("aria-expanded", String(value));
    if (value) {
      select(tabs[0]);
      refresh();
    }
  }
  function close() {
    open(false);
    button.focus({ preventScroll: true });
  }
  button.addEventListener("click", () => open(panel.hidden));
  byId("sync-close").addEventListener("click", close);
  byId("sync-recheck").addEventListener("click", recheck);

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      const next = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(tabs[next]);
      tabs[next].focus();
    });
  });

  for (const device of panel.querySelectorAll("[data-platform]")) {
    device.addEventListener("click", () => {
      platform = device.dataset.platform;
      renderClockHelp(document, platform);
      showPage(selected);
      byId("change-device").focus({ preventScroll: true });
    });
  }

  for (const link of panel.querySelectorAll("[data-page]")) {
    const detail = byId(link.dataset.page);
    const back = detail.querySelector("[data-back]");
    link.addEventListener("click", () => {
      showPage(selected, detail);
      const current = detail.querySelector('[aria-pressed="true"]');
      (current || back).focus({ preventScroll: true });
    });
    back.addEventListener("click", () => {
      showPage(selected);
      link.focus();
    });
  }
  // Also handle taps on non-interactive text in mobile WebKit.
  const dismissOutside = (event) => {
    if (!panel.hidden && !event.composedPath().includes(container)) open(false);
  };
  document.addEventListener("pointerdown", dismissOutside);
  document.addEventListener("click", dismissOutside);
  document.addEventListener("focusin", dismissOutside);
  document.addEventListener("keydown", (event) => {
    if (!panel.hidden && event.key === "Escape") close();
    if (isRecheckShortcut(event)) recheck();
  });
}

function set(id, value) {
  const element = byId("diagnostic-" + id);
  if (element.textContent !== value) element.textContent = value;
}

function elapsed(ms) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  if (seconds < 60) return seconds + "s ago";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h ago";
  return Math.floor(seconds / 86400) + "d ago";
}

function renderChecks(info, now) {
  const list = byId("diagnostic-checks");
  const items = info.checks.map((check) => {
    const name = check.endpoint.name;
    const range = check.error
      ? "unavailable or inconsistent"
      : `±${duration(check.uncertainty)} · ${elapsed(now - check.measuredAt)}`;
    const note = info.rejectedSources.includes(name)
      ? " · excluded by majority agreement"
      : check.endpoint.observeOnly
        ? " · for comparison only"
        : "";
    return `${name} · ${range}${note}`;
  });
  if (!items.length) items.push("No readings yet");
  while (list.childElementCount > items.length) list.lastElementChild.remove();
  items.forEach((item, i) => {
    const row =
      list.children[i] || list.appendChild(document.createElement("li"));
    if (row.textContent !== item) row.textContent = item;
  });
}

export function updateClockPanel(info, copy, metrics, now) {
  const checking = info.status === "syncing";
  const recheck = byId("sync-recheck");
  recheck.setAttribute("aria-disabled", String(checking));
  const label = checking ? "Checking…" : "Check again";
  const buttonText = recheck.querySelector("span");
  if (buttonText.textContent !== label) buttonText.textContent = label;
  set(
    "age",
    info.age === null
      ? checking
        ? "First check"
        : "No reading yet"
      : `Checked ${elapsed(info.age)}`,
  );
  set("result", copy.result);
  set("action", copy.action);
  set("watch", copy.watch);
  set("estimate", copy.headline);
  set(
    "source-preview",
    info.agreement === "disagree"
      ? "Sources disagree"
      : info.agreeingNtp >= 2
        ? "Cloudflare and NIST agree"
        : info.agreement === "agree"
          ? "Available sources agree"
          : info.agreement === "single"
            ? "One source confirmed"
            : "Waiting for a reading",
  );
  set(
    "total-preview",
    copy.fresh
      ? `Estimated range ±${duration(info.uncertainty)}`
      : "Waiting for a fresh reading",
  );
  set("summary", copy.summary);
  set("correction", copy.correction);
  set("issue", info.issue);
  set(
    "range",
    info.hasReference
      ? `±${duration(info.networkUncertainty)}${info.sampleAge > info.age ? " from an earlier, tighter measurement confirmed by the latest check" : " at the latest check"}`
      : "Not measured",
  );
  set("agreement", copy.agreement);
  set("source", info.endpoint?.name || "None");
  set(
    "upstream",
    info.upstream
      ? `${info.upstream.name} · ±${duration(info.upstreamUncertainty)} including network delay and the source’s reported uncertainty`
      : "This source has no measured upstream range.",
  );
  set(
    "total",
    copy.fresh
      ? `±${duration(info.uncertainty)} including network delays and drift`
      : "Waiting for a fresh reading",
  );
  set("rtt", duration(info.rtt));
  set("jitter", duration(info.jitter));
  set(
    "offset",
    copy.fresh
      ? `±${Math.ceil(info.offsetUncertainty)} ms including network timing, your clock’s precision and the time it takes to read it`
      : "Waiting for a fresh reading",
  );
  set(
    "samples",
    info.hasReference
      ? `${info.samplesUsed} of ${info.samplesTotal} accepted · ${info.samplesRejected} rejected`
      : "Not measured",
  );
  set(
    "drift",
    info.hasReference
      ? `${duration(info.driftAllowance)} since measurement (100 ppm allowance plus any correction). ${info.drift?.active ? `Estimated rate correction of ${(info.drift.rate * 1e6).toFixed(1)} ppm based on earlier checks.` : `No rate correction yet (${info.drift?.samples || 0} measurements).`}`
      : "Not measured",
  );
  set(
    "resolution",
    `Browser ${duration(info.resolution)} · device ${duration(info.wallResolution)}`,
  );
  renderChecks(info, now);
  set(
    "render",
    metrics.callbackLateness
      ? `${duration(metrics.callbackLateness.median)} median · ${duration(metrics.callbackLateness.p95)} at the 95th percentile`
      : "Collecting visible ticks",
  );
  set(
    "frames",
    metrics.frameCadence
      ? `${duration(metrics.frameCadence.median)} median between sampled frames`
      : "Collecting frames",
  );
}
