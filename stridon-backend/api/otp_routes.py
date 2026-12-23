"""
STRIDON Signup Email OTP.

Real 6-digit one-time codes: generated here, hashed (never stored/logged in
plaintext), emailed via SMTP, and checked against on verify.

Why not Firebase's built-in email verification link? It proves the mailbox
eventually gets opened but isn't an OTP UX (no code to type, and the link
can be opened by anything with mailbox access, e.g. an inbox scanner) — the
user specifically asked for OTP-based validation, so we generate our own.
"""

import hashlib
import logging
import os
import secrets
import smtplib
import sys
import time
from email.mime.image import MIMEImage
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr

from fastapi import APIRouter, BackgroundTasks, Header, HTTPException
from pydantic import BaseModel, EmailStr

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import (
    OTP_TTL_MINUTES, OTP_MAX_ATTEMPTS, SMTP_HOST, SMTP_PORT, SMTP_USER,
    SMTP_PASSWORD, SMTP_FROM, OTP_DEV_MODE,
)
from firebase_admin_client import get_auth, get_db, status as firebase_status
from usage import record_usage

router = APIRouter()
logger = logging.getLogger(__name__)


def _verify_caller(authorization: str | None, expected_uid: str) -> dict:
    """Requires a valid Firebase ID token belonging to expected_uid."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Sign-in required to manage email verification.")
    token = authorization[7:].strip()
    try:
        fb_auth = get_auth()
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    try:
        decoded = fb_auth.verify_id_token(token)
    except Exception:  # noqa: BLE001
        raise HTTPException(status_code=401, detail="Invalid or expired sign-in — please sign in again.")
    if decoded.get("uid") != expected_uid:
        raise HTTPException(status_code=403, detail="Cannot verify another user's email address.")
    return decoded

# Minimum gap between two OTP sends for the same account, so "Resend code"
# can't be hammered into a mail-bombing / Firestore-write-spam vector.
OTP_RESEND_COOLDOWN_SECONDS = 30


class SendOtpRequest(BaseModel):
    uid: str
    email: EmailStr


class VerifyOtpRequest(BaseModel):
    uid: str
    code: str


@router.get("/auth/otp/status", tags=["Auth"])
def otp_status():
    """
    Lets the frontend check *before* the student hits "Send code" whether
    email OTP can actually be delivered right now, instead of discovering a
    503 only after they've filled in the form. VerifyAccount.jsx uses this
    to show a proactive "email delivery isn't set up yet" banner rather than
    a dead-ended error.
    """
    fb = firebase_status()
    smtp_configured = bool(SMTP_HOST and SMTP_USER and SMTP_PASSWORD)
    return {
        "firebaseAdmin": fb["available"],
        "firebaseError": fb["error"],
        "smtpConfigured": smtp_configured,
        "devMode": OTP_DEV_MODE,
        # Email OTP is actually usable right now if Firestore is reachable AND
        # (real SMTP is configured OR dev-mode fallback is allowed).
        "emailUsable": fb["available"] and (smtp_configured or OTP_DEV_MODE),
    }


def _hash(code: str, uid: str) -> str:
    # uid-salted so two users who happen to get the same 6-digit code don't
    # collide, and a leaked hash from one user's doc can't be replayed on another.
    return hashlib.sha256(f"{uid}:{code}".encode()).hexdigest()


LOGO_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "logo-mark.png")
LOGO_CID = "stridon-logo"


def _plain_text_body(code: str) -> str:
    return (
        f"Your STRIDON verification code is {code}.\n\n"
        f"It expires in {OTP_TTL_MINUTES} minutes. If you didn't request this, you can safely ignore this email."
    )


def _html_body(code: str) -> str:
    # Nested single-cell table with valign="middle" instead of flexbox —
    # display:flex isn't reliably supported by most email clients (Gmail's
    # app, Outlook's Word-based renderer), which is why the digits rendered
    # off-center; table valign is the standard bulletproof way to vertically
    # center content in HTML email.
    digits = "".join(
        f'<td style="padding:0 5px;">'
        f'<table role="presentation" cellpadding="0" cellspacing="0"><tr>'
        f'<td width="40" height="48" align="center" valign="middle" style="'
        f'width:40px;height:48px;border-radius:8px;background:#F3F4FF;border:1px solid #E1E4FA;'
        f'font-family:\'DM Sans\',Arial,sans-serif;font-size:22px;font-weight:700;color:#232946;">'
        f'{d}</td></tr></table></td>'
        for d in code
    )
    return f"""\
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#F3F4F8;font-family:Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F4F8;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0"
                 style="background:#FFFFFF;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(35,41,70,0.08);">
            <tr>
              <td align="center" style="background:linear-gradient(135deg,#4F6EF7,#7C3AED);padding:32px 24px;">
                <img src="cid:{LOGO_CID}" alt="STRIDON" width="56" style="display:block;width:56px;height:auto;margin:0 auto 10px;" />
                <span style="font-family:'DM Sans',Arial,sans-serif;font-size:20px;font-weight:700;color:#FFFFFF;letter-spacing:0.5px;">STRIDON</span>
              </td>
            </tr>
            <tr>
              <td style="padding:36px 32px 8px;">
                <h1 style="margin:0 0 8px;font-family:'DM Sans',Arial,sans-serif;font-size:20px;font-weight:700;color:#232946;">
                  Verify your email
                </h1>
                <p style="margin:0 0 24px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#5B5F73;">
                  Use the code below to finish setting up your STRIDON account. This code expires in
                  <strong>{OTP_TTL_MINUTES} minutes</strong>.
                </p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:0 32px 28px;">
                <table role="presentation" cellpadding="0" cellspacing="0"><tr>{digits}</tr></table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 32px 32px;">
                <p style="margin:0;font-family:Arial,sans-serif;font-size:12.5px;line-height:1.6;color:#8A8FA3;">
                  Didn't request this code? You can safely ignore this email — no account changes will be made.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;border-top:1px solid #EDEEF5;">
                <p style="margin:0;font-family:Arial,sans-serif;font-size:11.5px;color:#B0B3C4;text-align:center;">
                  © STRIDON · This is an automated message, please don't reply to this email.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
"""


def _send_email(to_email: str, code: str):
    if not (SMTP_HOST and SMTP_USER and SMTP_PASSWORD):
        raise RuntimeError("SMTP not configured (set SMTP_HOST/SMTP_USER/SMTP_PASSWORD)")

    msg = MIMEMultipart("related")
    msg["Subject"] = "Your STRIDON verification code"
    # Gmail (and most SMTP providers) silently reject or bounce a From
    # address that isn't the authenticated account or one of its verified
    # "Send As" aliases — SMTP_FROM must be either equal to SMTP_USER or a
    # verified alias of it, or delivery fails.
    msg["From"] = formataddr(("STRIDON", SMTP_FROM))
    msg["To"] = to_email

    alt = MIMEMultipart("alternative")
    alt.attach(MIMEText(_plain_text_body(code), "plain"))
    alt.attach(MIMEText(_html_body(code), "html"))
    msg.attach(alt)

    try:
        with open(LOGO_PATH, "rb") as f:
            logo = MIMEImage(f.read())
        logo.add_header("Content-ID", f"<{LOGO_CID}>")
        logo.add_header("Content-Disposition", "inline", filename="logo-mark.png")
        msg.attach(logo)
    except OSError:
        pass  # logo missing — email still sends fine without the inline image

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=30) as server:
        server.starttls()
        server.login(SMTP_USER, SMTP_PASSWORD)
        server.sendmail(SMTP_FROM, [to_email], msg.as_string())


def _deliver_email(to_email: str, code: str):
    # Runs after the HTTP response has already gone out (see send_otp) — a
    # slow SMTP handshake here (Gmail can take well over the frontend's
    # 15s request timeout, see otpApi.js) must never hold the response
    # open, or the client aborts while the email is still on its way,
    # leaving the UI stuck on "Send code" even though the mail arrives
    # moments later.
    try:
        _send_email(to_email, code)
        record_usage("smtp_otp", ok=True)
    except (smtplib.SMTPException, OSError) as e:
        # Can no longer be surfaced to the client — the response already
        # went out as "sent". Log it so a persistent misconfiguration
        # (bad creds, blocked port, etc) is still discoverable.
        record_usage("smtp_otp", ok=False)
        logger.error("OTP email delivery to %s failed: %s", to_email, e)


@router.post("/auth/otp/send", tags=["Auth"])
def send_otp(
    req: SendOtpRequest,
    background_tasks: BackgroundTasks,
    authorization: str | None = Header(default=None),
):
    decoded = _verify_caller(authorization, req.uid)
    token_email = (decoded.get("email") or "").strip().lower()
    if token_email and token_email != req.email.strip().lower():
        raise HTTPException(status_code=403, detail="Email address must match your signed-in account.")

    try:
        db = get_db()
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    now = time.time()
    ref = db.collection("emailOtps").document(req.uid)
    existing = ref.get()
    if existing.exists:
        elapsed = now - existing.to_dict().get("createdAt", 0)
        if elapsed < OTP_RESEND_COOLDOWN_SECONDS:
            wait = round(OTP_RESEND_COOLDOWN_SECONDS - elapsed)
            raise HTTPException(status_code=429, detail=f"Please wait {wait}s before requesting another code.")

    code = f"{secrets.randbelow(1_000_000):06d}"
    db.collection("emailOtps").document(req.uid).set({
        "email": req.email,
        "codeHash": _hash(code, req.uid),
        "createdAt": now,
        "expiresAt": now + OTP_TTL_MINUTES * 60,
        "attempts": 0,
    })

    smtp_configured = bool(SMTP_HOST and SMTP_USER and SMTP_PASSWORD)
    if not smtp_configured:
        if not OTP_DEV_MODE:
            raise HTTPException(status_code=503, detail="Could not send email: SMTP not configured")
        # Dev-mode fallback so signup is testable without real SMTP creds.
        return {
            "sent": False,
            "expiresInMinutes": OTP_TTL_MINUTES,
            "devNote": f"Email delivery failed — dev mode only. Your code is {code}",
        }

    # On serverless hosts (Vercel), BackgroundTasks may be frozen/terminated
    # after the response returns — send synchronously there so mail actually
    # leaves the host. On persistent servers, hand off to BackgroundTasks so
    # the UI flips immediately without waiting on SMTP latency.
    if os.getenv("VERCEL"):
        try:
            _send_email(req.email, code)
            record_usage("smtp_otp", ok=True)
        except (smtplib.SMTPException, OSError) as e:
            record_usage("smtp_otp", ok=False)
            logger.error("OTP email delivery to %s failed: %s", req.email, e)
            raise HTTPException(status_code=502, detail="Could not send verification email. Please try again.")
    else:
        background_tasks.add_task(_deliver_email, req.email, code)
    return {"sent": True, "expiresInMinutes": OTP_TTL_MINUTES}


@router.post("/auth/otp/verify", tags=["Auth"])
def verify_otp(
    req: VerifyOtpRequest,
    authorization: str | None = Header(default=None),
):
    _verify_caller(authorization, req.uid)
    try:
        db = get_db()
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    ref = db.collection("emailOtps").document(req.uid)
    snap = ref.get()
    if not snap.exists:
        raise HTTPException(status_code=400, detail="No OTP was requested for this account. Request a new code.")

    data = snap.to_dict()
    if data.get("attempts", 0) >= OTP_MAX_ATTEMPTS:
        ref.delete()
        raise HTTPException(status_code=429, detail="Too many incorrect attempts. Request a new code.")
    if time.time() > data.get("expiresAt", 0):
        ref.delete()
        raise HTTPException(status_code=400, detail="Code expired. Request a new code.")

    if _hash(req.code.strip(), req.uid) != data.get("codeHash"):
        ref.update({"attempts": data.get("attempts", 0) + 1})
        raise HTTPException(status_code=400, detail="Incorrect code.")

    ref.delete()
    db.collection("users").document(req.uid).set({"emailVerified": True}, merge=True)
    return {"verified": True}
