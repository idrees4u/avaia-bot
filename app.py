import os
import time
import requests
from dotenv import load_dotenv
from flask import Flask, render_template, request, jsonify, send_from_directory

load_dotenv()

app = Flask(__name__)
API_KEY = os.getenv("GEMINI_API_KEY")
MODELS = [
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.8-flash",
]
BASE = "https://generativelanguage.googleapis.com/v1beta/models"


def ask_gemini(messages):
    contents = [
        {"role": m["role"], "parts": [{"text": m["text"]}]}
        for m in messages[-20:]
    ]
    for model in MODELS:
        for attempt in range(1):
            try:
                r = requests.post(
                    f"{BASE}/{model}:generateContent",
                    headers={"x-goog-api-key": API_KEY},
                    json={"contents": contents},
                    timeout=30,
                )
            except requests.exceptions.RequestException as e:
                print(model, "request failed:", repr(e))
                break
            if r.status_code == 200:
                return r.json()["candidates"][0]["content"]["parts"][0]["text"]
            print(model, r.status_code, r.text[:300])
            if r.status_code in (429, 503):
                time.sleep(2)
                continue
            break
    return None


@app.route("/")
def landing():
    return render_template("landing.html")


@app.route("/chat")
def chat_page():
    return render_template("index.html")


@app.route("/favicon.ico")
def favicon():
    # Browsers ask for /favicon.ico automatically, even though the
    # site links to /static/favicon.svg. Serve that same SVG here
    # so the request returns 200 instead of 404.
    return send_from_directory(
        os.path.join(app.root_path, "static"),
        "favicon.svg",
        mimetype="image/svg+xml",
    )


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json() or {}
    raw = data.get("messages", [])

    messages = [
        {"role": m["role"], "text": str(m["text"])[:4000]}
        for m in raw
        if isinstance(m, dict)
        and m.get("role") in ("user", "model")
        and m.get("text")
    ]

    if not messages or messages[-1]["role"] != "user":
        return jsonify({"reply": "Say something first."}), 400

    reply = ask_gemini(messages)
    if reply is None:
        return jsonify({"reply": "The AI is busy right now. Try again in a moment."}), 503
    return jsonify({"reply": reply})


if __name__ == "__main__":
    app.run(debug=False, threaded=True, use_reloader=False)