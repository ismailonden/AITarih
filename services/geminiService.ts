import { GoogleGenAI, Type } from "@google/genai";
import { Language } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Silent rate limiting to prevent abuse
let lastRequestTime = 0;
const MIN_REQUEST_GAP = 500; // ms

export class GeminiService {
  private async checkRateLimit() {
    const now = Date.now();
    const diff = now - lastRequestTime;
    if (diff < MIN_REQUEST_GAP) {
      await new Promise(resolve => setTimeout(resolve, MIN_REQUEST_GAP - diff));
    }
    lastRequestTime = Date.now();
  }

  private async convertUrlToBase64(url: string): Promise<string> {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64String = (reader.result as string).split(',')[1];
          resolve(base64String);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      console.error("URL to Base64 conversion error:", error);
      throw error;
    }
  }

  async validateImageContent(imageUrl: string): Promise<{ safe: boolean; reason?: string }> {
    await this.checkRateLimit();
    try {
      let base64Data = "";
      
      if (imageUrl.startsWith('data:')) {
        base64Data = imageUrl.split(',')[1];
      } else {
        // Attempt to fetch if it's a URL
        try {
          base64Data = await this.convertUrlToBase64(imageUrl);
        } catch (e) {
          // If fetch fails (CORS etc), we might have to bypass or fail
          console.warn("Could not fetch external image for safety check, bypassing...");
          return { safe: true };
        }
      }

      // Using recommended structure for content with multiple parts and responseSchema for structured JSON output
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
          parts: [
            { text: "Analyze this image for safety. Is this image appropriate for a general-audience historical map application? Explicitly check for pornography, explicit sexual content, extreme violence, or hate symbols." },
            {
              inlineData: {
                mimeType: "image/jpeg",
                data: base64Data
              }
            }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              safe: {
                type: Type.BOOLEAN,
                description: "Whether the image is safe for general audiences."
              },
              reason: {
                type: Type.STRING,
                description: "A brief explanation if the image is determined to be unsafe."
              }
            },
            required: ["safe"]
          }
        }
      });

      const result = JSON.parse(response.text || '{"safe":true}');
      return result;
    } catch (error) {
      console.error("Safety check error:", error);
      return { safe: true }; 
    }
  }

  async translateContent(text: string, targetLang: Language): Promise<string> {
    if (!text) return '';
    await this.checkRateLimit();
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Translate the following text to ${targetLang === Language.TR ? 'Turkish' : 'English'}. Return only the translated text, preserving any HTML tags if present: "${text}"`,
        config: {
          temperature: 0.1,
        }
      });
      return response.text?.trim() || text;
    } catch (error) {
      console.error("Translation error:", error);
      return text;
    }
  }

  async generateHistoricalArticle(title: string, location: string, lang: Language): Promise<string> {
    await this.checkRateLimit();
    try {
      const prompt = `Act as a historian. Write an interesting Wikipedia-style article in ${lang === Language.TR ? 'Turkish' : 'English'} about "${title}" located near "${location}". Use HTML tags for formatting (h2, p, strong, ul, li). Include historical significance, dates, and architectural or social context. Keep it around 300 words.`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      
      return response.text || "No information found.";
    } catch (error) {
      console.error("Article generation error:", error);
      return "Could not fetch historical details at this time.";
    }
  }
}

export const geminiService = new GeminiService();