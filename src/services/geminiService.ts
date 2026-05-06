import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface MedicineAlternative {
  name: string;
  formula: string;
  company: string;
  packSize: string; // e.g. "Pack of 30 Tablets"
  totalPrice: string; // e.g. "Rs. 150"
  unitPrice: string; // e.g. "Rs. 5.00 per tab"
  savingsPercentage: string; // e.g. "15% Cheaper"
  reputationScore: number; // 0-100 based on manufacturer standing
  numericPricePerUnit: number; // For sorting
}

export interface MedicineInfo {
  originalName: string;
  originalFormula: string;
  originalPriceRange: string; // e.g. "Rs. 200 - 250"
  alternatives: MedicineAlternative[];
  disclaimer: string;
  wasSpellingCorrected: boolean;
  correctedName?: string;
}

export async function findAlternatives(medicineName: string): Promise<MedicineInfo> {
  const prompt = `Medicine Analyst (Pakistan). Find alternatives for: "${medicineName}".
  
  CRITICAL: If the user inputted medicine name "${medicineName}" has a spelling mistake (e.g. "Panadol" vs "Panadool"), you MUST identify the correct spelling used in Pakistan.
  
  In your response:
  1. The "originalName" field MUST contain the CORRECTED name (e.g., "PANADOL"), not the user's input.
  2. The "wasSpellingCorrected" field must be true if you fixed a mistake.
  3. The "correctedName" field should hold that same corrected name.
  4. All research data (alternatives, prices) must be based on this CORRECTED name.
  
  Data Requirements:
  1. Primary Medicine: Normalized brand name, standard generic formula, and current market price range in Pakistan.
  2. Alternatives: 4-5 high-quality PKR brands with the EXACT same formula from reputable makers (GSK, Abbott, Searle, Getz, Sandoz, M&P, Bosch).
  3. Fields: Name, Formula, Company, Pack Details, Total Price, Unit Price, Savings %, Reputation Rank (0-100), and numericPricePerUnit.
  4. Accuracy: Use realistic current PKR values.
  5. Response must be JSON.`;

  try {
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
            wasSpellingCorrected: { type: Type.BOOLEAN },
            correctedName: { type: Type.STRING },
            alternatives: {
              type: Type.ARRAY,
              minItems: 3,
              maxItems: 5,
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
                  reputationScore: { type: Type.NUMBER },
                  numericPricePerUnit: { type: Type.NUMBER }
                },
                required: ["name", "formula", "company", "packSize", "totalPrice", "unitPrice", "savingsPercentage", "reputationScore", "numericPricePerUnit"]
              }
            },
            disclaimer: { type: Type.STRING }
          },
          required: ["originalName", "originalFormula", "originalPriceRange", "alternatives", "disclaimer", "wasSpellingCorrected"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response");
    return JSON.parse(text);
  } catch (error: any) {
    console.error("Search error log:", error);
    // User requested specific error message for all search failures
    throw new Error("The system is overloaded. Please try again after some time.");
  }
}

