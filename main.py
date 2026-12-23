import os
from google import genai

# 環境変数「GEMINI_API_KEY」から自動でキーを読み込む設定
client = genai.Client()

# Geminiに質問を送信
response = client.models.generate_content(
    model="gemini-2.5-flash",
    contents="こんにちは！自己紹介を1文でしてください。",
)

# 結果を表示
print(response.text)
