document.addEventListener("DOMContentLoaded", () => {
  const ipInput = document.getElementById("ip-input");
  const cidrSelect = document.getElementById("cidr-select");
  const errorMessage = document.getElementById("error-message");
  const resultsSection = document.getElementById("results-section");
  const themeToggle = document.getElementById("theme-toggle");

  // 1. Populate CIDR select options dynamically (/0 to /32)
  cidrSelect.innerHTML = "";
  for (let i = 0; i <= 32; i++) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = `/${i} (${cidrToSubnetMask(i)})`;
    if (i === 24) option.selected = true;
    cidrSelect.appendChild(option);
  }

  // 2. Event listeners for live input changes
  ipInput.addEventListener("input", handleInputChange);
  cidrSelect.addEventListener("change", handleInputChange);

  // 3. Toggle the theme on the root so all page styles share one state.
  themeToggle.addEventListener("click", () => {
    const isDark = document.documentElement.classList.toggle("dark");
    const theme = isDark ? "dark" : "light";
    themeToggle.textContent = isDark ? "Light Mode" : "Dark Mode";
    themeToggle.setAttribute("aria-pressed", String(isDark));
    themeToggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
    localStorage.setItem("theme", theme);
  });

  // Restore saved theme on load, or follow the system preference.
  const savedTheme = localStorage.getItem("theme");
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const isDarkTheme = savedTheme ? savedTheme === "dark" : prefersDark;

  document.documentElement.classList.toggle("dark", isDarkTheme);
  themeToggle.textContent = isDarkTheme ? "Light Mode" : "Dark Mode";
  themeToggle.setAttribute("aria-pressed", String(isDarkTheme));
  themeToggle.setAttribute("aria-label", `Switch to ${isDarkTheme ? "light" : "dark"} mode`);

  // 4. Main validation & calculation handler
  function handleInputChange() {
    let rawInput = ipInput.value.trim();

    // Auto-sync CIDR dropdown if user types slash notation (e.g., 10.0.0.1/16)
    if (rawInput.includes("/")) {
      const [ipPart, cidrPart] = rawInput.split("/");
      const parsedCidr = Number(cidrPart);
      if (cidrPart !== "" && Number.isInteger(parsedCidr) && parsedCidr >= 0 && parsedCidr <= 32) {
        cidrSelect.value = String(parsedCidr);
        rawInput = ipPart.trim();
      } else {
        showError("CIDR prefix after '/' must be an integer between 0 and 32.");
        return;
      }
    }

    const cidr = parseInt(cidrSelect.value, 10);

    if (!isValidIPv4(rawInput)) {
      showError("Invalid IPv4 address. Enter four octets between 0 and 255 (e.g., 192.168.1.45).");
      return;
    }

    if (Number.isNaN(cidr) || cidr < 0 || cidr > 32) {
      showError("CIDR prefix must be between 0 and 32.");
      return;
    }

    hideError();
    const results = calculateSubnet(rawInput, cidr);
    displayResults(results);
  }

  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
    resultsSection.hidden = true;
  }

  function hideError() {
    errorMessage.hidden = true;
    resultsSection.hidden = false;
  }

  // Run once immediately so initial default IP renders on page load
  handleInputChange();
});

/* ==========================================
   IPv4 Bitwise Helpers & Subnet Engine
   ========================================== */

function isValidIPv4(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;

  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const num = Number(part);
    return num >= 0 && num <= 255;
  });
}

function ipToInt(ip) {
  return (
    ip
      .split(".")
      .reduce((acc, octet) => (acc << 8) | parseInt(octet, 10), 0) >>> 0
  );
}

function intToIp(int) {
  return [
    (int >>> 24) & 255,
    (int >>> 16) & 255,
    (int >>> 8) & 255,
    int & 255
  ].join(".");
}

function intToBinary(int) {
  const bin = (int >>> 0).toString(2).padStart(32, "0");
  return `${bin.slice(0, 8)}.${bin.slice(8, 16)}.${bin.slice(16, 24)}.${bin.slice(24, 32)}`;
}

function cidrToMaskInt(cidr) {
  return cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
}

function cidrToSubnetMask(cidr) {
  return intToIp(cidrToMaskInt(cidr));
}

function calculateSubnet(ip, cidr) {
  const ipInt = ipToInt(ip);
  const maskInt = cidrToMaskInt(cidr);
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | (~maskInt >>> 0)) >>> 0;

  let firstHost, lastHost, usableHosts;

  if (cidr === 32) {
    firstHost = intToIp(ipInt);
    lastHost = intToIp(ipInt);
    usableHosts = 1;
  } else if (cidr === 31) {
    firstHost = intToIp(networkInt);
    lastHost = intToIp(broadcastInt);
    usableHosts = 2;
  } else {
    firstHost = intToIp((networkInt + 1) >>> 0);
    lastHost = intToIp((broadcastInt - 1) >>> 0);
    usableHosts = Math.pow(2, 32 - cidr) - 2;
  }

  return {
    networkAddress: intToIp(networkInt),
    broadcastAddress: intToIp(broadcastInt),
    subnetMask: intToIp(maskInt),
    hostRange: `${firstHost} – ${lastHost}`,
    usableHosts: usableHosts.toLocaleString(),
    ipBinary: intToBinary(ipInt),
    maskBinary: intToBinary(maskInt)
  };
}
9
function displayResults(results) {
  document.getElementById("network-address").textContent = results.networkAddress;
  document.getElementById("broadcast-address").textContent = results.broadcastAddress;
  document.getElementById("subnet-mask").textContent = results.subnetMask;
  document.getElementById("host-range").textContent = results.hostRange;
  document.getElementById("usable-hosts").textContent = results.usableHosts;
  document.getElementById("ip-binary").textContent = results.ipBinary;
  document.getElementById("mask-binary").textContent = results.maskBinary;
}

