import { GoogleGenerativeAI } from '@google/generative-ai';
import { z } from 'zod';
import { env } from '../config/env';

export interface StructuredLLMRequest<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  fallback: () => T;
}

export interface StructuredLLMResult<T> {
  data: T;
  provider: 'gemini' | 'rule-based-fallback';
  latencyMs: number;
}

class LLMClient {
  private genAI: GoogleGenerativeAI | null = null;
  private lastCallAt = 0;

  private getClient(): GoogleGenerativeAI | null {
    if (!env.GEMINI_API_KEY) return null;
    if (!this.genAI) {
      this.genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
    }
    return this.genAI;
  }

  async generateStructured<T>(req: StructuredLLMRequest<T>): Promise<StructuredLLMResult<T>> {
    const start = Date.now();
    const client = this.getClient();

    // Simple rate limiter (at most 1 LLM call per 1200ms) + graceful fallback if unconfigured
    const sinceLast = Date.now() - this.lastCallAt;
    if (!client || sinceLast < 1200) {
      return {
        data: req.fallback(),
        provider: 'rule-based-fallback',
        latencyMs: Date.now() - start,
      };
    }

    try {
      this.lastCallAt = Date.now();
      const model = client.getGenerativeModel({
        model: env.GEMINI_MODEL,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const prompt = `${req.systemPrompt}\n\nRespond ONLY with valid JSON matching the requested schema.\n\n${req.userPrompt}`;
      const result = await model.generateContent(prompt);
      const rawText = result.response.text().trim();
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsedJson = JSON.parse(cleaned);
      const validated = req.schema.safeParse(parsedJson);

      if (!validated.success) {
        console.warn('[LLMClient] Structured JSON failed Zod validation, using fallback:', validated.error.flatten());
        return {
          data: req.fallback(),
          provider: 'rule-based-fallback',
          latencyMs: Date.now() - start,
        };
      }

      return {
        data: validated.data,
        provider: 'gemini',
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      console.warn('[LLMClient] Gemini request failed, using rule-based fallback:', (err as Error).message);
      return {
        data: req.fallback(),
        provider: 'rule-based-fallback',
        latencyMs: Date.now() - start,
      };
    }
  }
}

export const llmClient = new LLMClient();

