// Prepares optimized image assets for the report and slide builders.
// Source: docs/screenshots/*.png, docs/architecture.png, brand/png/*.png
// Output: tools/_report-build/img/*.jpg|png  (git-ignored)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const BUILD_DIR = path.join(import.meta.dirname, '_report-build');
export const IMG_DIR = path.join(BUILD_DIR, 'img');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const BRAND = path.join(ROOT, 'brand', 'png');

const jpg = { quality: 86, mozjpeg: true };

async function saveJpg(input, name, transform = (s) => s) {
  await transform(sharp(input)).jpeg(jpg).toFile(path.join(IMG_DIR, name));
}

export async function prepareAssets() {
  fs.mkdirSync(IMG_DIR, { recursive: true });

  // --- Storefront / tracking (full viewport 1440×900) -----------------------
  await saveJpg(path.join(SHOTS, '01-storefront-hero.png'), 'hero.jpg');
  await saveJpg(path.join(SHOTS, '02-storefront-menu.png'), 'menu.jpg');
  await saveJpg(path.join(SHOTS, '03-cart-drawer.png'), 'cart.jpg');
  await saveJpg(path.join(SHOTS, '04-order-confirmed.png'), 'confirmed.jpg');
  await saveJpg(path.join(SHOTS, '12-track-lookup.png'), 'lookup.jpg');

  // --- Accounts & auth (1440×900) -------------------------------------------
  await saveJpg(path.join(SHOTS, '15-register-customer.png'), 'register.jpg');
  await saveJpg(path.join(SHOTS, '19-staff-register.png'), 'staff-register.jpg');
  await saveJpg(path.join(SHOTS, '16-login.png'), 'login.jpg');
  await saveJpg(path.join(SHOTS, '18-admin-login.png'), 'staff-login.jpg');
  // Account page: 1440×1114 full-page; keep the navbar + profile + order card.
  await saveJpg(path.join(SHOTS, '17-akun-orders.png'), 'account.jpg', (s) =>
    s.extract({ left: 0, top: 0, width: 1440, height: 760 })
  );

  // --- Tracking pages (full-page screenshots, keep the first screens) -------
  await saveJpg(path.join(SHOTS, '05-track-received.png'), 'track-received.jpg', (s) =>
    s.extract({ left: 0, top: 0, width: 1440, height: 1260 })
  );
  await saveJpg(path.join(SHOTS, '08-track-preparing.png'), 'track-preparing.jpg', (s) =>
    s.extract({ left: 0, top: 0, width: 1440, height: 1260 })
  );
  await saveJpg(path.join(SHOTS, '11-track-ready.png'), 'track-ready.jpg', (s) =>
    s.extract({ left: 0, top: 0, width: 1440, height: 1400 })
  );

  // --- Kitchen Console (drop the 84 px app navbar; keep the page content) ---
  await saveJpg(path.join(SHOTS, '06-admin-orders.png'), 'admin-board.jpg', (s) =>
    s.extract({ left: 0, top: 84, width: 1440, height: 1228 })
  );
  await saveJpg(path.join(SHOTS, '09-admin-menu.png'), 'admin-menu.jpg', (s) =>
    s.extract({ left: 0, top: 84, width: 1440, height: 1260 })
  );
  // System tab: crop before the "Health endpoints" card (it shows localhost URLs
  // from the local capture); pipeline, health cards, queue details and CSV stay.
  await saveJpg(path.join(SHOTS, '10-admin-system.png'), 'admin-system.jpg', (s) =>
    s.extract({ left: 0, top: 84, width: 1440, height: 836 })
  );
  // Admin "Add a menu item" modal with the uploaded PNG preview (crop the modal).
  await saveJpg(path.join(SHOTS, '20-admin-menu-upload.png'), 'admin-upload.jpg', (s) =>
    s.extract({ left: 360, top: 48, width: 720, height: 804 })
  );
  // Landscape crop of the top of the modal: preview + stored URL + upload hint.
  await saveJpg(path.join(SHOTS, '20-admin-menu-upload.png'), 'upload-modal.jpg', (s) =>
    s.extract({ left: 384, top: 68, width: 672, height: 400 })
  );
  // Menu list after the new dish with its uploaded photo was added (+ toast).
  await saveJpg(path.join(SHOTS, '21-admin-menu-uploaded.png'), 'admin-uploaded.jpg', (s) =>
    s.extract({ left: 0, top: 84, width: 1440, height: 816 })
  );

  // --- Mobile (390 px viewport @2x = 780 wide) ------------------------------
  await saveJpg(path.join(SHOTS, '13-mobile-storefront.png'), 'mobile-home.jpg', (s) =>
    s.extract({ left: 0, top: 0, width: 780, height: 1688 })
  );
  await saveJpg(path.join(SHOTS, '14-mobile-track.png'), 'mobile-track.jpg', (s) =>
    s.extract({ left: 0, top: 0, width: 780, height: 1688 })
  );
  await saveJpg(path.join(SHOTS, '23-mobile-register.png'), 'mobile-auth.jpg', (s) =>
    s.extract({ left: 0, top: 0, width: 780, height: 1688 })
  );

  // --- Brand & architecture ------------------------------------------------
  await sharp(path.join(ROOT, 'docs', 'architecture.png')).png({ compressionLevel: 9 }).toFile(path.join(IMG_DIR, 'architecture.png'));
  await sharp(path.join(BRAND, 'logo-stacked-light.png')).resize({ width: 760 }).png().toFile(path.join(IMG_DIR, 'logo-stacked-light.png'));
  await sharp(path.join(BRAND, 'logo-stacked-dark.png')).resize({ width: 760 }).png().toFile(path.join(IMG_DIR, 'logo-stacked-dark.png'));
  await sharp(path.join(BRAND, 'logo-horizontal-light.png')).resize({ width: 760 }).png().toFile(path.join(IMG_DIR, 'logo-horizontal-light.png'));
  await sharp(path.join(BRAND, 'logo-horizontal-dark.png')).resize({ width: 760 }).png().toFile(path.join(IMG_DIR, 'logo-horizontal-dark.png'));
  await sharp(path.join(BRAND, 'logo-mark-512.png')).resize({ width: 256 }).png().toFile(path.join(IMG_DIR, 'logo-mark.png'));

  return IMG_DIR;
}
