export type Lang = 'pl' | 'en';

export const COPY = {
  pl: {
    title: 'Cyfrowe przeglądy dla warsztatów samochodowych',
    signIn: 'Logowanie',
    lead:
      'Mechanik wypełnia listę kontrolną na telefonie i dodaje zdjęcia usterek. Klient dostaje link do czytelnego raportu z cenami, bez zakładania konta.',
    openDemo: 'Otwórz demo warsztatu',
    openReport: 'Zobacz raport klienta',
    demoNote: 'Bez rejestracji. Dostajesz własną kopię danych, która znika po 24 godzinach. Interfejs demo jest po angielsku.',
    demoError: 'Nie udało się uruchomić demo. Spróbuj ponownie za chwilę.',
    altReport: 'Raport dla klienta: dwie pilne usterki, trzy zalecenia i szacowany koszt',
    altDashboard: 'Panel warsztatu z listą przeglądów',
    howTitle: 'Od przeglądu do kolejnej wizyty',
    steps: [
      ['Przegląd na telefonie', '27 punktów w 6 kategoriach. Każdy dostaje kolor: zielony, żółty albo czerwony, a do tego komentarz, zdjęcie i cenę.'],
      ['Raport dla klienta', 'Klient otwiera link i widzi, co jest pilne, co może poczekać i ile to kosztuje. Ma też historię poprzednich wizyt.'],
      ['Przypomnienia', 'System planuje przypomnienie o następnym przeglądzie i o odłożonych naprawach. W demo wiadomości są tylko symulowane.'],
    ],
    aboutTitle: 'O projekcie',
    about:
      'To projekt demonstracyjny. Warsztat, klienci i samochody są fikcyjni. Autorem jest Dmytro Hryb, student informatyki z Poznania. Kod powstał przy wsparciu agenta AI.',
    tech: 'Technologie',
    code: 'Kod na GitHubie',
    other: 'English',
  },
  en: {
    title: 'Digital vehicle inspections for repair shops',
    signIn: 'Sign in',
    lead:
      'The technician fills in a checklist on a phone and adds photos of defects. The customer gets a link to a clear report with prices, no account needed.',
    openDemo: 'Open the shop demo',
    openReport: 'See a customer report',
    demoNote: 'No sign-up. You get your own copy of the data, deleted after 24 hours.',
    demoError: 'The demo could not be started. Please try again in a moment.',
    altReport: 'Customer report: two urgent defects, three recommendations and an estimated cost',
    altDashboard: 'Shop dashboard with a list of inspections',
    howTitle: 'From inspection to the next visit',
    steps: [
      ['Inspection on a phone', '27 checks in 6 categories. Each one gets a color: green, yellow or red, plus a comment, a photo and a price.'],
      ['Report for the customer', 'The customer opens a link and sees what is urgent, what can wait and what it costs, along with past visits.'],
      ['Reminders', 'The system schedules a reminder for the next service and for postponed repairs. In the demo, messages are only simulated.'],
    ],
    aboutTitle: 'About the project',
    about:
      'This is a demonstration project. The shop, customers and vehicles are fictional. It was made by Dmytro Hryb, a computer science student in Poznań, with the help of an AI agent.',
    tech: 'Built with',
    code: 'Code on GitHub',
    other: 'Polski',
  },
} as const;
