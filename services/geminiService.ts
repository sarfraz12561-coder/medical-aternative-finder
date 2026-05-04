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
}

export interface MedicineInfo {
  originalName: string;
  originalFormula: string;
  originalPriceRange: string; // e.g. "Rs. 200 - 250"
  alternatives: MedicineAlternative[];
  disclaimer: string;
}

export async function findAlternatives(medicineName: string): Promise<MedicineInfo> {
  const prompt = `You are a professional medical pharmacology assistant specializing in the Pakistani pharmaceutical market. 
  The user wants to find generic alternatives for: "${medicineName}".
  
  Instructions:
  1. Identify the formula (active ingredients) of the input medicine.
  2. Find the current market price range for "${medicineName}" in Pakistan (PKR).
  3. Find exactly 4-5 high-quality, viable products (generic or alternative brands available in Pakistan) with the SAME formula.
  4. CRITICAL: prioritize reputable and well-known pharmaceutical manufacturers in Pakistan (e.g., GSK, Abbott, Getz, Searle, Hilton, Martin Dow, etc.) to ensure medical effectiveness.
  5. For each alternative, provide: 
     - Name, Formula, Company.
     - Pack size (e.g., "30 Tablets").
     - Total Price in PKR (e.g., "Rs. 120").
     - Unit Price in PKR (e.g., "Rs. 4.00 per tab").
     - Savings percentage compared to the average price of the searched medicine "${medicineName}" (e.g., "20% Saved").
  6. Include a disclaimer: "We are not doctors. This app provides information for educational purposes only. If you need to change your medication, you MUST consult a professional doctor before making any changes. Quality of medicine is monitored by DRAP (Drug Regulatory Authority of Pakistan), but professional consultation is mandatory."

  IMPORTANT: Return the response in strict JSON format. Use Pakistani Rupees (RS/PKR). Use realistic estimated current prices for the Pakistani market.`;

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
            minItems: 4,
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
                savingsPercentage: { type: Type.STRING }
              },
              required: ["name", "formula", "company", "packSize", "totalPrice", "unitPrice", "savingsPercentage"]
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
    return JSON.parse(text);
  } catch (error) {
    console.error("Failed to parse AI response:", error);
    throw new Error("Could not find alternatives for this medicine. Please check the name and try again.");
  }
}
