"""Run once on your own computer: opens Google's sign-in page and prints the three values to save as GitHub secrets."""
import sys
from google_auth_oauthlib.flow import InstalledAppFlow
from .youtube import SCOPE

if __name__ == "__main__":
    if len(sys.argv) != 2: sys.exit("Usage: python -m bot.connect_youtube client_secret.json")
    c = InstalledAppFlow.from_client_secrets_file(sys.argv[1], [SCOPE]).run_local_server(port=0, access_type="offline", prompt="consent")
    print("\nSave these as GitHub repository secrets. Do not share them or paste them in a chat.\n")
    print(f"YT_CLIENT_ID={c.client_id}\nYT_CLIENT_SECRET={c.client_secret}\nYT_REFRESH_TOKEN={c.refresh_token}")
