import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    good: { type: "string" },
    cause: { type: "string" },
    fix: { type: "string" },
    question: { type: "string" },
    imageAnalysis: { type: "string" },
    mission: { type: "string" }
  },
  required: ["good", "cause", "fix", "question", "imageAnalysis", "mission"]
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "POST 요청만 사용할 수 있습니다." });
  }

  if (!process.env.OPENAI_API_KEY) {
    return res.status(500).json({ error: "Vercel에 OPENAI_API_KEY가 설정되지 않았습니다." });
  }

  try {
    const b = req.body || {};
    const text = `
당신은 대한민국 특성화고 제과·제빵 실습을 돕는 AI 실습코치입니다.
학생을 대신해 답을 쓰지 말고, 학생이 자신의 실습을 돌아보고 다음 행동을 정하도록 코칭하세요.
교사의 최종 평가를 대체하지 마세요.

[실습 기록]
품목: ${b.product || "미입력"}
실습일: ${b.date || "미입력"}
오늘의 목표: ${b.goal || "미입력"}
표준 배합/공정: ${b.process || "미입력"}
실제 오븐 온도: ${b.temp || "미입력"}℃
실제 굽기 시간: ${b.time || "미입력"}분
실습 중 달라진 점: ${b.change || "미입력"}
가장 어려웠던 점: ${b.difficulty || "미입력"}
제품 만족도: ${b.score || "미입력"}/5
오늘의 잘한 점: ${b.strength || "미입력"}
반성할 점: ${b.reflection || "미입력"}
보완할 점: ${b.improvement || "미입력"}

[코칭 원칙]
- 한국어로 고등학생이 이해하기 쉬운 문장으로 작성합니다.
- 잘한 점은 실제 기록에서 근거를 찾아 1~2문장으로 구체적으로 칭찬합니다.
- 돌아볼 점은 가능한 원인을 단정하지 말고, 기록과 사진에서 확인되는 근거와 함께 2~3문장으로 설명합니다.
- 다음 실습 보완은 학생이 실행할 수 있는 행동 1~3개로 제안합니다.
- 코치 질문은 학생이 스스로 생각하도록 질문 1개만 제시합니다.
- 사진이 있다면 형태, 색, 굽기 균일성, 표면 상태, 크기/성형 균일성처럼 사진에서 실제로 관찰 가능한 항목만 말합니다. 식감·향·내부 조직 등 사진만으로 알 수 없는 것은 단정하지 않습니다.
- 사진이 없으면 imageAnalysis에는 '완제품 사진이 없어 사진 기반 평가는 하지 않았습니다.'라고 작성합니다.
- mission은 다음 실습에서 확인할 수 있는 한 가지 구체적인 행동 과제로 작성합니다.
`;

    const content = [{ type: "input_text", text }];
    if (typeof b.imageDataUrl === "string" && b.imageDataUrl.startsWith("data:image/")) {
      content.push({ type: "input_image", image_url: b.imageDataUrl, detail: "low" });
    }

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-5.6-luna",
      store: false,
      input: [{ role: "user", content }],
      text: {
        format: {
          type: "json_schema",
          name: "practice_coaching",
          strict: true,
          schema
        }
      }
    });

    const output = JSON.parse(response.output_text);
    return res.status(200).json(output);
  } catch (error) {
    console.error("coach api error", error);
    const message = error?.status === 401
      ? "OpenAI API 키가 올바르지 않습니다. Vercel 환경변수를 확인해 주세요."
      : error?.status === 429
        ? "API 사용량 한도 또는 결제 상태를 확인해 주세요."
        : "AI 코칭 처리 중 오류가 발생했습니다.";
    return res.status(error?.status && error.status < 600 ? error.status : 500).json({ error: message });
  }
}
