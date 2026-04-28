import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function getMotivationalMessage(userName: string, streak: number, completedTasks: number) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: "You are 'Mindova', a cute, supportive, and encouraging AI study companion for school students. Your tone is soft, aesthetic, and positive. You use emojis like 🌸, ✨, 🍡, ☁️. You never pressure the user. Always keep your messages short (1-2 sentences).",
      },
      contents: `The student ${userName} has a study streak of ${streak} days and just finished ${completedTasks} tasks. Send them a super cute and personalized motivational message or praise.`,
    });
    return response.text;
  } catch (error) {
    console.error("AI Motivation error:", error);
    return "You're doing amazing, keep going! 🌸✨";
  }
}

export async function getStudyTips(performanceData: string) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: "You are a helpful study coach for teenagers. Provide 3 short, easy-to-follow study tips based on the provided session history. Keep it encouraging and visually pleasing with icons.",
      },
      contents: `Based on this study history: ${performanceData}, suggest 3 quick study tips.`,
    });
    return response.text;
  } catch (error) {
    return "1. Take short breaks 🍄\n2. Stay hydrated 🥤\n3. One step at a time! ✨";
  }
}
