import { NextRequest, NextResponse } from "next/server";
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { neonAuth } from "@/lib/auth/server";
import { challengeName, cookieOptions, digest, newToken, relyingParty, sessionName } from "@/lib/auth/passkeys";
import { getSql } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { SITE } from "@/lib/site";

const error = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function POST(req: NextRequest) {
  const rpID = relyingParty.hostname;
  if (req.headers.get("origin") !== relyingParty.origin || (!cookieOptions.secure && rpID !== "localhost"))
    return error(`Open ${SITE.name} on its main domain to use passkeys.`, 403);
  if (!rateLimit(`passkey:${clientIp(req)}`, 30).ok) return error("Try again in a minute.", 429);
  const sql = getSql();
  if (!sql) return error("Passkeys are temporarily unavailable.", 503);
  const body = await req.json().catch(() => null);
  const action = body?.action;
  if (!["register", "login", "remove"].includes(action)) return error("Unknown action.");
  try {
    // Only a verified primary sign-in can change the passkeys on the account.
    const user = action === "login" ? null : (await neonAuth()?.getSession())?.data?.user;
    if (action !== "login" && (!user?.id || !user.emailVerified))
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
        sql`delete from passkey_sessions where expires_at <= now()`,
        sql`insert into passkey_challenges(token_hash, challenge, user_id)
            values (${digest(token)}, ${options.challenge}, ${user?.id ?? null})`,
      ]);
      const result = NextResponse.json({ options });
      result.cookies.set(challengeName, token, { ...cookieOptions, maxAge: 300 });
      return result;
    }

    const token = req.cookies.get(challengeName)?.value;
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
    result.cookies.set(challengeName, "", { ...cookieOptions, maxAge: 0 });
    if (user) {
      const registration = await verifyRegistrationResponse(verify);
      if (!registration.verified) return error("Could not verify this passkey.");
      const { credential } = registration.registrationInfo;
      await sql`insert into fundscout_passkeys (credential_id, user_id, public_key, sign_count)
        values (${credential.id}, ${user.id}, ${Buffer.from(credential.publicKey).toString("base64url")}, ${credential.counter})`;
    } else {
      const [key] = await sql`select k.* from fundscout_passkeys k join neon_auth."user" u on u.id = k.user_id
        where credential_id = ${body.response.id} and u."emailVerified" and not coalesce(u.banned, false)`;
      if (!key || body.response.response?.userHandle !== Buffer.from(key.user_id).toString("base64url"))
        return error("Passkey unavailable. Sign in with email or Google to add one.", 401);
      const auth = await verifyAuthenticationResponse({
        ...verify,
        credential: {
          id: key.credential_id, publicKey: new Uint8Array(Buffer.from(key.public_key, "base64url")),
          counter: Number(key.sign_count),
        },
      });
      if (!auth.verified) return error("Could not verify this passkey.", 401);
      const session = newToken();
      const [created] = await sql`with verified as (
        update fundscout_passkeys set sign_count = ${auth.authenticationInfo.newCounter}
        where credential_id = ${key.credential_id} and sign_count = ${key.sign_count} returning credential_id
      ) insert into passkey_sessions (token_hash, credential_id)
        select ${digest(session)}, credential_id from verified returning credential_id`;
      if (!created) return error("Please try signing in again.", 409);
      result.cookies.set(sessionName, session, { ...cookieOptions, maxAge: 604800 });
    }
    return result;
  } catch {
    return error("We couldn’t verify your passkey. Try again or use email or Google.");
  }
}
