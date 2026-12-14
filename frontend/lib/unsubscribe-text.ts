// The words on the page the "Don't send me review requests" link opens, in the languages the review emails ship in.

export const UNSUBSCRIBE_EN = {
  expired_title: "This link has expired",
  expired_body: "We couldn't find your review request.",
  ask_title: "Stop review requests?",
  ask_body: "We'll stop asking you to review your orders from this store. Other emails, such as order updates, aren't affected.",
  button: "Stop review requests",
  done_title: "You're unsubscribed",
  done_body: "You won't get review requests from this store anymore.",
};

export type UnsubscribeText = typeof UNSUBSCRIBE_EN;

export const UNSUBSCRIBE_TEXT: Record<string, UnsubscribeText> = {
  en: UNSUBSCRIBE_EN,
  es: {
    expired_title: "Este enlace ha caducado",
    expired_body: "No encontramos tu solicitud de opinión.",
    ask_title: "¿Dejar de recibir solicitudes de opiniones?",
    ask_body: "Dejaremos de pedirte que opines sobre tus pedidos de esta tienda. Los demás correos, como las novedades de tus pedidos, no cambian.",
    button: "Dejar de recibir solicitudes",
    done_title: "Ya no recibirás solicitudes",
    done_body: "No te enviaremos más solicitudes de opiniones de esta tienda.",
  },
  fr: {
    expired_title: "Ce lien a expiré",
    expired_body: "Nous n'avons pas trouvé votre demande d'avis.",
    ask_title: "Ne plus recevoir de demandes d'avis ?",
    ask_body: "Nous ne vous demanderons plus de donner votre avis sur vos commandes dans cette boutique. Les autres e-mails, comme le suivi de vos commandes, ne changent pas.",
    button: "Ne plus recevoir de demandes",
    done_title: "Vous êtes désinscrit",
    done_body: "Vous ne recevrez plus de demandes d'avis de cette boutique.",
  },
  de: {
    expired_title: "Dieser Link ist abgelaufen",
    expired_body: "Wir konnten deine Bewertungsanfrage nicht finden.",
    ask_title: "Keine Bewertungsanfragen mehr?",
    ask_body: "Wir bitten dich nicht mehr, deine Bestellungen in diesem Shop zu bewerten. Andere E-Mails, etwa zum Stand deiner Bestellungen, sind davon nicht betroffen.",
    button: "Keine Anfragen mehr",
    done_title: "Du bist abgemeldet",
    done_body: "Du erhältst keine Bewertungsanfragen mehr von diesem Shop.",
  },
  it: {
    expired_title: "Questo link è scaduto",
    expired_body: "Non abbiamo trovato la tua richiesta di recensione.",
    ask_title: "Non ricevere più richieste di recensione?",
    ask_body: "Non ti chiederemo più di recensire i tuoi ordini in questo negozio. Le altre email, come gli aggiornamenti sugli ordini, non cambiano.",
    button: "Non ricevere più richieste",
    done_title: "Iscrizione annullata",
    done_body: "Non riceverai più richieste di recensione da questo negozio.",
  },
  pt: {
    expired_title: "Este link expirou",
    expired_body: "Não encontramos seu pedido de avaliação.",
    ask_title: "Parar de receber pedidos de avaliação?",
    ask_body: "Vamos parar de pedir que você avalie seus pedidos desta loja. Os outros e-mails, como as atualizações dos pedidos, continuam iguais.",
    button: "Parar de receber pedidos",
    done_title: "Inscrição cancelada",
    done_body: "Você não vai mais receber pedidos de avaliação desta loja.",
  },
  nl: {
    expired_title: "Deze link is verlopen",
    expired_body: "We konden je beoordelingsverzoek niet vinden.",
    ask_title: "Geen beoordelingsverzoeken meer?",
    ask_body: "We vragen je niet meer om je bestellingen bij deze winkel te beoordelen. Andere e-mails, zoals updates over je bestellingen, blijven gewoon komen.",
    button: "Geen verzoeken meer",
    done_title: "Je bent afgemeld",
    done_body: "Je krijgt geen beoordelingsverzoeken meer van deze winkel.",
  },
};

// The page's language: the one the review request was sent in, else the first of the browser's languages we have,
// else English.
export function unsubscribeLanguage(requestLocale?: string | null, acceptLanguage?: string | null): string {
  const codes = [requestLocale ?? "", ...(acceptLanguage ?? "").split(",").map((part) => part.split(";")[0].trim())];
  for (const code of codes) {
    const lang = code.toLowerCase().split(/[-_]/)[0];
    if (UNSUBSCRIBE_TEXT[lang]) return lang;
  }
  return "en";
}
