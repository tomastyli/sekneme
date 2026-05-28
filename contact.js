// Cloudflare Pages Function: /api/contact
// Odesílá poptávku z formuláře přes Resend.
//
// Nasazení:
// 1) Soubor nech v adresáři functions/api/contact.js (Cloudflare ho automaticky napojí na /api/contact).
// 2) V nastavení projektu (Settings > Environment variables) přidej:
//      RESEND_API_KEY  = re_xxxxxxxxxxxx   (z resend.com)
//      MAIL_TO         = info@seknem.cz    (kam chodí poptávky)
//      MAIL_FROM       = poptavka@seknem.cz (musí být na ověřené doméně v Resend)
//
// Pozn.: doménu odesílatele je potřeba ověřit v Resend (DNS záznamy), jinak e-mail neodejde.

export async function onRequestPost({ request, env }) {
  try {
    const data = await request.json();

    const name = (data.name || "").toString().trim();
    const phone = (data.phone || "").toString().trim();
    const address = (data.address || "").toString().trim();
    const message = (data.message || "").toString().trim();

    if (!name || !phone) {
      return json({ error: "Chybí jméno nebo telefon." }, 400);
    }

    const safe = (s) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

    const html = `
      <div style="font-family:Arial,sans-serif;font-size:15px;color:#11201A;line-height:1.6">
        <h2 style="color:#14361F;margin:0 0 12px">Nová poptávka ze Seknem.cz</h2>
        <p><strong>Jméno:</strong> ${safe(name)}</p>
        <p><strong>Telefon:</strong> ${safe(phone)}</p>
        <p><strong>Adresa / lokalita:</strong> ${safe(address) || "neuvedeno"}</p>
        <p><strong>Zpráva:</strong><br>${safe(message).replace(/\n/g, "<br>") || "bez zprávy"}</p>
      </div>`;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `Seknem.cz <${env.MAIL_FROM || "poptavka@seknem.cz"}>`,
        to: [env.MAIL_TO || "info@seknem.cz"],
        reply_to: phone ? undefined : undefined, // telefon není e-mail, reply_to vynecháme
        subject: `Nová poptávka: ${name}`,
        html,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      return json({ error: "Resend selhal.", detail }, 502);
    }

    return json({ ok: true });
  } catch (err) {
    return json({ error: "Neočekávaná chyba na serveru." }, 500);
  }
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
