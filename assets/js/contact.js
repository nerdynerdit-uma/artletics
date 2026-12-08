// Contact form. Posts to /api/contact, which mails the message to info@stichtingfacts.nl.
// Nothing here pretends a message was sent: the note under the button repeats what the
// server actually answered, and says so plainly when sending failed.

(function () {
    const form = document.getElementById('contactForm');
    if (!form) return;

    // The moment the page was drawn, sent along with the message. Nobody fills a form
    // in under three seconds; a robot does. api/contact.js quietly drops those. The
    // honeypot field rides along by itself, because the whole form is read at once.
    const geopend = Date.now();

    const note = document.getElementById('contactNote');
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

    function say(text, failed) {
        note.textContent = text;
        note.classList.toggle('is-error', !!failed);
        note.hidden = false;
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        button.disabled = true;
        button.textContent = 'Versturen...';
        note.hidden = true;

        try {
            const reply = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...Object.fromEntries(new FormData(form)),
                    t: geopend
                })
            });
            const result = await reply.json().catch(() => ({}));
            if (!reply.ok) throw new Error(result.error || 'Versturen is niet gelukt.');
            form.reset();
            say('Bedankt! Je bericht is verstuurd.', false);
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
