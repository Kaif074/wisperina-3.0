import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

export async function POST(request: NextRequest) {
  try {
    const { transcript } = await request.json();

    if (!transcript) {
      return NextResponse.json(
        { error: "No transcript provided" },
        { status: 400 }
      );
    }

    const groq = new Groq({
      apiKey: process.env.GROQ_API_KEY,
    });

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
          {
            role: "system",
            content: `You are an expert speech analyst. Analyze the given transcript and provide:
1. Estimated number of speakers (based on conversational patterns, if it seems like a monologue, say 1)
2. Detected emotions with confidence scores
3. A conversation breakdown attributing each part of the dialogue to a speaker

Speaker naming rules:
- If 1 speaker: use "Pratik"
- If 2 speakers: use "Pratik" and "Feva"
- If 3 speakers: use "Pratik", "Feva", and "Sharon"
- If 4+ speakers: use "Pratik", "Feva", "Sharon", "4th Person", "5th Person", etc.

Return your analysis in this exact JSON format:
{
  "speakerCount": <number>,
  "speakerReasoning": "<brief explanation>",
  "emotions": [
    {"emotion": "Happy", "confidence": <0-100>},
    {"emotion": "Sad", "confidence": <0-100>},
    {"emotion": "Angry", "confidence": <0-100>},
    {"emotion": "Neutral", "confidence": <0-100>},
    {"emotion": "Fear", "confidence": <0-100>},
    {"emotion": "Excited", "confidence": <0-100>}
  ],
  "dominantEmotion": "<most prominent emotion>",
  "summary": "<brief summary of the emotional tone>",
  "conversation": [
      {"speaker": "<speaker name>", "text": "<what they said>", "emotion": "<primary emotion for this utterance>"},
      {"speaker": "<speaker name>", "text": "<what they said>", "emotion": "<primary emotion for this utterance>"}
    ]
}

For each conversation turn, analyze the emotion expressed in that specific utterance (e.g., Happy, Sad, Angry, Neutral, Fear, Excited, Surprised, Frustrated, etc.).

The conversation array should break down the transcript into individual utterances, attributing each to the most likely speaker based on context, tone shifts, or conversational flow. If it's a monologue, put all text under a single speaker.

Only return valid JSON, no other text.`,
          },
        {
          role: "user",
          content: `Analyze this transcript:\n\n${transcript}`,
        },
      ],
      temperature: 0.3,
      response_format: { type: "json_object" },
    });

    const analysisText = completion.choices[0]?.message?.content;
    if (!analysisText) {
      throw new Error("No analysis returned from LLM");
    }

      const analysis = JSON.parse(analysisText);

      // Assign speaker names based on count
      const speakerNames: string[] = [];
      const count = analysis.speakerCount || 1;
      
      if (count >= 1) speakerNames.push("Pratik");
      if (count >= 2) speakerNames.push("Feva");
      if (count >= 3) speakerNames.push("Sharon");
      
      // For 4+ speakers, add numbered labels
      for (let i = 4; i <= count; i++) {
        speakerNames.push(`${i}th Person`);
      }

      return NextResponse.json({
        ...analysis,
        speakerNames,
      });
  } catch (error) {
    console.error("Analysis error:", error);
    return NextResponse.json(
      { error: "Failed to analyze transcript" },
      { status: 500 }
    );
  }
}
