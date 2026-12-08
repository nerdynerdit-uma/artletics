// The sign-up form. It posts to /api/contact, the same endpoint the contact form uses,
// so there is one mailbox and one mail service to keep working. The answer under the
// button is whatever the server actually said: nothing here claims a message was sent.

(function () {
    const form = document.getElementById('aanmeldForm');
    if (!form) return;

    const note = document.getElementById('aanmeldNote');
    const button = form.querySelector('.form-submit');
    const label = button.textContent;

    // The browser shows its built-in validation messages in its own language, which is
    // English for many visitors. These give every field a Dutch message instead, cleared
    // again as soon as the visitor types, so the field can turn valid.
    function nederlandsMelden(veld) {
        const v = veld.validity;
        let tekst = 'Controleer dit veld.';
        if (v.valueMissing) {
            if (veld.tagName === 'SELECT' || veld.type === 'radio') tekst = 'Maak een keuze.';
            else if (veld.type === 'email') tekst = 'Vul je e-mailadres in.';
            else tekst = 'Vul dit veld in.';
        } else if (veld.type === 'email' && (v.typeMismatch || v.patternMismatch)) {
            tekst = 'Vul een geldig e-mailadres in.';
        }
        veld.setCustomValidity(tekst);
    }
    form.querySelectorAll('input, select, textarea').forEach(veld => {
        veld.addEventListener('invalid', () => nederlandsMelden(veld));
        veld.addEventListener('input', () => veld.setCustomValidity(''));
        veld.addEventListener('change', () => veld.setCustomValidity(''));
    });

    // The moment the page was drawn. Nobody picks a role and fills this in under three
    // seconds; a robot does, and api/contact.js drops those. `website` beside it is the
    // honeypot: a field a visitor cannot see, reach or tab into, so anything in it came
    // from something filling the form automatically.
    const geopend = Date.now();

    function say(text, failed) {
        note.textContent = text;
        note.classList.toggle('is-error', !!failed);
        note.hidden = false;
    }

    // The label beside the radio, so the mail reads "School" and not "school".
    function rolTekst() {
        const gekozen = form.querySelector('input[name="rol"]:checked');
        if (!gekozen) return '';
        const titel = gekozen.closest('.rol-kaart').querySelector('.rol-titel');
        return titel ? titel.textContent.trim() : gekozen.value;
    }

    // Who comes in as a school must name the school; for everyone else the field stays
    // optional. We flip the `required` flag and the "(optioneel)" note to match the role.
    const orgVeld = form.querySelector('input[name="organisatie"]');
    const orgNoot = orgVeld && orgVeld.closest('.aanmeld-veld').querySelector('.optioneel');
    function werkOrganisatieBij() {
        const gekozen = form.querySelector('input[name="rol"]:checked');
        const isSchool = !!gekozen && gekozen.value === 'School';
        if (orgVeld) orgVeld.required = isSchool;
        if (orgNoot) orgNoot.textContent = isSchool ? '(verplicht)' : '(optioneel)';
    }
    form.querySelectorAll('input[name="rol"]').forEach(radio => {
        radio.addEventListener('change', werkOrganisatieBij);
    });
    werkOrganisatieBij();

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        const d = Object.fromEntries(new FormData(form));
        const rol = rolTekst();
        const regels = [
            `Rol: ${rol}`,
            `Programma: ${d.programma || 'nog niet gekozen'}`,
            `Naam: ${d.firstName} ${d.lastName}`,
            d.organisatie ? `Organisatie: ${d.organisatie}` : null,
            `E-mail: ${d.email}`,
            d.telefoon ? `Telefoon: ${d.telefoon}` : null,
            d.plaats ? `Plaats of wijk: ${d.plaats}` : null,
            d.groep ? `Groep: ${d.groep}` : null,
            '',
            d.toelichting || '(geen toelichting)'
        ].filter(r => r !== null);

        button.disabled = true;
        button.textContent = 'Versturen...';
        note.hidden = true;

        try {
            const reply = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    firstName: d.firstName,
                    lastName: d.lastName,
                    email: d.email,
                    subject: `Aanmelding ${d.programma || 'Artletics'} (${rol})`,
                    message: regels.join('\n'),
                    // The loose fields ride along as well, so the server can check them:
                    // the message text itself is already assembled above.
                    telefoon: d.telefoon || '',
                    organisatie: d.organisatie || '',
                    plaats: d.plaats || '',
                    groep: d.groep || '',
                    website: d.website || '',
                    t: geopend,
                    'cf-turnstile-response': d['cf-turnstile-response'] || ''
                })
            });
            const result = await reply.json().catch(() => ({}));
            if (!reply.ok) throw new Error(result.error || 'Versturen is niet gelukt.');
            form.reset();
            say('Bedankt! Je aanmelding is verstuurd. We nemen binnen twee werkdagen '
                + 'contact op.', false);
        } catch (error) {
            say(error.message + ' Mail ons op info@stichtingfacts.nl.', true);
        } finally {
            button.disabled = false;
            button.textContent = label;
            // A Turnstile token is good for one use. Reset the widget so the next attempt
            // gets a fresh one, whether this one went through or not.
            if (window.turnstile) window.turnstile.reset();
        }
    });
})();
