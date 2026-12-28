// Copyright QubeTX — tikset.com

export function detectPlatform(nav = {}) {
  const ua = nav.userAgent || "";
  const platform = nav.userAgentData?.platform || nav.platform || "";
  const device = platform + " " + ua;
  if (
    /iPhone|iPad|iPod|iOS|Android/i.test(device) ||
    nav.userAgentData?.mobile ||
    (/Mac/i.test(platform) && nav.maxTouchPoints > 1)
  )
    return "mobile";
  if (/Windows|Win32|Win64/i.test(device)) return "windows";
  if (/Mac/i.test(device)) return "macos";
  if (/CrOS|Chrome OS/i.test(device)) return "unknown";
  if (/Linux/i.test(device)) return "linux";
  return "unknown";
}

export const CLOCK_HELP = {
  windows: {
    title: "Windows",
    steps: [
      [
        "In Settings, open",
        "Time\u00a0&\u00a0language → Date\u00a0&\u00a0time",
      ],
      ["Turn on Set time automatically, then select", "Sync now"],
    ],
    services: [
      {
        title: "Choose a different Windows time server",
        text: "If you need to change the configured server, open Control Panel → Clock and Region → Date and Time → Internet Time → Change settings. Enable synchronization, enter time.cloudflare.com, select Update now, and confirm success before selecting OK. A work-managed PC may use an organization-controlled time source.",
      },
    ],
    links: [
      [
        "Windows synchronization settings",
        "https://support.microsoft.com/en-us/windows/experience/personalization/set-time-date-and-time-zone-settings-in-windows",
      ],
      [
        "Cloudflare setup guide",
        "https://developers.cloudflare.com/time-services/ntp/usage/",
      ],
    ],
  },
  macos: {
    title: "macOS",
    steps: [
      ["In System Settings, open", "General → Date & Time"],
      ["Turn on", "Set time and date automatically"],
    ],
    services: [
      {
        title: "Choose a different Mac time server",
        text: "Select Set beside the automatic time source. To use Cloudflare, enter time.cloudflare.com, authenticate if asked, and confirm the change.",
      },
    ],
    links: [
      [
        "Apple date and time guide",
        "https://support.apple.com/guide/mac-help/mchlp2996/mac",
      ],
      [
        "Cloudflare setup guide",
        "https://developers.cloudflare.com/time-services/ntp/usage/",
      ],
    ],
  },
  linux: {
    title: "Linux",
    steps: [
      ["In Settings, look for", "Date & Time"],
      ["Turn on", "Automatic Date & Time"],
    ],
    code: "timedatectl status\nsystemctl is-active systemd-timesyncd chronyd chrony",
    services: [
      {
        title: "If systemd-timesyncd is active",
        text: "Edit the existing [Time] section of /etc/systemd/timesyncd.conf with administrator privileges and set NTP=time.cloudflare.com. Restart the service, then confirm the selected Server and synchronization status. Network-provided or distribution overrides can affect the selected source.",
        code: "sudo systemctl restart systemd-timesyncd\ntimedatectl timesync-status",
      },
      {
        title: "If chrony / chronyd is active",
        text: "In your distribution’s chrony configuration (often /etc/chrony/chrony.conf or /etc/chrony.conf), add the server line below. Keep unrelated settings. Cloudflare does not smear leap seconds, so avoid combining it with leap-smearing sources. Restart the active service: sudo systemctl restart chrony on systems using chrony.service, or sudo systemctl restart chronyd on systems using chronyd.service. Then inspect the selected source (*).",
        code: "server time.cloudflare.com iburst\n\n# After restarting the service:\nchronyc sources -v\nchronyc tracking",
      },
    ],
    links: [
      [
        "Cloudflare Linux configuration",
        "https://developers.cloudflare.com/time-services/ntp/usage/#linux",
      ],
      ["chrony documentation", "https://chrony-project.org/documentation.html"],
    ],
  },
  mobile: {
    title: "Phone or tablet",
    steps: [
      ["Open Settings and search for", "Date & Time"],
      ["Choose the option to set the time", "automatically"],
    ],
    links: [],
  },
};

export function renderClockHelp(document, platform) {
  const systems = document.querySelectorAll("[data-platform]");
  const content = document.getElementById("clock-help-content");
  const server = document.getElementById("server-content");
  const guide = document.getElementById("server-guide");

  const help = CLOCK_HELP[platform];
  document.querySelector("#devices [data-back]").hidden = !help;
  if (!help) return;
  document.getElementById("device-name").textContent = help.title;
  document
    .getElementById("phone-icon")
    .toggleAttribute("hidden", platform !== "mobile");
  document
    .getElementById("desktop-icon")
    .toggleAttribute("hidden", platform === "mobile");
  for (const system of systems) {
    system.setAttribute(
      "aria-pressed",
      String(system.dataset.platform === platform),
    );
  }
  content.replaceChildren();
  server.replaceChildren();
  const add = (parent, tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  };
  for (const [instruction, setting] of help.steps) {
    const step = add(content, "li", instruction + " ");
    add(step, "strong", setting);
    step.append(".");
  }
  guide.hidden = !help.services;
  if (help.services) {
    add(server, "h2", help.title + " time server");
    if (help.code) {
      add(
        server,
        "p",
        "Use these commands to identify your current time service. Configure only the one already running.",
      );
      add(server, "pre", help.code);
    }
    for (const service of help.services) {
      if (help.services.length > 1) add(server, "h3", service.title);
      add(server, "p", service.text);
      if (service.code) add(server, "pre", service.code);
    }
    for (const [label, url] of help.links) {
      const link = add(server, "a", label);
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  }
}
