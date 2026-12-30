import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
app.use(express.json({ limit: '15mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: { headers: { 'User-Agent': 'toxic-app' } },
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { imageBase64, mimeType, relationContext, objective, userExtraContext, isDemo } = req.body;
    const suppliedTranscription = Array.isArray(req.body.transcription)
      ? req.body.transcription
          .filter((message: any) => message && (message.sender === 'interlocuteur' || message.sender === 'moi') && typeof message.text === 'string')
          .slice(0, 300)
          .map((message: any) => ({ sender: message.sender, text: message.text.trim().slice(0, 5000) }))
          .filter((message: any) => message.text.length > 0)
      : [];
    const hasConfirmedTranscription = suppliedTranscription.length > 0;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Clé API Gemini manquante. Veuillez configurer GEMINI_API_KEY dans les secrets du serveur.' });
    }

    let imagePart = null;
    if (!isDemo && imageBase64 && !hasConfirmedTranscription) {
      const validMimeTypes = ['image/png', 'image/jpeg', 'image/webp'];
      const cleanMime = mimeType || 'image/jpeg';
      if (!validMimeTypes.includes(cleanMime)) return res.status(400).json({ error: "Format d'image non supporté. Utilisez PNG, JPEG ou WebP." });
      imagePart = { inlineData: { mimeType: cleanMime, data: imageBase64.replace(/^data:image\/[a-z]+;base64,/, '') } };
    }

    const systemInstruction = `Tu es TOXIC, un assistant de communication bienveillant, neutre et respectueux pour les messages WhatsApp et SMS.
Analyse objectivement les faits visibles sans inventer les intentions cachées. Distingue les faits des interprétations possibles. Si l'image est illisible ou incomplète, signale-le. Fournis une transcription des messages visibles et exactement 3 propositions de réponses distinctes en français. Désigne la meilleure proposition et explique brièvement pourquoi.`;

    const confirmedConversation = hasConfirmedTranscription
      ? `\n\nTRANSCRIPTION VALIDÉE PAR L'UTILISATEUR (source principale, ne pas la remplacer ni inventer de messages) :\n${JSON.stringify(suppliedTranscription)}`
      : '';
    const promptText = `Contexte de relation : ${relationContext || 'Non précisé'}
Objectif : ${objective || 'Répondre de manière adaptée'}
Précisions : ${userExtraContext || 'Aucune'}${confirmedConversation}

Analyse la conversation et renvoie un JSON :
- transcription : liste de {sender ('interlocuteur' ou 'moi'), text}
- isComplete : boolean
- unreadableReason : string ou null
- summary : {tone, keyPoints (liste), ambiguities}
- suggestions : exactement 3 objets {id, title, tone, text, recommended (un seul true), explanation}`;

    const parts: any[] = [];
    if (imagePart) parts.push(imagePart);
    parts.push({ text: isDemo ? '[Mode démonstration - conversation fictive]\n' + promptText : promptText });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcription: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { sender: { type: Type.STRING }, text: { type: Type.STRING } }, required: ['sender', 'text'] } },
            isComplete: { type: Type.BOOLEAN },
            unreadableReason: { type: Type.STRING, nullable: true },
            summary: { type: Type.OBJECT, properties: { tone: { type: Type.STRING }, keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } }, ambiguities: { type: Type.STRING } }, required: ['tone', 'keyPoints', 'ambiguities'] },
            suggestions: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { id: { type: Type.STRING }, title: { type: Type.STRING }, tone: { type: Type.STRING }, text: { type: Type.STRING }, recommended: { type: Type.BOOLEAN }, explanation: { type: Type.STRING } }, required: ['id', 'title', 'tone', 'text', 'recommended', 'explanation'] } },
          },
          required: ['transcription', 'isComplete', 'summary', 'suggestions'],
        },
      },
    });
    res.json(JSON.parse(response.text || '{}'));
  } catch (error: any) {
    console.error('Erreur lors de l’analyse Gemini:', error);
    res.status(500).json({ error: error.message || "Erreur interne lors du traitement par l'IA." });
  }
});

const isProduction = process.env.NODE_ENV === 'production';
if (!isProduction) {
  const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  const distPath = path.resolve(__dirname, 'dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
}
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`TOXIC server running on http://localhost:${port}`));
