/* EYES website settings — the only file Patch needs to edit before publishing.
   Nothing here is secret. The page reads it once; it writes nothing to the browser
   (no cookies, no localStorage), so it can't touch the EYES iPhone app's data. */
window.EYES_SITE = {
  // Android download. Paste the URL of the verified, signed APK here.
  // Use a versioned APK path; keep prior APK paths available for existing bookmarks.
  // While this is empty, the Android buttons jump to the install section and say the download is being prepared.
  apkUrl: 'https://lilrichie96-hub.github.io/EYES_iPhone/get/EYES_9.1.0_build191_SIGNED.apk',
  apkVersion: '9.1.0 (build 191)',
  apkSha256: 'b6ce87c4f7d791fd2dd37edf4c2800d4c7fdcb0e0a5eb6049025cd0d850f7006',            // optional: shown under the download button when filled in

  // The EYES iPhone app (the repository root, NOT this /get/ page).
  iphoneUrl: 'https://lilrichie96-hub.github.io/EYES_iPhone/',
  iphoneVersion: '9.1.0',

  // Problem reports. Leave empty to hide the line.
  supportEmail: 'lilrichie96@gmail.com',

  // Features that can be hidden before launch without editing the page.
  //   'show'    → shown normally
  //   'testing' → shown with a "Testing" badge and a short caution
  //   'hide'    → removed from the page (nav links, sections, FAQ answers)
  features: {
    exchange: 'show'        // Eye Exchange: 'show' (default, per Richie: include every feature), 'testing' adds a badge + caution, 'hide' removes it
  }
};
