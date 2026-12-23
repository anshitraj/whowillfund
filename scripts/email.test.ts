import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { SITE } from "../src/lib/site";
import { codeEmail, paymentEmail, subscriptionEmail, welcomeEmail, monthlyEmail } from "../src/lib/email/templates";

test("messages read well without images or HTML and distinguish the products", () => {
  const code = codeEmail("001927", new Date("2030-01-01T14:18Z"), "sign-in");
  const credits = paymentEmail(15, 499);
  const lifetime = paymentEmail(null, 1900);
  assert.match(monthlyEmail({ currency: "INR", recurring_pre_tax_amount: 48130, tax_inclusive: true }).text, /₹481\.30 INR/);
  assert.match(paymentEmail(null, 183262, "INR").text, /₹1,832\.62 INR/);
  for (const mail of [welcomeEmail(), subscriptionEmail(), monthlyEmail(), credits, lifetime]) {
    assert.match(mail.html, /<h1/);
    assert.doesNotMatch(mail.html, /<script/);
    // Only our own images. The GitHub icon is decorative; the rest say what they show.
    const images = mail.html.match(/<img[^>]+>/g) ?? [];
    assert.equal(images.length, mail.subject.startsWith("Welcome") ? 5 : 2);
    for (const tag of images) {
      const { origin, pathname } = new URL(/src="([^"]+)"/.exec(tag)![1]);
      assert.equal(origin, new URL(SITE.url).origin);
      assert.ok(existsSync("public" + pathname), pathname);
      assert.match(tag, pathname === "/brand/email-github.png" ? /alt=""/ : /alt="[^"]{8,}"/);
    }
    assert.match(mail.text, /Built by Anshit Raj {2}https:\/\/github\.com\/anshitraj/);
    assert.match(mail.text, /\/contact/);
  }
  assert.match(code.text, /14:18 UTC/);
  const sample = codeEmail("001927", new Date("2030-01-01T14:18Z"), "sign-in", new Date("2030-01-01T14:08Z"));
  assert.match(sample.html, /Your sign-in code/);
  assert.match(sample.html, /expires in 10 minutes/);
  assert.match(sample.html, /bgcolor="#111111"/);
  assert.match(sample.html, /logo-square-light.png/);
  assert.match(sample.html, /Who Will Fund/);
  assert.doesNotMatch(sample.html, /venture-database|<script|Built by|github.com/i);
  assert.equal(sample.html.match(/001927/g)?.length, 1);
  assert.throws(() => codeEmail("12345a", new Date(), "sign-in"));
  assert.match(code.html, /001927/);
  assert.doesNotMatch(code.subject, /001927/);
  assert.match(credits.text, /15 credits[\s\S]+\$4\.99 USD/);
  assert.match(lifetime.text, /100 new programs a month, for life[\s\S]+\$19\.00 USD/);
  assert.match(monthlyEmail().text, /30 new programs a month[\s\S]+renews every month/);
  assert.match(subscriptionEmail().text, /subscription is active/);
  assert.match(welcomeEmail().text, /Find my matches/);
});
