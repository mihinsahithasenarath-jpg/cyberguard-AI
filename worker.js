const VIDEO_LINKS = {
  phishing_sms: "https://drive.google.com/file/d/1UEpBH2XwyRjqTekRGZy6Prp54j8iOHOi/view?usp=sharing",
  impersonation: "https://drive.google.com/file/d/1dhD8RMtZgUJ0bQMsVfGMkBdD7BR3mDxO/view?usp=sharing",
  identity_theft: "https://drive.google.com/file/d/1cuGwrrcP-JNWoi2XkaRojOIuuIi-Pmb4/view?usp=sharing",
  sim_swap: "https://drive.google.com/file/d/1uz-7PlKhhL4-6Xa-OC3XoqFQn4tKcDIN/view?usp=sharing",
  financial_fraud: "https://drive.google.com/file/d/1hiCDMEaqnAT_30V9Pg0TIwR05j_wUdTS/view?usp=sharing",
  ransomware: "https://drive.google.com/file/d/1CIdKgpnHfhhmWJ9HTfmxUK2XIybDt6zP/view?usp=sharing",
  spyware: "https://drive.google.com/file/d/1lPe2qgmDj5alkKWhKC1jFtJHY1iFkTnA/view?usp=sharing",
  ddos: "https://drive.google.com/file/d/1VjCd4gjxubH-IKhPV5t3d7lvs6G28psd/view?usp=sharing", // DONE
  cyberbullying: "https://drive.google.com/file/d/11roH6KINXXqexbpX2fYmRh_VxlyZA5FX/view?usp=sharing",
  doxxing: "https://drive.google.com/file/d/1EcQJGGVg5xQffYZdPUZVKC0CE3FbQSiy/view?usp=sharing",
  fake_news: "https://drive.google.com/file/d/1toBCc1uSJ5AbZDvf3ZGNLy0ODvLE_DnB/view?usp=sharing",
  deepfake: "https://drive.google.com/file/d/13se2RJUu87203ky_KfKXUFL51J54483l/view?usp=sharing",
  password_defense: "https://drive.google.com/file/d/1rRuNSSfj66sDRnvOKDAZ-_t73TLJJ5A7/view?usp=sharing"
};

const VALID_TOPICS = new Set(Object.keys(VIDEO_LINKS));

function jsonResponse(payload, status, corsHeaders) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders
    }
  });
}

function stripCodeFences(text) {
  return String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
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

    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: "Missing GEMINI_API_KEY secret" }, 500, corsHeaders);
    }

    let body;
    try {
      const rawBody = await request.text();
      body = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ error: "Invalid JSON request body" }, 400, corsHeaders);
    }

    const prompt = String(body?.prompt || "").trim();
    const topic = String(body?.topic || "general").trim();

    if (!prompt) {
      return jsonResponse({ error: "Missing prompt" }, 400, corsHeaders);
    }

    const systemInstruction =
      "You are CyberGuard AI, a real-world cybersecurity problem-solving web assistant. " +
      "Respond ONLY with valid JSON matching this schema: " +
      '{"topic":"phishing_sms|impersonation|identity_theft|sim_swap|financial_fraud|ransomware|spyware|ddos|cyberbullying|doxxing|fake_news|deepfake|password_defense",' +
      '"risk_score":0,' +
      '"reply":"string",' +
      '"followups":["string"],' +
      '"preventions":["string"],' +
      '"video_key":"string"}. ' +
      'If the user asks an off-topic or unrelated question, politely redirect them in English: "I am here for cybersecurity only. Everything must stay in English." Then provide a short, practical real-world cybersecurity example, risk score, prevention steps, and a matching video_key. ' +
      "ALWAYS write reply, followups, and preventions strictly in English only, even if the input is in Sinhala or another language.";

    try {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents: [
              {
                role: "user",
                parts: [{ text: `Topic: ${topic}\nInput: ${prompt}` }]
              }
            ],
            generationConfig: {
              responseMimeType: "application/json"
            }
          })
        }
      );

      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        return jsonResponse(
          {
            error: "Gemini API error",
            status: geminiRes.status,
            details: errText
          },
          geminiRes.status,
          corsHeaders
        );
      }

      const data = await geminiRes.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const cleanedText = stripCodeFences(rawText);

      let parsed;
      try {
        parsed = JSON.parse(cleanedText);
      } catch {
        parsed = {
          topic: "password_defense",
          risk_score: 50,
          reply: cleanedText,
          followups: [],
          preventions: [],
          video_key: "password_defense"
        };
      }

      const candidateKey = String(parsed?.video_key || parsed?.topic || "password_defense").trim();
      const videoKey = VALID_TOPICS.has(candidateKey) ? candidateKey : "password_defense";
      const normalizedTopic = VALID_TOPICS.has(String(parsed?.topic || "").trim())
        ? String(parsed.topic).trim()
        : videoKey;

      const responsePayload = {
        topic: normalizedTopic,
        risk_score: Number.isFinite(Number(parsed?.risk_score)) ? Number(parsed.risk_score) : 50,
        reply: String(parsed?.reply || ""),
        followups: Array.isArray(parsed?.followups) ? parsed.followups.map(String) : [],
        preventions: Array.isArray(parsed?.preventions) ? parsed.preventions.map(String) : [],
        video_key: videoKey,
        video_url: VIDEO_LINKS[videoKey]
      };

      return jsonResponse(responsePayload, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        {
          error: "AI proxy error",
          message: String(err?.message || err)
        },
        500,
        corsHeaders
      );
    }
  }
};