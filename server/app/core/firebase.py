from __future__ import annotations

import os

import firebase_admin
from firebase_admin import auth, credentials

_initialized = False


def init_firebase():
    global _initialized
    if _initialized:
        return

    # Look for service account key
    cred_path = os.environ.get(
        "FIREBASE_SERVICE_ACCOUNT",
        os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "firebase-service-account.json"),
    )

    if os.path.exists(cred_path):
        cred = credentials.Certificate(cred_path)
        firebase_admin.initialize_app(cred)
    else:
        # Falls back to GOOGLE_APPLICATION_CREDENTIALS or default credentials
        firebase_admin.initialize_app()

    _initialized = True


def verify_firebase_token(id_token: str) -> dict | None:
    """Verify a Firebase ID token and return the decoded claims.

    Returns dict with 'uid', 'phone_number', etc. or None if invalid.
    """
    try:
        init_firebase()
        decoded = auth.verify_id_token(id_token)
        return decoded
    except Exception:
        return None
