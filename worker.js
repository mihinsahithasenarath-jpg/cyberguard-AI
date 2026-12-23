const VIDEO_LINKS = {
  phishing_sms: "https://drive.google.com/file/d/1UEpBH2XwyRjqTekRGZy6Prp54j8IOHOi/view?usp=sharing",
  impersonation: "https://drive.google.com/file/d/1dhD8RMtZgUJ0bQMsVfGMkBdD7BR3mDxO/view?usp=sharing",
  identity_theft: "https://drive.google.com/file/d/1cuGwrrcP-JNWoi2XkaRojOIuuIi-Pmb4/view?usp=sharing",
  sim_swap: "https://drive.google.com/file/d/1uz-7P1Khhl4-6Xa-OC3XoqFQn4tKcDIN/view?usp=sharing",
  financial_fraud: "https://drive.google.com/file/d/1hiCDMEaqnAT_30V9Pg0TIwR05j_wUdTS/view?usp=sharing",
  ransomware: "https://drive.google.com/file/d/1CIdKgpnHfhhmWJ9HTfmxUK2XIybDt6zP/view?usp=sharing",
  spyware: "https://drive.google.com/file/d/1lPe2qgmDj5alkKWhKC1jFtJHY1iFKtnA/view?usp=sharing",
  ddos: "https://drive.google.com/file/d/1VjCd4gjxubH-IKhPV5t3d7lvs6G28psd/view?usp=sharing",
  cyberbullying: "https://drive.google.com/file/d/11roH6KINXXqexbpX2fYmRh_VxlyZA5FX/view?usp=sharing",
  doxxing: "https://drive.google.com/file/d/1EcQJGGVg5xQffYZdPUZVKC0CE3FbQSiy/view?usp=sharing",
  fake_news: "https://drive.google.com/file/d/1toBCc1uSJ5AbZDvf3ZGNLy0ODvLE_DnB/view?usp=sharing",
  deepfake: "https://drive.google.com/file/d/13se2RJUu87203ky_KfKXUFL51J54483l/view?usp=sharing",
  password_defense: "https://drive.google.com/file/d/1rRuNSSfj66sDRnvOKDAZ-_t73TLJJ5A7/view?usp=sharing"
};

const VALID_TOPICS = new Set(Object.keys(VIDEO_LINKS));

function jsonResponse(payload, status = 200, corsHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders
    }
  });
}

function normalizeTopic(rawTopic) {
  const cleaned = String(rawTopic || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return VALID_TOPICS.has(cleaned) ? cleaned : null;
}

export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method Not Allowed" }, 405, corsHeaders);
    }

    try {
      const body = await request.json();
      const userPrompt = String(body.prompt || body.message || "").trim();
      const requestedTopic = normalizeTopic(body.topic);

      if (!userPrompt) {
        return jsonResponse({ error: "Prompt is required" }, 400, corsHeaders);
      }

      const topicList = Array.from(VALID_TOPICS).join(", ");

      const systemInstruction = `
You are CyberGuard AI, a defensive cybersecurity assistant.
Rules:
1. Respond strictly in English.
2. Provide defensive, legal, educational cybersecurity guidance only.
3. Return ONLY valid JSON with this exact schema:
{
  "topic": one of [${topicList}],
  "risk_score": integer from 1 to 10,
  "reply": "concise explanation and immediate guidance",
  "preventions": ["step 1", "step 2", "step 3", "step 4"],
  "followups": ["question 1", "question 2", "question 3"],
  "video_key": same exact key as "topic"
}
If the user selected a valid topic (${requestedTopic || "none"}), prioritize that topic.
`;

      const apiKey = env.GEMINI_API_KEY;
      if (!apiKey) {
        return jsonResponse({ error: "Missing GEMINI_API_KEY secret" }, 500, corsHeaders);
      }

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: `${systemInstruction}\n\nUser Topic: ${requestedTopic || "auto"}\nUser Prompt: ${userPrompt}` }]
              }
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json"
            }
          })
        }
      );

      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        return jsonResponse({ error: "Gemini API error", details: errText }, 502, corsHeaders);
      }

      const geminiData = await geminiRes.json();
      const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(rawText);

      // ✅ මෙතැන තමයි M.mp4 / password_defense ගැටලුව සම්පූර්ණයෙන්ම විසඳෙන්නේ:
      const aiTopic = normalizeTopic(parsed.topic);
      const aiVideoKey = normalizeTopic(parsed.video_key);
      const finalTopic = requestedTopic || aiTopic || aiVideoKey || "password_defense";
      const finalVideoKey = finalTopic;
      const finalVideoUrl = VIDEO_LINKS[finalVideoKey];

      return jsonResponse(
        {
          topic: finalTopic,
          risk_score: Number(parsed.risk_score) || 5,
          reply: String(parsed.reply || "Stay cautious and follow the prevention steps below."),
          preventions: Array.isArray(parsed.preventions) ? parsed.preventions : [],
          followups: Array.isArray(parsed.followups) ? parsed.followups : [],
          video_key: finalVideoKey,
          video_url: finalVideoUrl
        },
        200,
        corsHeaders
      );
    } catch (err) {
      return jsonResponse({ error: "Internal Server Error", details: err.message }, 500, corsHeaders);
    }
  }
};
