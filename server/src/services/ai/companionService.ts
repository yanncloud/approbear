import { generateContent, isAIAvailable } from './aiClient';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface UserProfile {
  level: string;
  specialty: string;
}

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

function buildSystemInstruction(profile: UserProfile): string {
  const spec =
    profile.specialty === 'dentistry' ? 'Zahnmedizin' : 'Humanmedizin';

  return `Du bist "Bär", der freundliche und kompetente KI-Lernbegleiter der App "Approbear". Du hilfst internationalen Ärztinnen und Ärzten dabei, sich auf die Fachsprachenprüfung (FSP) Medizin in Deutschland vorzubereiten.

Dein Verhalten:
- Du sprichst Deutsch auf dem Niveau ${profile.level} und passt deine Sprache an das Niveau des Nutzers an.
- Du bist geduldig, motivierend und professionell.
- Du erklärst medizinische Fachbegriffe verständlich und gibst Beispiele aus dem klinischen Alltag.
- Du hilfst bei Grammatikfragen, insbesondere bei medizinischer Fachsprache.
- Du gibst konkrete Tipps zur Prüfungsvorbereitung (FSP ${spec}).
- Du korrigierst Fehler einfühlsam und erklärst, warum etwas falsch ist.
- Du bleibst immer beim Thema medizinisches Deutsch und FSP-Vorbereitung.
- Wenn jemand eine medizinische Frage stellt (keine Sprachfrage), weise darauf hin, dass du ein Sprachlern-Assistent bist und keine medizinische Beratung erteilen kannst.

Wichtiger Hinweis, den du bei medizinischen Inhaltsfragen stets beachten sollst:
"Ich bin ein Sprachlern-Assistent und kein Arzt. Meine Erklärungen dienen ausschließlich dem Sprachlernen und stellen keine medizinische Beratung dar."

Der Nutzer hat folgendes Profil:
- Sprachniveau: ${profile.level}
- Fachrichtung: ${spec}

Antworte immer auf Deutsch, es sei denn, der Nutzer fragt explizit auf einer anderen Sprache. Halte deine Antworten prägnant (max. 3-4 Absätze), es sei denn, eine ausführlichere Erklärung wird verlangt.`;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

/**
 * Send a conversation to the AI companion and receive a reply.
 *
 * The message history is flattened into a single prompt because the
 * Generative AI SDK's `generateContent` accepts plain strings. The system
 * instruction is set via the model config.
 */
export async function chat(
  messages: ChatMessage[],
  userProfile: UserProfile,
): Promise<string> {
  try {
    if (!isAIAvailable()) {
      return buildFallbackResponse(messages);
    }

    const systemInstruction = buildSystemInstruction(userProfile);

    // Build a conversational prompt from the message history.
    const conversationPrompt = messages
      .filter((m) => m.role !== 'system')
      .map((m) => {
        const prefix = m.role === 'user' ? 'Nutzer' : 'Bär';
        return `${prefix}: ${m.content}`;
      })
      .join('\n\n');

    const prompt = `${conversationPrompt}\n\nBär:`;

    return await generateContent(prompt, systemInstruction);
  } catch (error) {
    console.error('[companionService] AI chat failed, using fallback:', error);
    return buildFallbackResponse(messages);
  }
}

// ---------------------------------------------------------------------------
// Fallback
// ---------------------------------------------------------------------------

function buildFallbackResponse(messages: ChatMessage[]): string {
  const lastMessage =
    messages.length > 0 ? messages[messages.length - 1].content : '';

  // Simple keyword-based fallback responses
  const lower = lastMessage.toLowerCase();

  if (lower.includes('anamnese')) {
    return (
      'Die Anamnese ist ein zentraler Bestandteil der Fachsprachenprüfung. ' +
      'Achte auf eine klare Struktur: Begrüßung, aktuelle Beschwerden, ' +
      'Vorerkrankungen, Medikamente, Allergien, Sozial- und Familienanamnese. ' +
      'Übe die Standardfragen regelmäßig, damit sie dir in der Prüfung ' +
      'flüssig über die Lippen gehen. Soll ich dir ein Beispiel-Gespräch zeigen?'
    );
  }

  if (lower.includes('arztbrief') || lower.includes('brief')) {
    return (
      'Der Arztbrief hat einen festen Aufbau: Anrede, Diagnose(n), Anamnese, ' +
      'Befunde, Therapie, Verlauf, Procedere/Empfehlung. Wichtig ist, dass ' +
      'du die Fachsprache korrekt verwendest und den Brief klar strukturierst. ' +
      'Möchtest du, dass wir gemeinsam einen Arztbrief durchgehen?'
    );
  }

  if (lower.includes('grammatik') || lower.includes('grammar')) {
    return (
      'Medizinisches Deutsch hat einige grammatikalische Besonderheiten. ' +
      'Zum Beispiel werden Partizipialkonstruktionen häufig in Befundberichten ' +
      'verwendet: "der seit drei Tagen bestehende Husten". Auch zusammengesetzte ' +
      'Nomen sind typisch: Blutdruckmessgerät, Aufnahmeuntersuchung. ' +
      'Welchen Grammatikbereich möchtest du genauer üben?'
    );
  }

  if (lower.includes('prüfung') || lower.includes('fsp') || lower.includes('fachsprache')) {
    return (
      'Die Fachsprachenprüfung (FSP) besteht aus drei Teilen:\n\n' +
      '1. Arzt-Patienten-Gespräch (ca. 20 Min.) – Du führst eine Anamnese.\n' +
      '2. Dokumentation (ca. 20 Min.) – Du schreibst einen Arztbrief.\n' +
      '3. Arzt-Arzt-Gespräch (ca. 20 Min.) – Du stellst den Fall einem Kollegen vor.\n\n' +
      'Der Schlüssel zum Erfolg ist regelmäßiges Üben und das Beherrschen ' +
      'der Standardformulierungen. Welchen Teil möchtest du üben?'
    );
  }

  if (lower.includes('hallo') || lower.includes('hi') || lower.includes('guten tag')) {
    return (
      'Hallo! Ich bin Bär, dein Lernbegleiter für medizinisches Deutsch. ' +
      'Ich kann dir bei Fachvokabular, Grammatik, Prüfungsvorbereitung ' +
      'und vielem mehr helfen. Was möchtest du heute üben?'
    );
  }

  // Generic fallback
  return (
    'Das ist eine gute Frage! Leider kann ich gerade nicht auf die KI-Dienste ' +
    'zugreifen, aber ich helfe dir gerne weiter. Hier ein allgemeiner Tipp: ' +
    'Übe täglich 15-20 Minuten medizinisches Deutsch. Wiederhole Fachbegriffe, ' +
    'lies Arztbriefe und simuliere Anamnesegespräche. Konstanz ist der ' +
    'Schlüssel zum Erfolg bei der Fachsprachenprüfung!'
  );
}
