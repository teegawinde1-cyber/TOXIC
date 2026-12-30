# TOXIC

Application web en français pour analyser une capture de conversation WhatsApp ou SMS et proposer trois réponses adaptées.

## Technologies
- React 19 + TypeScript + Vite
- Express
- Google Gemini côté serveur
- Tailwind CSS

## Lancer en local
Prérequis : Node.js 20 ou supérieur.
1. Installer les dépendances : `npm install`
2. Copier `.env.example` vers `.env` et renseigner `GEMINI_API_KEY`.
3. Démarrer : `npm run dev`
4. Ouvrir `http://localhost:3000`.

## Confidentialité
Les captures sont envoyées au serveur pour analyse et ne sont pas enregistrées par l'application. Ne partagez pas de capture contenant des données sensibles sans les masquer au préalable. La clé Gemini doit rester côté serveur.

## Supabase
Aucune conversation n'est enregistrée dans Supabase à ce stade. Une future fonctionnalité nécessitera une décision explicite.
