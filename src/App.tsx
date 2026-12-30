import React, { useRef, useState } from 'react';
import { Upload, MessageSquare, ShieldCheck, Sparkles, Copy, RefreshCw } from 'lucide-react';

type Message = { sender: 'interlocuteur' | 'moi'; text: string };
type Suggestion = { id: string; title: string; tone: string; text: string; recommended: boolean; explanation: string };
type Analysis = { transcription: Message[]; summary: { tone: string; keyPoints: string[]; ambiguities: string }; suggestions: Suggestion[]; isComplete: boolean; unreadableReason?: string | null };

export default function App() {
  const input = useRef<HTMLInputElement>(null);
  const [imageBase64, setImageBase64] = useState('');
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [transcription, setTranscription] = useState<Message[]>([]);
  const [relationContext, setRelationContext] = useState('Amicale');
  const [objective, setObjective] = useState('Clarifier');
  const [userExtraContext, setUserExtraContext] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const selectImage = (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setError('Format accepté : PNG, JPEG ou WebP.');
    if (file.size > 10 * 1024 * 1024) return setError('La capture doit faire moins de 10 Mo.');
    setError('');
    setMimeType(file.type);
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || '');
      setImageBase64(value);
      setAnalysis(null);
      setTranscription([]);
    };
    reader.readAsDataURL(file);
  };

  const run = async (demo = false) => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mimeType, isDemo: demo, relationContext, objective, userExtraContext, transcription: demo ? [{sender:'interlocuteur',text:'Salut ! Tu es disponible ce soir pour discuter ?'},{sender:'moi',text:'Oui, de quoi veux-tu parler ?'}] : transcription })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Une erreur est survenue.');
      setAnalysis(data); setTranscription(data.transcription || []);
    } catch (e) { setError(e instanceof Error ? e.message : 'Erreur de communication avec le serveur.'); }
    finally { setLoading(false); }
  };

  const reset = () => { setImageBase64(''); setTranscription([]); setAnalysis(null); setError(''); setUserExtraContext(''); if (input.current) input.current.value = ''; };

  return <div className="min-h-screen bg-slate-50 text-slate-800">
    <header className="bg-white border-b px-4 py-4 flex items-center justify-between">
      <div className="flex items-center gap-3"><div className="bg-emerald-800 text-white rounded-xl p-2"><MessageSquare /></div><div><h1 className="font-bold text-xl">TOXIC</h1><p className="text-xs text-slate-500">Assistant WhatsApp & SMS</p></div></div>
      <span className="text-xs text-emerald-800 flex items-center gap-1"><ShieldCheck size={16}/> Sans stockage</span>
    </header>
    <main className="max-w-3xl mx-auto p-4 sm:p-8 space-y-6">
      <section className="text-center space-y-2"><h2 className="text-2xl font-bold">Trouvez la bonne réponse</h2><p className="text-slate-600">Importez une capture, vérifiez les messages et obtenez trois propositions adaptées.</p></section>
      <section className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm">Pensez à masquer les noms, numéros et informations sensibles avant d'importer une capture.</section>
      <section className="bg-white rounded-2xl border p-5 space-y-4">
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>selectImage(e.target.files?.[0])} className="block w-full text-sm"/>
        <button onClick={()=>input.current?.click()} className="hidden"><Upload/></button>
        <button onClick={()=>run(true)} disabled={loading} className="rounded-xl border px-4 py-2 text-emerald-800 flex items-center gap-2"><Sparkles size={16}/> Essayer une conversation exemple</button>
        {imageBase64 && <p className="text-xs text-emerald-700">Capture chargée. Vous pouvez lancer l'analyse.</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </section>
      {transcription.length>0 && <section className="bg-white border rounded-2xl p-5 space-y-3"><h3 className="font-semibold">Vérifiez la transcription</h3>{transcription.map((m,i)=><div key={i} className="space-y-1"><select value={m.sender} onChange={e=>setTranscription(old=>old.map((x,j)=>j===i?{...x,sender:e.target.value as Message['sender']}:x))} className="border rounded p-1 text-sm"><option value="interlocuteur">Interlocuteur</option><option value="moi">Moi</option></select><textarea value={m.text} onChange={e=>setTranscription(old=>old.map((x,j)=>j===i?{...x,text:e.target.value}:x))} className="w-full border rounded-lg p-2 text-sm" rows={2}/></div>)}</section>}
      <section className="bg-white border rounded-2xl p-5 space-y-4"><h3 className="font-semibold">Contexte et objectif</h3><label className="block text-sm">Relation<select value={relationContext} onChange={e=>setRelationContext(e.target.value)} className="block w-full border rounded-lg p-2 mt-1"><option>Amicale</option><option>Amoureuse</option><option>Professionnelle</option><option>Familiale</option><option>Autre</option></select></label><label className="block text-sm">Objectif<select value={objective} onChange={e=>setObjective(e.target.value)} className="block w-full border rounded-lg p-2 mt-1"><option>Clarifier</option><option>Relancer</option><option>Apaiser une tension</option><option>Poser une limite</option></select></label><label className="block text-sm">Précisions<textarea value={userExtraContext} onChange={e=>setUserExtraContext(e.target.value)} rows={2} className="block w-full border rounded-lg p-2 mt-1" placeholder="Ajoutez un peu de contexte si nécessaire."/></label><button onClick={()=>run(false)} disabled={loading || (!imageBase64 && transcription.length===0)} className="bg-emerald-800 text-white rounded-xl px-5 py-3 font-medium disabled:opacity-50">{loading?'Analyse en cours…':'Analyser la conversation'}</button></section>
      {analysis && <section className="space-y-4"><div className="bg-white border rounded-2xl p-5"><h3 className="font-semibold mb-2">Résumé</h3><p className="text-sm">{analysis.summary?.tone}</p><ul className="list-disc pl-5 text-sm mt-2">{analysis.summary?.keyPoints?.map((x,i)=><li key={i}>{x}</li>)}</ul><p className="text-sm mt-2 text-slate-600">{analysis.summary?.ambiguities}</p></div><h3 className="font-bold text-lg">3 réponses proposées</h3>{analysis.suggestions?.map(s=><article key={s.id} className="bg-white border rounded-2xl p-5 space-y-2"><div className="flex justify-between gap-2"><h4 className="font-semibold">{s.title}</h4>{s.recommended&&<span className="text-xs bg-emerald-100 text-emerald-800 rounded-full px-2 py-1">Recommandée</span>}</div><p className="text-xs text-slate-500">{s.tone}</p><p>{s.text}</p><p className="text-sm text-slate-600">{s.explanation}</p><button onClick={()=>navigator.clipboard.writeText(s.text)} className="text-sm text-emerald-800 flex gap-2 items-center"><Copy size={15}/> Copier</button></article>)}</section>}
      <button onClick={reset} className="text-sm text-slate-500 flex gap-2 items-center"><RefreshCw size={14}/> Recommencer</button>
    </main>
  </div>;
}
