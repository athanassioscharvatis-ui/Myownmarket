import type { GreekVoiceStatus } from '../utils/greekSpeech';

interface TeacherGuideContentProps {
  onSwitchToSettings: () => void;
  voiceStatus?: GreekVoiceStatus;
  speechFailed?: boolean;
}

export function TeacherGuideContent({
  onSwitchToSettings,
  voiceStatus = 'ready',
  speechFailed = false,
}: TeacherGuideContentProps) {
  const showVoiceAlert =
    speechFailed || voiceStatus === 'missing' || voiceStatus === 'unsupported';

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#c9d3f8] bg-[#f4f7ff] p-4">
        <h3 className="mt-0 mb-1.5 flex items-center gap-2 text-[1.02rem] font-black text-[var(--ink)]">
          <span aria-hidden="true">🧭</span>
          <span>Πώς λειτουργεί η εφαρμογή (Τα 5 βήματα)</span>
        </h3>
        <p className="m-0 text-[0.88rem] font-semibold leading-relaxed text-[var(--ink)]">
          Ο μαθητής ακολουθεί τη ροή: <strong>1. Επιλογή προϊόντων</strong> →{' '}
          <strong>2. Υπολογισμός κόστους</strong> → <strong>3. Πληρωμή στο ταμείο</strong> →{' '}
          <strong>4. Υπολογισμός ρέστων</strong> → <strong>5. Έλεγχος ρέστων ταμία</strong>.
        </p>
        <ul className="mt-2.5 mb-0 list-disc space-y-1 pl-5 text-[0.84rem] font-semibold text-[var(--muted)]">
          <li>
            Αν ο μαθητής βάλει στο καλάθι <strong>μόνο 1 τεμάχιο</strong>, το Βήμα 2 παρακάμπτεται
            αυτόματα και προχωρά κατευθείαν στην πληρωμή.
          </li>
          <li>
            Αν πληρώσει <strong>ακριβώς</strong> το ποσό του κόστους, η αγορά ολοκληρώνεται αμέσως
            χωρίς ρέστα.
          </li>
          <li>
            Μπορεί να επιστρέψει σε προηγούμενο βήμα χωρίς να χάσει τις επιλογές του, ενώ οι{' '}
            <strong>Υποδείξεις</strong> στα Βήματα 2, 4 και 5 παρέχουν διαβαθμισμένη βοήθεια.
          </li>
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
          <h3 className="mt-0 mb-2 flex items-center gap-2 text-[0.98rem] font-black text-[var(--ink)]">
            <span aria-hidden="true">👛</span>
            <span>Πορτοφόλι μαθητή &amp; Εμφάνιση συνόλου</span>
          </h3>
          <ul className="m-0 list-disc space-y-1.5 pl-5 text-[0.85rem] font-semibold leading-relaxed text-[var(--muted)]">
            <li>
              Χρησιμοποιήστε τα κουμπιά <strong>+ / −</strong> για να ορίσετε ποια κέρματα (0,10 €,
              0,20 €, 0,50 €, 1 €, 2 €) και χαρτονομίσματα (5 €–50 €) έχει ο μαθητής.
            </li>
            <li>
              <strong>Εμφάνιση συνόλου:</strong> Με το <em>«Ναι»</em>, ο μαθητής βλέπει έτοιμο το
              συνολικό ποσό του πορτοφολιού του. Με το <em>«Όχι (μετράει μόνος)»</em>, εξασκείται να
              υπολογίζει μόνος του τα χρήματά του. Αν το πορτοφόλι μείνει άδειο (0 €), ο μαθητής δεν
              μπορεί να προχωρήσει στο επόμενο βήμα.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
          <h3 className="mt-0 mb-2 flex items-center gap-2 text-[0.98rem] font-black text-[var(--ink)]">
            <span aria-hidden="true">💶</span>
            <span>Κανόνες πληρωμής &amp; Ρέστα ταμία</span>
          </h3>
          <ul className="m-0 list-disc space-y-1.5 pl-5 text-[0.85rem] font-semibold leading-relaxed text-[var(--muted)]">
            <li>
              <strong>Αν δώσει παραπάνω χρήματα:</strong> Επιλέξτε αν η εφαρμογή θα τον διορθώνει
              (ζητώντας το μικρότερο δυνατό ποσό) ή θα δέχεται την πληρωμή για εξάσκηση σε
              μεγαλύτερα ρέστα.
            </li>
            <li>
              <strong>1η προσφορά ταμία (Βήμα 5):</strong> Ρυθμίστε αν ο ταμίας θα δίνει τυχαία,
              πάντα σωστά ή πάντα λάθος ρέστα.
            </li>
            <li>
              <strong>Κέρματα λεπτών:</strong> Ενεργοποιήστε ποια κέρματα (0,10 €, 0,20 €, 0,50 €)
              επιτρέπεται να χρησιμοποιεί ο ταμίας.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
          <h3 className="mt-0 mb-2 flex items-center gap-2 text-[0.98rem] font-black text-[var(--ink)]">
            <span aria-hidden="true">📝</span>
            <span>Προϋπολογισμός &amp; Λίστα αγορών</span>
          </h3>
          <ul className="m-0 list-disc space-y-1.5 pl-5 text-[0.85rem] font-semibold leading-relaxed text-[var(--muted)]">
            <li>
              <strong>Όριο προϋπολογισμού:</strong> Όταν οριστεί στο <em>«Όσο έχει το πορτοφόλι»</em>,
              ο μαθητής ειδοποιείται αν ξεπεράσει το όριο και πρέπει να αφαιρέσει προϊόντα για να
              πληρώσει.
            </li>
            <li>
              <strong>Λίστα αγορών:</strong> Ενεργοποιήστε την αποστολή και διαλέξτε προϊόντα ή
              πατήστε <strong>«🎲 Τυχαία λίστα»</strong>. Ο μαθητής δεν μπορεί να προχωρήσει αν δεν
              πάρει ακριβώς τα προϊόντα της λίστας.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[#f8f9fd] p-4">
          <h3 className="mt-0 mb-2 flex items-center gap-2 text-[0.98rem] font-black text-[var(--ink)]">
            <span aria-hidden="true">🛒</span>
            <span>Αλλαγή τιμών &amp; Προσθήκη δικών σας προϊόντων</span>
          </h3>
          <ul className="m-0 list-disc space-y-1.5 pl-5 text-[0.85rem] font-semibold leading-relaxed text-[var(--muted)]">
            <li>
              <strong>Αλλαγή τιμών &amp; διαθεσιμότητας:</strong> Ανοίξτε οποιαδήποτε κατηγορία με
              το βελάκι (▸) για να <strong>αλλάξετε την τιμή</strong> κάθε προϊόντος (με ακρίβεια{' '}
              <strong>0,10 €</strong>, π.χ. 1,50 ή 2,30) ή να το ενεργοποιήσετε/απενεργοποιήσετε.
              Αν κρύψετε όλα τα είδη μιας κατηγορίας, η κατηγορία δεν εμφανίζεται στο κατάστημα.
            </li>
            <li>
              <strong>Προσθήκη δικών σας προϊόντων:</strong> Συνδεθείτε με{' '}
              <strong>Google</strong> στην κάρτα <em>«Δημιουργία προϊόντος»</em> για να προσθέσετε
              δικά σας προϊόντα (τίτλος, κατηγορία, τιμή και αυτόματη εύρεση εικόνας ή δικό σας URL).
              Τα προϊόντα σας αποθηκεύονται στον λογαριασμό σας και μπορείτε να αλλάζετε την τιμή ή
              να τα διαγράφετε όποτε θέλετε.
            </li>
          </ul>
        </section>
      </div>

      <section
        id="teacher-audio-help"
        className={`rounded-2xl border p-4 ${
          showVoiceAlert
            ? 'border-[var(--warn-border)] bg-[var(--warn-bg)]'
            : 'border-[var(--line)] bg-[#f8f9fd]'
        }`}
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-2 text-[0.98rem] font-black text-[var(--ink)]">
            <span aria-hidden="true">🔊</span>
            <span>Αν δεν ακούγονται τα ελληνικά από τον περιηγητή</span>
          </h3>
          {showVoiceAlert && (
            <span className="rounded-lg border border-[var(--warn-border)] bg-white px-2.5 py-0.5 text-[0.76rem] font-black text-[var(--warn-text)]">
              {voiceStatus === 'unsupported'
                ? 'Δεν υποστηρίζεται εκφώνηση σε αυτόν τον browser'
                : 'Δεν εντοπίστηκε ελληνική φωνή'}
            </span>
          )}
        </div>
        <p className="mt-0 mb-2.5 text-[0.85rem] font-semibold leading-relaxed text-[var(--muted)]">
          Η εκφώνηση χρησιμοποιεί τις εγκατεστημένες φωνές της συσκευής. Αν δεν ακούγεται ήχος ή τα
          ελληνικά διαβάζονται λάθος, ελέγξτε τα παρακάτω ανά συσκευή και κάντε ανανέωση σελίδας:
        </p>
        <ul className="m-0 list-disc space-y-1.5 pl-5 text-[0.84rem] font-semibold leading-relaxed text-[var(--muted)]">
          <li>
            <strong>Windows 10 / 11:</strong>{' '}
            <em>Ρυθμίσεις → Ώρα και γλώσσα → Ομιλία → Διαχείριση φωνών → Προσθήκη φωνών</em>{' '}
            και επιλέξτε <strong>Ελληνικά</strong>. Συνιστάται η χρήση <strong>Microsoft Edge</strong> ή{' '}
            <strong>Google Chrome</strong>.
          </li>
          <li>
            <strong>Mac / iPhone / iPad:</strong>{' '}
            <em>Ρυθμίσεις → Προσβασιμότητα → Εκφώνηση περιεχομένου → Φωνές → Ελληνικά</em> και
            κατεβάστε μια ελληνική φωνή (π.χ. <em>Melina</em> ή <em>Nikos</em>).
          </li>
          <li>
            <strong>Android / Chromebook:</strong>{' '}
            <em>Ρυθμίσεις → Προσβασιμότητα → Κείμενο σε ομιλία (Υπηρεσίες ομιλίας Google)</em>{' '}
            και επιλέξτε γλώσσα <strong>Ελληνικά</strong>.
          </li>
          <li>
            <strong>Έλεγχος ήχου &amp; browser:</strong> Βεβαιωθείτε ότι η καρτέλα ή η συσκευή δεν
            είναι σε σίγαση. Αν ανοίξατε τη σελίδα μέσα από εφαρμογή μηνυμάτων (π.χ. Viber/Messenger),
            ανοίξτε την στον κανονικό περιηγητή (Chrome, Edge ή Safari).
          </li>
        </ul>
      </section>

      <div className="rounded-2xl border border-[var(--line)] bg-white p-4">
        <h3 className="mt-0 mb-1.5 flex items-center gap-2 text-[0.95rem] font-black text-[var(--ink)]">
          <span aria-hidden="true">💾</span>
          <span>Εκφώνηση, Αποθήκευση &amp; Επαναφορά</span>
        </h3>
        <p className="m-0 text-[0.85rem] font-semibold leading-relaxed text-[var(--muted)]">
          Η <strong>αυτόματη ανάγνωση</strong> είναι απενεργοποιημένη από προεπιλογή· αν θέλετε η
          εφαρμογή να διαβάζει αυτόματα στα ελληνικά κάθε νέο βήμα, τα μηνύματα ελέγχου και τις
          υποδείξεις, μπορείτε να την ενεργοποιήσετε από τις <strong>Ρυθμίσεις</strong>.
          Διαφορετικά, χρησιμοποιείτε το κουμπί <strong>«🔊 Άκουσε τις οδηγίες»</strong> και τα
          εικονίδια <strong>«🔊»</strong> δίπλα στα μηνύματα. Όλες οι ρυθμίσεις αποθηκεύονται
          αυτόματα στον browser σας, ενώ με το <strong>«↺ Επαναφορά ρυθμίσεων»</strong> επανέρχονται
          οι αρχικές προεπιλογές.
        </p>
        <div className="mt-3">
          <button
            type="button"
            onClick={onSwitchToSettings}
            className="min-h-[40px] rounded-xl border border-[var(--brand)]/30 bg-[var(--brand-soft)] px-4 py-1.5 text-[0.86rem] font-black text-[var(--brand-dark)] transition hover:bg-[#dce2ff]"
          >
            ← Μετάβαση στις Ρυθμίσεις
          </button>
        </div>
      </div>
    </div>
  );
}
