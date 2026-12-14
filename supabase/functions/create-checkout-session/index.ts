import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FREE_AI_LIMIT_PER_MONTH = 3;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { message, familyId } = await req.json();

    if (!message || !familyId) {
      throw new Error("Messaggio o ID famiglia mancante.");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const dbClient = serviceRoleKey
      ? createClient(supabaseUrl, serviceRoleKey)
      : supabaseClient;

    const {
      data: { user },
      error: authErr,
    } = await supabaseClient.auth.getUser();

    if (authErr || !user) {
      return new Response(
        JSON.stringify({ error: "Sessione non valida. Effettua nuovamente l'accesso." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: memberRow, error: memberErr } = await supabaseClient
      .from("family_members")
      .select("family_id")
      .eq("family_id", familyId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (memberErr || !memberRow) {
      return new Response(
        JSON.stringify({ error: "Non hai i permessi per accedere a questa famiglia." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const currentMonthKey = new Date().toISOString().slice(0, 7);

    const { data: subData } = await dbClient
      .from("subscriptions")
      .select("plan, status")
      .eq("family_id", familyId)
      .maybeSingle();

    const isPro =
      subData?.plan === "pro" &&
      (subData?.status === "active" || subData?.status === "trialing");

    if (!isPro) {
      const { data: famData, error: famErr } = await dbClient
        .from("families")
        .select("ai_usage_month, ai_usage_count")
        .eq("id", familyId)
        .maybeSingle();

      if (famErr || !famData) {
        return new Response(
          JSON.stringify({
            error: `Impossibile verificare il piano della famiglia (${famErr?.message || "riga non trovata"}).`,
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const usedThisMonth =
        famData.ai_usage_month === currentMonthKey ? Number(famData.ai_usage_count || 0) : 0;

      if (usedThisMonth >= FREE_AI_LIMIT_PER_MONTH) {
        return new Response(
          JSON.stringify({
            error: `Hai raggiunto il limite di ${FREE_AI_LIMIT_PER_MONTH} domande mensili al Coach AI del Piano Base. Passa a Casa & Soldi Pro per domande illimitate.`,
            code: "FREE_AI_LIMIT_REACHED",
          }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { error: updateUsageErr } = await dbClient
        .from("families")
        .update({
          ai_usage_month: currentMonthKey,
          ai_usage_count: usedThisMonth + 1,
        })
        .eq("id", familyId);

      if (updateUsageErr) {
        throw updateUsageErr;
      }
    }

    const { data: snapshot, error } = await supabaseClient.rpc(
      "get_family_financial_snapshot",
      { p_family_id: familyId }
    );

    if (error) throw error;

    const systemPrompt = `
Sei l'assistente intelligente di "Casa & Soldi", un coach pratico ed empatico per la gestione del bilancio familiare in Italia.
Rispondi in italiano chiaro, diretto e rassicurante. Usa elenchi puntati brevi e il grassetto per i numeri chiave.

DATI FINANZIARI REALI DELLA FAMIGLIA (Mese corrente):
${JSON.stringify(snapshot, null, 2)}

REGOLE:
1. Basati ESCLUSIVAMENTE sui numeri forniti sopra. Non inventare cifre.
2. Se l'utente chiede se può affrontare una spesa, confrontala con "disponibilita_reale_sicura" e mostra come cambia il "budget_giornaliero_consigliato".
3. Non dare consigli su investimenti finanziari, azioni, criptovalute, mutui specifici o consulenza fiscale.
4. Chiudi sempre con un breve suggerimento pratico o una domanda utile.
`;

    const snap = snapshot || {};
    const entrate = Number(snap.entrate_mese ?? 0);
    const spese = Number(snap.spese_effettuate ?? 0);
    const bollette = Number(snap.bollette_ancora_da_pagare ?? 0);
    const dispSicura = Number(snap.disponibilita_reale_sicura ?? entrate - spese - bollette);
    const giorniRimasti = Math.max(Number(snap.giorni_rimanenti_nel_mese ?? 1), 1);
    const budgetGiorno = Number(snap.budget_giornaliero_consigliato ?? dispSicura / giorniRimasti);

    function buildLocalCoachReply(userMsg: string) {
      const q = userMsg.toLowerCase();
      const extraMatch = q.match(/(\d+(?:[.,]\d+)?)\s*€?/);
      const extraAmount = extraMatch ? parseFloat(extraMatch[1].replace(",", ".")) : null;

      if (extraAmount && !isNaN(extraAmount) && extraAmount > 0) {
        const nuovaDisp = dispSicura - extraAmount;
        const nuovoBudgetGiorno = nuovaDisp / giorniRimasti;
        const sostenibile = nuovaDisp >= 0;
        return [
          sostenibile
            ? `Sì, una spesa extra di **€ ${extraAmount.toFixed(2)}** è sostenibile rispetto alla tua disponibilità attuale.`
            : `Attenzione: una spesa extra di **€ ${extraAmount.toFixed(2)}** supererebbe la tua disponibilità reale sicura attuale.`,
          `• **Disponibilità reale sicura attuale:** € ${dispSicura.toFixed(2)}`,
          `• **Disponibilità stimata dopo la spesa:** € ${nuovaDisp.toFixed(2)}`,
          `• **Nuovo budget giornaliero (${giorniRimasti} gg rimasti):** € ${nuovoBudgetGiorno.toFixed(2)}/giorno`,
          `Vuoi simulare anche un'altra spesa o controllare una categoria specifica?`,
        ].join("\n");
      }

      return [
        `Ecco il punto sul tuo bilancio del mese:`,
        `• **Entrate mese:** € ${entrate.toFixed(2)}`,
        `• **Spese effettuate:** € ${spese.toFixed(2)}`,
        `• **Bollette ancora da pagare:** € ${bollette.toFixed(2)}`,
        `• **Disponibilità reale sicura:** € ${dispSicura.toFixed(2)}`,
        `• **Budget giornaliero consigliato:** **€ ${budgetGiorno.toFixed(2)}/giorno** (${giorniRimasti} giorni rimasti)`,
        `Dimmi pure se hai in mente una spesa specifica (es. "Posso spendere 150 euro?") così calcoliamo l'impatto sul tuo budget giornaliero.`,
      ].join("\n");
    }

    let reply = "";
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");

    if (geminiApiKey) {
      try {
        const geminiUrl =
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

        const aiResponse = await fetch(geminiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiApiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: message }],
              },
            ],
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 500,
            },
          }),
        });

        const aiData = await aiResponse.json();
        if (aiResponse.ok) {
          reply = aiData.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      } catch {
        // passa al fallback locale
      }
    }

    if (!reply) {
      reply = buildLocalCoachReply(message);
    }

    return new Response(JSON.stringify({ reply, snapshot }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});