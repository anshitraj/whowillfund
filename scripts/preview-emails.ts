import { mkdirSync, writeFileSync } from "node:fs";
import { codeEmail, paymentEmail, subscriptionEmail, welcomeEmail } from "../src/lib/email/templates";

const messages = [
  codeEmail("048219", new Date("2030-01-01T14:35:00Z"), "sign-in"),
  welcomeEmail(),
  paymentEmail(15, 499),
  paymentEmail(null, 1900),
  subscriptionEmail(),
];

const html = `<!doctype html>
<html lang="en"><head>
<title>Who Will Fund Me email previews</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta charset="utf-8">
<style>
body{margin:0;background:#f7f7f5;font:16px/1.4 Arial,sans-serif;color:#151514}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,450px),1fr));max-width:1120px;margin:0 auto}
iframe{border:0;display:block;width:100%;height:590px}
@media(max-width:500px){iframe{height:700px}}
</style></head><body><main>
${messages.map(({ subject, html }) =>
  `<iframe sandbox title="${subject}" srcdoc="${html.replaceAll("&","&amp;").replaceAll('"',"&quot;")}"></iframe>`
).join("\n")}
</main></body></html>`;

mkdirSync("previews", { recursive: true });
writeFileSync("previews/whowillfund-emails.html", html);
