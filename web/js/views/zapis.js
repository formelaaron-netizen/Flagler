import { h, card, note } from '../ui.js';
import { postWaitlist } from '../api.js';

const CONSENT = 'Zgadzam się na otrzymywanie wiadomości e-mail o wczesnym dostępie do Flaglera i jego rozwoju. Mogę wycofać zgodę w każdej chwili. Administratorem danych jest wydawca Flaglera; szczegóły w polityce prywatności (do uzupełnienia przed uruchomieniem).';

export async function render() {
  const msg = h('div', { 'aria-live': 'polite' });
  const email = h('input', { type: 'email', id: 'em', required: 'required', autocomplete: 'email', placeholder: 'twoj@email.pl', style: 'min-width:260px' });
  const consent = h('input', { type: 'checkbox', id: 'co' });
  const btn = h('button', { class: 'btn', type: 'submit' }, 'Zapisz się na wczesny dostęp');
  const form = h('form', { novalidate: 'novalidate', onSubmit: async (e) => {
    e.preventDefault();
    msg.replaceChildren();
    const v = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(v)) { msg.appendChild(note('err', 'Wpisz poprawny adres e-mail.')); email.focus(); return; }
    if (!consent.checked) { msg.appendChild(note('err', 'Zaznacz zgodę, żeby się zapisać.')); consent.focus(); return; }
    btn.disabled = true; btn.textContent = 'Wysyłanie...';
    try {
      await postWaitlist({ email: v, consent: true, consent_text: CONSENT });
      form.replaceChildren(note('ok', 'Dziękujemy. Wyślemy e-mail z potwierdzeniem. Dopóki nie potwierdzisz, adres nie jest aktywny. Nie obiecujemy daty startu.'));
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Zapisz się na wczesny dostęp';
      msg.appendChild(note('err', (err.status === 400 ? 'Nie przyjęliśmy zgłoszenia: ' : 'Nie udało się zapisać: ') + err.message));
    }
  } },
    h('div', { class: 'row' }, h('label', { for: 'em', class: 'small' }, 'Adres e-mail'), email, btn),
    h('div', { class: 'row', style: 'margin-top:12px;align-items:flex-start' }, consent, h('label', { for: 'co', class: 'small', style: 'max-width:620px' }, CONSENT)),
    msg);
  return h('div', { 'data-title': 'Lista oczekujących' },
    h('h1', null, 'Lista oczekujących'),
    h('p', { class: 'lead' }, 'Flagler to platforma do analizy rynków w Polsce: wielkość, wzrost, konkurencja. Przy każdej liczbie widzisz źródło i poziom pewności. Dziś działa wersja robocza na danych demonstracyjnych i pierwszych danych rzeczywistych.'),
    card('Zapisz się na wczesny dostęp', form, h('p', { class: 'small muted' }, 'Bez karty. Jedna wiadomość potwierdzająca, potem rzadkie aktualizacje. Wypiszesz się jednym kliknięciem.')));
}
