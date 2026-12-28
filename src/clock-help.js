// Copyright QubeTX — tikset.com

export function detectPlatform(nav = {}) {
  const ua = nav.userAgent || "";
  const platform = nav.userAgentData?.platform || nav.platform || "";
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Mac/i.test(platform) && nav.maxTouchPoints > 1)
  )
    return "mobile";
  if (/Android/i.test(ua) || nav.userAgentData?.mobile) return "mobile";
  if (/Windows|Win32|Win64/i.test(platform + " " + ua)) return "windows";
  if (/Mac/i.test(platform + " " + ua)) return "macos";
  if (/CrOS/i.test(ua)) return "unknown";
  if (/Linux/i.test(platform + " " + ua)) return "linux";
  return "unknown";
}

export const CLOCK_HELP = {
  windows: {
    title: "Windows",
    steps: [
      "In Settings → Time & language, open Date & time and turn on Set time automatically.",
      "Select Sync now under Additional settings. Then check again here.",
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
      "In System Settings, open General and choose Date & Time.",
      "Turn on automatic date and time. Then check again here.",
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
      "Open Date & Time in Settings. Turn on automatic date and time.",
      "Wait a moment and check again here.",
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
    title: "Mobile device",
    steps: [
      "Open Settings and search for Date & Time.",
      "Turn on automatic date and time. Then check again here.",
    ],
    links: [],
  },
  unknown: {
    title: "Choose your operating system",
    steps: [
      "Choose your device above to see how to set its clock automatically.",
    ],
    links: [],
  },
};

export function mountClockHelp(document, nav) {
  const systems = document.querySelectorAll("[data-platform]");
  const content = document.getElementById("clock-help-content");
  const server = document.getElementById("server-content");
  const guide = document.getElementById("server-guide");

  function render(platform) {
    const help = CLOCK_HELP[platform];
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
    const list = add(content, "ol", "");
    help.steps.forEach((step) => add(list, "li", step));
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
  for (const system of systems) {
    system.addEventListener("click", () => render(system.dataset.platform));
  }
  render(detectPlatform(nav));
}
