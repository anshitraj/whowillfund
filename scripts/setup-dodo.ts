import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { config } from "dotenv";
import { dodo, matchesProduct, productId } from "../src/lib/billing";
import { PACKS } from "../src/lib/credit-packs";

config({ path: [".env.local", ".env"], quiet: true });
const file = ".env.local";
const siteName = process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "Who Will Fund";
const events = ["payment.succeeded", "refund.succeeded", "dispute.lost", "subscription.active", "subscription.renewed",
  "subscription.updated", "subscription.on_hold", "subscription.past_due", "subscription.paused", "subscription.unpaused",
  "subscription.cancelled", "subscription.expired", "subscription.failed"] as const;

class SetupError extends Error {}

// Keep existing secrets and unrelated settings intact. Never log the signing key.
function saveSettings(settings: Record<string, string>) {
  let contents = existsSync(file) ? readFileSync(file, "utf8") : "";
  const newline = contents.includes("\r\n") ? "\r\n" : "\n";
  for (const [key, value] of Object.entries(settings)) {
    if (!value || /[\r\n]/.test(value)) throw new SetupError(`Invalid value for ${key}.`);
    const entry = `${key}=${value}`;
    const pattern = new RegExp(`^[ \\t]*${key}[ \\t]*=.*$`, "gm");
    if (pattern.test(contents)) contents = contents.replace(pattern, () => entry);
    else contents = contents.trimEnd() + newline + entry + newline;
  }
  writeFileSync(file, contents, { mode: 0o600 });
}

async function main() {
  const env = process.env;
  const live = process.argv.includes("--live");
  if ((env.DODO_PAYMENTS_ENVIRONMENT || "test_mode") !== (live ? "live_mode" : "test_mode"))
    throw new SetupError("Mode mismatch. Use test_mode by default or pass --live with live_mode.");
  if (!env.DODO_PAYMENTS_API_KEY) throw new SetupError("Add DODO_PAYMENTS_API_KEY to .env.local and rerun setup.");
  const webhook = process.argv.includes("--webhook");
  const site = URL.parse((!live && env.DODO_TEST_WEBHOOK_ORIGIN) || env.NEXT_PUBLIC_SITE_URL || "");
  if (webhook && (site?.protocol !== "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname)))
    throw new SetupError("Set the public HTTPS site origin or a DODO_TEST_WEBHOOK_ORIGIN for local test mode.");

  const client = dodo();
  const brands = (await client.brands.list()).items.filter((brand) =>
    !brand.archived_at && brand.enabled && (env.DODO_BRAND_ID
      ? brand.brand_id === env.DODO_BRAND_ID
      : brand.name?.trim().toLowerCase() === siteName.toLowerCase()));
  if (brands.length !== 1)
    throw new SetupError(`Add or enable the ${siteName} brand in Dodo and set DODO_BRAND_ID in .env.local.`);
  const brand_id = brands[0].brand_id;
  const settings: Record<string, string> = { DODO_BRAND_ID: brand_id };
  const products = [];
  for await (const product of client.products.list({ brand_id, archived: false })) {
    products.push(product);
  }
  for (const pack of PACKS) {
    // Keep the original Dodo catalog name for the monthly product sold as Pro.
    const name = `${siteName} — ${pack.recurring ? "Monthly" : pack.name}`;
    const existing = products.filter((p) => productId(pack)
      ? p.product_id === productId(pack)
      : p.metadata?.fundscout_pack === pack.id || p.name === name);
    if (existing.length > 1 || (!existing.length && productId(pack)))
      throw new SetupError(`Check ${pack.productKey} for this brand and mode.`);
    const product = existing.length
      ? await client.products.retrieve(existing[0].product_id)
      : await client.products.create({
          name, brand_id, tax_category: "saas",
          metadata: { fundscout_pack: pack.id },
          price: pack.recurring
            ? { type: "recurring_price", price: pack.cents, currency: "USD", tax_inclusive: true,
                payment_frequency_count: 1, payment_frequency_interval: "Month",
                subscription_period_count: 10, subscription_period_interval: "Year" }
            : { type: "one_time_price", price: pack.cents, currency: "USD", tax_inclusive: true },
        }, { maxRetries: 0 });
    if (!matchesProduct(pack, product, brand_id))
      throw new SetupError(`Check the brand and USD price for ${pack.name}.`);
    settings[pack.productKey] = product.product_id;
    console.log(`${name} · ${pack.price} ${pack.recurring ? "a month" : "one time"} · ${existing.length ? "verified" : "created"}`);
  }
  saveSettings(settings);
  if (!webhook) {
    console.log("Product IDs saved in .env.local. Run with --webhook on your public HTTPS domain to configure payment events.");
    return;
  }
  const url = new URL("/api/billing/webhook", site!).href;
  const hooks: import("dodopayments/resources/webhooks").WebhookDetails[] = [];
  for await (const hook of client.webhooks.list()) if (hook.url === url) hooks.push(hook);
  if (hooks.length > 1 || hooks[0]?.disabled || (hooks[0]?.filter_types?.length &&
      events.some((event) => !hooks[0].filter_types?.includes(event))))
    throw new SetupError("Check the existing Who Will Fund webhook for duplicate endpoints, disabled delivery or missing events.");
  const hook = hooks[0] ?? await client.webhooks.create({
    url, description: `${siteName} purchases`, filter_types: [...events],
  }, { maxRetries: 0 });
  const { secret } = await client.webhooks.retrieveSecret(hook.id);
  saveSettings({ DODO_PAYMENTS_WEBHOOK_KEY: secret });
  console.log("Webhook signing key saved in .env.local. Sync settings to the matching deployment and test checkout.");
}

main().catch((error) => {
  console.error(error instanceof SetupError ? error.message : "Dodo setup failed. Check API access, mode and brand settings.");
  process.exitCode = 1;
});
