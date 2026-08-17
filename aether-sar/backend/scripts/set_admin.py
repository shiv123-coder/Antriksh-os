"""Set Firebase custom admin claim for a user.

Usage:
  python scripts/set_admin.py user@example.com
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import firebase_admin
from firebase_admin import auth, credentials

from app.config import get_settings


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python scripts/set_admin.py <email>")
        sys.exit(1)

    email = sys.argv[1]
    settings = get_settings()
    cred = credentials.Certificate(settings.firebase_credentials_path)
    firebase_admin.initialize_app(cred)

    user = auth.get_user_by_email(email)
    auth.set_custom_user_claims(user.uid, {"admin": True})
    print(f"Admin claim set for {email} (uid: {user.uid})")


if __name__ == "__main__":
    main()
