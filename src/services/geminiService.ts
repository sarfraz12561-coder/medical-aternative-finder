import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

// Global cache for current session to save quota
const cache = {
  suggestions: new Map<string, string[]>(),
  spellcheck: new Map<string, SpellCheckResult>(),
  alternatives: new Map<string, MedicineInfo>()
};

export interface MedicineAlternative {
  name: string;
  formula: string;
  company: string;
  packSize: string; // e.g. "Pack of 30 Tablets"
  totalPrice: string; // e.g. "Rs. 150"
  unitPrice: string; // e.g. "Rs. 5.00 per tab"
  savingsPercentage: string; // e.g. "15% Cheaper"
  reputationScore: number; // 0-100 based on manufacturer standing
}

export interface MedicineInfo {
  originalName: string;
  originalFormula: string;
  originalPriceRange: string; // e.g. "Rs. 200 - 250"
  alternatives: MedicineAlternative[];
  disclaimer: string;
}

export async function getSuggestions(input: string): Promise<string[]> {
  const query = input.trim().toLowerCase();
  if (query.length < 2) return [];
  if (cache.suggestions.has(query)) return cache.suggestions.get(query)!;

  const prompt = `Medicine autocomplete (Pakistan). User: "${input}". 
  Suggest 5 popular names. JSON array only.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", 
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });

    const text = response.text;
    const result = text ? JSON.parse(text) : [];
    cache.suggestions.set(query, result);
    return result;
  } catch (error) {
    console.warn("Autocomplete error (quota/network):", error);
    return [];
  }
}

export interface SpellCheckResult {
  isCorrect: boolean;
  suggestions?: string[];
}

export async function checkSpelling(input: string): Promise<SpellCheckResult> {
  const query = input.trim().toLowerCase();
  if (cache.spellcheck.has(query)) return cache.spellcheck.get(query)!;

  const prompt = `Medicine spellcheck (Pakistan): "${input}". 
  Offer 2 corrections if misspelled. JSON ONLY.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isCorrect: { type: Type.BOOLEAN },
            suggestions: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING }
            }
          },
          required: ["isCorrect"]
        }
      }
    });

    const text = response.text;
    const result = text ? JSON.parse(text) : { isCorrect: true };
    cache.spellcheck.set(query, result);
    return result;
  } catch (error) {
    console.warn("Spellcheck error (quota/network):", error);
    return { isCorrect: true };
  }
}

export async function findAlternatives(medicineName: string): Promise<MedicineInfo> {
  const query = medicineName.trim().toLowerCase();
  if (cache.alternatives.has(query)) return cache.alternatives.get(query)!;

  const prompt = `Medicine Analyst (Pakistan). Find alternatives for: "${medicineName}".
  1. Formula & Market Price (e.g. "Rs. 150 per strip of 10").
  2. 4 high-quality brands from reputable makers (GSK, Abbott, Searle, Getz, etc.) with SAME formula.
  3. Columns: Name, Formula, Company, Pack Details, Med Type (Tablet/Capsule/etc), Total Price, Unit Price, Savings %, Rank (80-100).
  4. Short Safety Disclaimer.
  JSON format. Accurate PKR estimates for Now. Fast response.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          originalName: { type: Type.STRING },
          originalFormula: { type: Type.STRING },
          originalPriceRange: { type: Type.STRING },
          alternatives: {
            type: Type.ARRAY,
            minItems: 3,
            maxItems: 4,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                formula: { type: Type.STRING },
                company: { type: Type.STRING },
                packSize: { type: Type.STRING },
                totalPrice: { type: Type.STRING },
                unitPrice: { type: Type.STRING },
                savingsPercentage: { type: Type.STRING },
                reputationScore: { type: Type.NUMBER }
              },
              required: ["name", "formula", "company", "packSize", "totalPrice", "unitPrice", "savingsPercentage", "reputationScore"]
            }
          },
          disclaimer: { type: Type.STRING }
        },
        required: ["originalName", "originalFormula", "originalPriceRange", "alternatives", "disclaimer"]
      }
    }
  });

  try {
    const text = response.text;
    if (!text) throw new Error("No response from AI");
    const result = JSON.parse(text);
    cache.alternatives.set(query, result);
    return result;
  } catch (error) {
    console.error("Failed to parse AI response:", error);
    throw new Error("Could not find alternatives for this medicine. Please check the name and try again.");
  }
}

