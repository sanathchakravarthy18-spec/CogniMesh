import os
import requests
from dotenv import load_dotenv

load_dotenv(".env", override=True)
key = os.getenv("GEMINI_API_KEY")

url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
headers = {
    "Content-Type": "application/json",
    "X-goog-api-key": key
}
payload = {
    "contents": [{
        "parts": [{"text": "Explain how AI works in a few words"}]
    }]
}

r = requests.post(url, headers=headers, json=payload, timeout=30)
print("HTTP status:", r.status_code)
try:
    data = r.json()
    if r.ok:
        print("Gemini response:", data["candidates"][0]["content"]["parts"][0]["text"])
    else:
        print("API error:", data.get("error", {}).get("message", "Unknown error"))
except ValueError:
    print("Response:", r.text[:300])
