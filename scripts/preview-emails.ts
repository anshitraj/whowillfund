import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { alertEmail, codeEmail, monthlyEmail, paymentEmail, subscriptionEmail, welcomeEmail } from "../src/lib/email/templates";

const card = (slug: string, name: string, amount: string) => ({ slug, name, amount }) as Parameters<typeof alertEmail>[1][number]["card"];
const messages = [
  alertEmail("Acme", [
    { card: card("techstars", "Health AI Grant", "Up to $50K"), kind: "deadline", when: "Closes Jan 30, 2030" },
    { card: card("y-combinator", "Early Clinic Tech Fund", "$250K"), kind: "new", when: "No deadline" },
  ], "00000000-0000-4000-8000-000000000000"),
  monthlyEmail(),
  codeEmail("048219", new Date("2030-01-01T14:35:00Z"), "sign-in"),
  welcomeEmail(),
  paymentEmail(null, 1900),
  subscriptionEmail(),
];

// Previews open from disk, so embed the images that real emails load from the site.
const embed = (html: string) => html.replace(/src="[^"]+(\/brand\/[\w-]+\.png)"/g, (_, path: string) =>
  `src="data:image/png;base64,${readFileSync("public" + path).toString("base64")}"`);

const html = `<!doctype html>
<html lang="en"><head>
<title>Who Will Fund email previews</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta charset="utf-8">
<style>
body{margin:0;background:#f7f7f5;font:16px/1.4 Arial,sans-serif;color:#151514}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,450px),1fr));max-width:1120px;margin:0 auto}
iframe{border:0;display:block;width:100%;height:1560px}
@media(max-width:500px){iframe{height:1500px}}
</style></head><body><main>
${messages.map(({ subject, html }) =>
  `<iframe sandbox title="${subject}" srcdoc="${embed(html).replaceAll("&","&amp;").replaceAll('"',"&quot;")}"></iframe>`
).join("\n")}
</main></body></html>`;

mkdirSync("previews", { recursive: true });
writeFileSync("previews/whowillfund-emails.html", html);
