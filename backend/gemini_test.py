import os
from dotenv import load_dotenv
from google import genai

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

if not api_key:
    raise ValueError("Gemini API key is missing")

client = genai.Client(api_key=api_key)

response = client.models.generate_content(
    model=model,
    contents="Explain artificial intelligence to a beginner in three simple sentences."
)

print("Gemini response:")
print(response.text)