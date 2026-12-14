
(() => {
  "use strict";
  const logoNames = {
    "抖音": "douyin",
    "快手": "kuaishou",
    "视频号": "channels",
    "天猫": "tmall",
    "京东": "jd",
    "拼多多": "pinduoduo"
  };
  const logoBase = "assets/platform-logos/";
  let scheduled = false;

  function referenceLogoSource(platform) {
    const referenceButton = [...document.querySelectorAll("#pb-risk [data-pb-return-platform]")]
      .find((button) => button.dataset.pbReturnPlatform === platform);
    return referenceButton?.querySelector("img")?.getAttribute("src")
      || `${logoBase}${logoNames[platform]}.png`;
  }

  function syncLossPlatformIcons() {
    scheduled = false;
    document.querySelectorAll(
      ':is(#riskrail, #pb-loss-riskrail) [data-rp-platform-menu="2"] [data-rp-platform-option]'
    ).forEach((button) => {
      const platform = button.dataset.rpPlatformOption;
      const logoName = logoNames[platform];
      if (!logoName) return;

      let image = button.querySelector("img.rp-platform-mark");
      if (!image) {
        image = document.createElement("img");
        image.className = "rp-platform-mark";
        button.insertBefore(image, button.querySelector(".rp-platform-count") || button.firstChild);
      }
      const source = referenceLogoSource(platform);
      if (image.getAttribute("src") !== source) image.src = source;
      image.alt = "";
      image.width = 16;
      image.height = 16;
      image.loading = "eager";
      image.decoding = "async";
      image.setAttribute("aria-hidden", "true");
    });
  }

  function scheduleSync() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(syncLossPlatformIcons);
  }

  const observer = new MutationObserver(scheduleSync);
  [document.getElementById("risk"), document.getElementById("pb-risk")]
    .filter(Boolean)
    .forEach((root) => observer.observe(root, { childList: true, subtree: true }));
  document.getElementById("pb-risk")?.addEventListener("pb:section-rendered", scheduleSync);
  syncLossPlatformIcons();
})();
