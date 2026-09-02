"""
One-time setup: grant admin access to a Firebase account.

WHY THIS EXISTS: admin sign-in used to be a Python backend that verified a
username/password and handed back a token — which meant the whole admin
dashboard was unusable whenever that server wasn't running (as happened when
a Windows port got stuck and no restart could free it). Admin now signs in
with Firebase Auth directly, the same mechanism every student already uses,
and "is this user an admin" is decided by Firestore security rules checking
for a document in the `adminAccess` collection — see firestore.rules. None of
that needs a live backend process at request time.

Creating that one document DOES need privileged access though (a plain
client can't write to `adminAccess` — see the rules), so it's done once,
here, with firebase-admin's service-account credentials. This is a script,
not a server: it doesn't bind a port, so it isn't affected by the port
issue above at all.

Usage:
    cd stridon-backend
    python scripts/grant_admin.py admin@yourdomain.com "a real password"

Re-run it any time to grant a different account, or to reset an existing
admin account's password.
"""

import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from firebase_admin_client import get_auth, get_db


def main():
    if len(sys.argv) != 3:
        print('Usage: python scripts/grant_admin.py <email> <password>')
        sys.exit(1)

    email, password = sys.argv[1], sys.argv[2]
    if len(password) < 6:
        print('Firebase requires passwords to be at least 6 characters.')
        sys.exit(1)

    try:
        auth = get_auth()
        db = get_db()
    except RuntimeError as e:
        print(f'Could not reach Firebase: {e}')
        print('Check FIREBASE_CREDENTIALS_PATH / FIREBASE_CREDENTIALS_JSON in stridon-backend/.env.')
        sys.exit(1)

    try:
        user = auth.get_user_by_email(email)
        auth.update_user(user.uid, password=password)
        print(f'Existing Firebase user found — password updated for {email} (uid {user.uid}).')
    except Exception:  # noqa: BLE001 — firebase_admin raises its own UserNotFoundError
        user = auth.create_user(email=email, password=password, email_verified=True)
        print(f'Created new Firebase user for {email} (uid {user.uid}).')

    db.collection('adminAccess').document(user.uid).set({
        'email': email,
        'role': 'admin',
    }, merge=True)
    print(f'Granted admin access to {email}.')
    print('Sign in at /admin/login with this email and password.')


if __name__ == '__main__':
    main()
