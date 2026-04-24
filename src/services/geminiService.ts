/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from "@google/genai";
import { MemoryAid, Verse } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function getVerseMemoryAid(verse: Verse): Promise<MemoryAid> {
  const prompt = `Atue como um especialista em mnemônica e memorização bíblica. 
    Para o versículo: "${verse.reference} - ${verse.text}", crie recursos para facilitar a memorização.
    - story: Uma pequena história criativa ou associação mental que conecte as palavras do versículo.
    - visualization: Uma descrição detalhada de uma cena visual que represente o significado do versículo.
    - context: Uma explicação simples do significado prático/contexto histórico.
    Responda em JSON.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          story: { type: Type.STRING },
          visualization: { type: Type.STRING },
          context: { type: Type.STRING }
        },
        required: ["story", "visualization", "context"]
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini");
  return JSON.parse(text) as MemoryAid;
}

export async function suggestVerses(theme?: string): Promise<Verse[]> {
  const prompt = theme 
    ? `Sugira 5 versículos bíblicos marcantes sobre o tema: "${theme}".`
    : `Sugira 5 versículos bíblicos fundamentais para memorização.`;
  
  const finalPrompt = `${prompt} 
    Retorne uma lista JSON com os campos: id, reference, text, category.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: finalPrompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            reference: { type: Type.STRING },
            text: { type: Type.STRING },
            category: { type: Type.STRING }
          },
          required: ["id", "reference", "text"]
        }
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini");
  return JSON.parse(text) as Verse[];
}

export async function getRelatedVerses(verse: Verse): Promise<Verse[]> {
  const prompt = `Com base no versículo bíblico "${verse.reference} - ${verse.text}", sugira 3 outros versículos relacionados que aprofundem o mesmo tema ou tragam uma perspectiva complementar.
    Retorne uma lista JSON com os campos: id, reference, text, category.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            reference: { type: Type.STRING },
            text: { type: Type.STRING },
            category: { type: Type.STRING }
          },
          required: ["id", "reference", "text"]
        }
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini");
  return JSON.parse(text) as Verse[];
}

export async function generateQuizOptions(verse: Verse): Promise<string[]> {
  const prompt = `Gere 3 opções de versículos bíblicos falsos ou distorcidos que sejam plausíveis e semelhantes ao versículo real: "${verse.text}". 
    O objetivo é criar um desafio de múltipla escolha. 
    Retorne apenas uma lista JSON de strings com as 3 opções erradas.`;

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
  if (!text) throw new Error("No response from Gemini");
  return JSON.parse(text) as string[];
}

export async function generateVerseImage(verse: Verse, aid: MemoryAid): Promise<string> {
  const prompt = `Gere uma imagem artística, sagrada e inspiradora para o versículo bíblico: "${verse.reference}". 
    A imagem deve representar visualmente esta cena: ${aid.visualization}. 
    Estilo: Pintura clássica épica com iluminação divina, foco em simbolismo espiritual. No text or labels in image.`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: [{ text: prompt }],
    config: {
      imageConfig: {
        aspectRatio: "16:9"
      }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }

  throw new Error("Nenhuma imagem gerada pela IA");
}
