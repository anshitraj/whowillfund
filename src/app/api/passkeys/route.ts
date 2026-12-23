import { NextRequest, NextResponse } from "next/server";
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { auth } from "@/auth";
import { challengeCookie, cookieOptions, signInWithPasskey } from "@/lib/auth/session";
import { digest, newToken } from "@/lib/auth/tokens";
import { getSql } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { SITE } from "@/lib/site";

const relyingParty = new URL(SITE.url);
const error = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(req: NextRequest) {
  const rpID = relyingParty.hostname;
  if (req.headers.get("origin") !== relyingParty.origin || (relyingParty.protocol !== "https:" && rpID !== "localhost"))
    return error(`Open ${SITE.name} on its main domain to use passkeys.`, 403);
  if (!rateLimit(`passkey:${clientIp(req)}`, 30).ok) return error("Try again in a minute.", 429);
  const sql = getSql();
  if (!sql) return error("Passkeys are temporarily unavailable.", 503);
  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (!["register", "login", "remove"].includes(action)) return error("Unknown action.");
  try {
    // Only a verified primary sign-in can change the passkeys on the account.
    const session = action === "login" ? null : await auth();
    const user = session?.method === "primary" ? session.user : null;
    if (action !== "login" && !user)
      return error("Sign in with email or Google to manage passkeys.", 401);
    if (action === "remove" && user) {
      await sql`delete from fundscout_passkeys where user_id = ${user.id}`;
      return NextResponse.json({ ok: true });
    }
    if (!body.response) {
      const options = user
        ? await generateRegistrationOptions({
            rpID, rpName: SITE.name, userName: user.email,
            userID: new TextEncoder().encode(user.id),
            authenticatorSelection: { residentKey: "required", userVerification: "required" },
            excludeCredentials: (await sql`select credential_id from fundscout_passkeys where user_id = ${user.id}`)
              .map((row) => ({ id: row.credential_id })),
          })
        : await generateAuthenticationOptions({ rpID, userVerification: "required" });
      const token = newToken();
      await sql.transaction([
        sql`delete from passkey_challenges where expires_at <= now()`,
        sql`insert into passkey_challenges(token_hash, challenge, user_id)
            values (${digest(token)}, ${options.challenge}, ${user?.id ?? null})`,
      ]);
      const result = NextResponse.json({ options });
      result.cookies.set(challengeCookie, token, { ...cookieOptions, maxAge: 300 });
      return result;
    }

    const token = req.cookies.get(challengeCookie)?.value;
    if (!token) return error("Passkey request expired. Please try again.");
    const [pending] = await sql`delete from passkey_challenges
      where token_hash = ${digest(token)} and expires_at > now()
        and user_id is not distinct from ${user?.id ?? null}::uuid returning challenge`;
    if (!pending) return error("Passkey request expired. Please try again.");
    const verify = {
      response: body.response, expectedOrigin: relyingParty.origin, expectedRPID: rpID,
      expectedChallenge: pending.challenge, requireUserVerification: true,
    };
    const result = NextResponse.json({ ok: true });
    result.cookies.set(challengeCookie, "", { ...cookieOptions, maxAge: 0 });
    if (user) {
      const registration = await verifyRegistrationResponse(verify);
      if (!registration.verified) return error("Could not verify this passkey.");
      const { credential } = registration.registrationInfo;
      await sql`insert into fundscout_passkeys (credential_id, user_id, public_key, sign_count)
        values (${credential.id}, ${user.id}, ${Buffer.from(credential.publicKey).toString("base64url")}, ${credential.counter})`;
    } else {
      const [key] = await sql`select k.* from fundscout_passkeys k join users u on u.id = k.user_id
        where credential_id = ${body.response.id}`;
      if (!key || body.response.response?.userHandle !== Buffer.from(key.user_id).toString("base64url"))
        return error("Passkey unavailable. Sign in with email or Google to add one.", 401);
      const check = await verifyAuthenticationResponse({
        ...verify,
        credential: {
          id: key.credential_id, publicKey: new Uint8Array(Buffer.from(key.public_key, "base64url")),
          counter: Number(key.sign_count),
        },
      });
      if (!check.verified) return error("Could not verify this passkey.", 401);
      const signedIn = await signInWithPasskey(result, {
        id: key.credential_id, count: key.sign_count, newCount: check.authenticationInfo.newCounter,
      });
      if (!signedIn) return error("Please try signing in again.", 409);
    }
    return result;
  } catch {
    return error("We couldn’t verify your passkey. Try again or use email or Google.");
  }
}
