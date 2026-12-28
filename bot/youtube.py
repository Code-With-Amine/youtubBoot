"""Uploads a finished Short through the official YouTube Data API. Uses OAuth, never a password."""
import os

NEEDED = ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN")
SCOPE = "https://www.googleapis.com/auth/youtube.upload"


def ready():
    return all(os.environ.get(k) for k in NEEDED)


def body(ep, privacy):
    s = ep["seo"]
    return {"snippet": {"title": s["title"], "description": s["description"], "tags": s["tags"], "categoryId": "1", "defaultLanguage": "en", "defaultAudioLanguage": "en"},
            "status": {"privacyStatus": privacy, "selfDeclaredMadeForKids": False, "containsSyntheticMedia": True}}


def upload(ep, video, privacy=None, log=print):
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload
    privacy = privacy or os.environ.get("YT_PRIVACY") or "private"
    if privacy not in ("private", "unlisted", "public"): raise ValueError("YT_PRIVACY must be private, unlisted or public")
    c = Credentials(None, refresh_token=os.environ["YT_REFRESH_TOKEN"], client_id=os.environ["YT_CLIENT_ID"], client_secret=os.environ["YT_CLIENT_SECRET"], token_uri="https://oauth2.googleapis.com/token", scopes=[SCOPE])
    req = build("youtube", "v3", credentials=c, cache_discovery=False).videos().insert(part="snippet,status", body=body(ep, privacy), media_body=MediaFileUpload(str(video), mimetype="video/mp4", chunksize=8 << 20, resumable=True))
    res = None
    while res is None:
        st, res = req.next_chunk(num_retries=5)
        if st: log(f"upload {st.progress():.0%}")
    got = res.get("status", {}).get("privacyStatus")
    if got != privacy: log(f"YouTube set this video to {got!r}, not {privacy!r}. Check the default visibility in your channel settings.")
    return {"id": res["id"], "url": f"https://youtube.com/shorts/{res['id']}", "privacy": got}
