# MetriLedger

> Android εφαρμογή για την καταγραφή, παρακολούθηση και ανάλυση ενδείξεων μετρητών κατανάλωσης, εμπνευσμένη από το Energy Consumption Analyzer (ECAS) του Christoph Zens.

**Τρέχουσα έκδοση** · 0.5.11 (pre-alpha, Android build 21). Η εισαγωγή δοκιμάστηκε στον εξομοιωτή με πραγματικό αρχείο ECAS (4 μετρητές, 561 ενδείξεις). Η αποθήκευση και η επαναφορά SQLite δοκιμάστηκαν σε ξεχωριστά προφίλ Android. Εκκρεμούν η εισαγωγή και εξαγωγή CSV, η δοκιμή με Google Drive και η δοκιμή της τρέχουσας έκδοσης σε φυσικό κινητό.

## Περιεχόμενα

- [Στόχος](#στόχος)
- [Λειτουργικότητα](#λειτουργικότητα)
- [Technology stack](#technology-stack)
- [Δομή του project](#δομή-του-project)
- [Αρχιτεκτονική](#αρχιτεκτονική)
- [Οθόνες και πλοήγηση](#οθόνες-και-πλοήγηση)
- [Μοντέλο δεδομένων](#μοντέλο-δεδομένων)
- [Υπολογισμός κατανάλωσης και κόστους](#υπολογισμός-κατανάλωσης-και-κόστους)
- [Migration από ECAS](#migration-από-ecas)
- [Backup και CSV](#backup-και-csv)
- [Development και APK](#development-και-apk)
- [Testing και roadmap](#testing-και-roadmap)

## Στόχος

Η εφαρμογή αντικαθιστά την καθημερινή χρήση του ECAS με ένα σύγχρονο, ανεξάρτητο Android app. Βασική προτεραιότητα είναι η διατήρηση του υπάρχοντος ιστορικού μετρήσεων και η αξιοπιστία των υπολογισμών.

- Καταγραφή ρεύματος, φυσικού αερίου, νερού, θέρμανσης και προσαρμοσμένων μετρητών.
- Offline-first λειτουργία: δεν απαιτούνται λογαριασμός, backend ή πρόσβαση στο Internet για τις βασικές λειτουργίες.
- Τοπική αποθήκευση SQLite, πλήρες backup και δυνατότητα μεταφοράς σε άλλη συσκευή.
- Ελληνικά και Αγγλικά, light/dark mode, ευανάγνωστα γραφήματα.
- Διανομή ως εγκαταστάσιμο Android APK, ανεξάρτητα από το Google Play.

Πρόκειται για ανεξάρτητη υλοποίηση λειτουργικότητας και όχι για επίσημη συνέχεια ή αντιγραφή του πηγαίου κώδικα του ECAS.

## Λειτουργικότητα

### Διαθέσιμα στη v0.5.11

- **Αρχική οθόνη.** Αναζήτηση, αλλαγή σειράς και προσθήκη μετρητή σε μία γραμμή. Η σειρά αποθηκεύεται και το πάτημα στον τίτλο ή στο εικονίδιο ανοίγει το ιστορικό.
- **Μετρητές και ενδείξεις.** Επιλογέας έτοιμης ή προσαρμοσμένης μονάδας. Η αλλαγή μονάδας ενημερώνει την ετικέτα χωρίς μετατροπή των καταχωρισμένων τιμών. Η φόρμα νέας ένδειξης δείχνει την τελευταία τιμή και την ημερομηνία της, όταν υπάρχει ιστορικό.
- **Στατιστικά.** Διαδραστικά γραμμικά γραφήματα, μεταβολές ανά ημέρα ή ανά μέτρηση και σύγκριση 12 ολοκληρωμένων μηνών με τους αντίστοιχους περσινούς. Στο σύνολο συμμετέχουν οι μήνες με πλήρη κάλυψη και στις δύο χρονιές.
- **Ρυθμίσεις.** Σκούρο θέμα, εισαγωγή ECAS, αντίγραφα ασφαλείας και ένδειξη της εγκατεστημένης έκδοσης. Το APK περιλαμβάνει προσαρμοζόμενο εικονίδιο Android.

### Στόχοι εκδόσεων

| Feature | Έκδοση |
| --- | --- |
| CRUD μετρητών και μετρήσεων, πολλαπλές μετρήσεις ανά ημέρα | v1.0 |
| Σχόλια, χρώματα, μονάδες και συντελεστές μετατροπής | v1.0 |
| Ιστορικό και αναζήτηση / φίλτρα ημερομηνίας | v1.0 |
| Ημερήσια, εβδομαδιαία, μηνιαία και ετήσια κατανάλωση | v1.0 |
| Γραφήματα ενδείξεων, κατανάλωσης και κόστους | v1.0 |
| Εισαγωγή ECAS SQLite, εισαγωγή / εξαγωγή CSV | v1.0 |
| Χειροκίνητο πλήρες backup σε αρχείο (τοπικά ή στο Google Drive) και επαναφορά | v1.0 |
| Βασικός υπολογισμός μεταβλητού και σταθερού κόστους | v1.0 |
| Ελληνικά / Αγγλικά, light / dark / system theme | v1.0 |
| Διαχείριση αντικατάστασης, μηδενισμού και rollover μετρητή | v1.1 |
| Εικονικοί, αμφίδρομοι μετρητές και μετρητές παραγωγής | v1.1 |
| Ιστορικό τιμολογίων και υπενθυμίσεις | v1.1 |
| Προβλέψεις και προηγμένες συγκρίσεις κατανάλωσης | v1.2 |

Η συμβατότητα με ειδικούς τύπους και διορθώσεις του ECAS θα ελεγχθεί ξεχωριστά. Στην v1.0 τα μη υποστηριζόμενα δεδομένα διατηρούνται, αλλά δεν χρησιμοποιούνται σε μη επαληθευμένους υπολογισμούς.

## Technology stack

| Technology | Purpose |
| --- | --- |
| React Native + Expo | Android mobile application |
| TypeScript (strict mode) | Typed application code |
| Expo Router | File-based navigation |
| Expo SQLite | Local persistent database |
| React Native Paper | Material Design 3 UI |
| React Native Gifted Charts | Consumption charts |
| Expo Document Picker | Import databases and CSV files |
| Expo File System / Sharing | Backups, export and sharing |
| i18next + react-i18next | Localization |
| Jest + React Native Testing Library | Unit and component tests |
| GitHub + GitHub Actions | Source control and CI |
| EAS Build | Android APK build and signing |

Οι εκδόσεις των βιβλιοθηκών θα κλειδωθούν κατά το initialization του project, με βάση τη συμβατότητα του επιλεγμένου Expo SDK. Δεν απαιτείται Redux για την πρώτη έκδοση: η SQLite είναι η μοναδική πηγή αλήθειας για τα αποθηκευμένα δεδομένα. Το React Context χρησιμοποιείται για theme, locale και κοινές ρυθμίσεις.

## Δομή του project

```text
metriledger/
├── app/                              # Expo Router routes
│   ├── _layout.tsx                   # Providers, DB init, root navigation
│   ├── (tabs)/
│   │   ├── _layout.tsx
│   │   ├── index.tsx                 # Dashboard / meters
│   │   ├── statistics.tsx            # Overview statistics
│   │   └── settings.tsx              # Settings
│   ├── meters/
│   │   ├── new.tsx                   # Create meter
│   │   └── [meterId]/
│   │       ├── index.tsx             # Meter details / history
│   │       ├── edit.tsx
│   │       ├── statistics.tsx
│   │       └── readings/
│   │           ├── new.tsx
│   │           └── [readingId]/edit.tsx
│   └── backup/
│       ├── index.tsx
│       ├── import-ecas.tsx
│       ├── import-csv.tsx
│       ├── export.tsx
│       └── restore.tsx
├── src/
│   ├── components/                   # Shared reusable UI components
│   │   ├── ui/
│   │   └── charts/
│   ├── features/                     # Feature-specific UI and hooks
│   │   ├── meters/
│   │   ├── readings/
│   │   ├── statistics/
│   │   ├── backup/
│   │   └── settings/
│   ├── domain/                       # Pure TypeScript business logic
│   │   ├── models/
│   │   │   ├── meter.ts
│   │   │   ├── reading.ts
│   │   │   └── tariff.ts
│   │   ├── consumption/
│   │   │   ├── calculate-consumption.ts
│   │   │   ├── aggregate-periods.ts
│   │   │   └── calculate-cost.ts
│   │   ├── validation/
│   │   └── ports/                    # Repository interfaces
│   ├── database/
│   │   ├── connection.ts
│   │   ├── migrate.ts
│   │   ├── migrations/               # Ordered schema migrations
│   │   │   └── 001_initial.ts
│   │   └── repositories/             # SQLite implementations of ports
│   │       ├── meter.repository.ts
│   │       ├── reading.repository.ts
│   │       └── settings.repository.ts
│   ├── services/                     # Use cases and external I/O
│   │   ├── meter.service.ts
│   │   ├── reading.service.ts
│   │   ├── statistics.service.ts
│   │   ├── migration/
│   │   │   ├── ecas-reader.ts
│   │   │   ├── ecas-mapper.ts
│   │   │   └── ecas-importer.ts
│   │   ├── csv/
│   │   │   ├── csv-importer.ts
│   │   │   └── csv-exporter.ts
│   │   └── backup/
│   │       ├── backup.service.ts
│   │       └── restore.service.ts
│   ├── hooks/
│   ├── providers/
│   ├── i18n/
│   │   ├── index.ts
│   │   └── locales/
│   │       ├── el.json
│   │       └── en.json
│   ├── theme/
│   └── utils/
├── assets/
│   ├── icons/
│   └── images/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/                     # Synthetic data only
├── docs/
│   ├── database.md
│   ├── ecas-migration.md
│   └── calculations.md
├── .github/workflows/ci.yml
├── .gitignore
├── app.json
├── eas.json
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

Οι παραπάνω φάκελοι και τα αρχεία είναι η προτεινόμενη δομή, όχι ήδη υλοποιημένο repository. Τα `app/` routes παραμένουν μικρά και χρησιμοποιούν τις αντίστοιχες feature screens. Δεν τοποθετούμε business logic ή SQL μέσα στις οθόνες.

## Αρχιτεκτονική

Feature-based UI σε συνδυασμό με διαχωρισμό presentation, application, domain και persistence (lightweight clean architecture).

```mermaid
flowchart TD
    UI[Expo Router / Screens] --> F[Feature hooks and components]
    F --> S[Application services]
    S --> D[Domain models and calculations]
    S --> P[Repository interfaces]
    R[SQLite repositories] -. implement .-> P
    R --> DB[(SQLite)]
    S --> I[Import / Export / Backup adapters]
    I --> Files[Local files]
```

| Layer | Responsibility |
| --- | --- |
| Presentation | Routes, forms, navigation, charts and display formatting |
| Application / Services | Use cases, validation orchestration, transactions and import/export flows |
| Domain | Entities, repository contracts, consumption and cost calculations; no React or SQLite dependency |
| Persistence | SQLite connection, schema migrations and repository implementations |

**Κανόνες:** SQL μόνο στο database layer ή στους εξειδικευμένους adapters εισαγωγής. Parameterized queries για κάθε user input. Οι υπολογισμοί είναι pure functions και ελέγχονται ανεξάρτητα από το UI. Τα δεδομένα που προκύπτουν από υπολογισμούς δεν αποθηκεύονται ως κύρια δεδομένα.

## Οθόνες και πλοήγηση

| Screen | Περιγραφή |
| --- | --- |
| Dashboard | Μετρητές, τελευταία ένδειξη, ημερομηνία, γρήγορη καταχώριση |
| Meter details | Ιστορικό, φίλτρα, επεξεργασία, διαγραφή και στατιστικά |
| Create / edit meter | Όνομα, τύπος, μονάδα, χρώμα, τιμή μονάδας, scaling |
| Create / edit reading | Ημερομηνία και ώρα, ένδειξη, σχόλιο, χρώμα |
| Statistics | Επιλογή μετρητή και περιόδου, κατανάλωση, μέσος όρος, κόστος |
| Backup / Import | Επιλογή αρχείου, preview, validation, επιβεβαίωση και αποτέλεσμα |
| Settings | Γλώσσα, theme, νόμισμα, μορφή αριθμών, έκδοση εφαρμογής |

Στην τρέχουσα εφαρμογή, τα **Στατιστικά** ανοίγουν από το ιστορικό του μετρητή και οι **Ρυθμίσεις** από το γρανάζι στην αρχική οθόνη. Οι διαγραφές χρειάζονται επιβεβαίωση.

## Μοντέλο δεδομένων

Η νέα βάση `metriledger.db` έχει δικό της versioned schema. Δεν χρησιμοποιούμε το αρχείο του ECAS ως live database.

```mermaid
erDiagram
    METERS ||--o{ READINGS : contains
    METERS ||--o{ TARIFFS : has
    IMPORT_BATCHES ||--o{ LEGACY_RECORDS : preserves
```

### `meters`

| Column | Type | Description |
| --- | --- | --- |
| id | INTEGER PK | Internal identifier |
| name | TEXT NOT NULL | Display name |
| category | TEXT NOT NULL | electricity, gas, water, heat, other |
| unit | TEXT NOT NULL | kWh, m³, custom |
| physical_unit | TEXT NULL | Physical / raw reading unit |
| scaling | REAL NOT NULL DEFAULT 1 | Conversion multiplier (positive) |
| color | TEXT NULL | Display color |
| notes | TEXT NULL | Meter comments |
| currency | TEXT NOT NULL DEFAULT 'EUR' | ISO currency code |
| calculation_mode | TEXT NOT NULL | cumulative or unsupported legacy mode |
| archived_at | TEXT NULL | Optional archive timestamp |
| created_at, updated_at | TEXT NOT NULL | Audit timestamps |

### `readings`

| Column | Type | Description |
| --- | --- | --- |
| id | INTEGER PK | Internal identifier |
| meter_id | INTEGER FK NOT NULL | Reference to meters.id |
| recorded_at | TEXT NOT NULL | Canonical local timestamp `YYYY-MM-DDTHH:mm:ss` |
| value | REAL NOT NULL | Raw cumulative meter reading |
| notes | TEXT NULL | Reading comments |
| color | TEXT NULL | Optional reading color |
| created_at, updated_at | TEXT NOT NULL | Audit timestamps |

Constraint: `UNIQUE(meter_id, recorded_at)`. Το ίδιο timestamp επιτρέπεται σε διαφορετικούς μετρητές. Index `(meter_id, recorded_at)` μέσω του unique constraint. Foreign keys ενεργοποιημένα ανά σύνδεση (`PRAGMA foreign_keys = ON`). Hard delete μετρητή και των μετρήσεών του μόνο μετά από ρητή επιβεβαίωση, σε transaction.

### `tariffs`

| Column | Type | Description |
| --- | --- | --- |
| id | INTEGER PK | Tariff identifier |
| meter_id | INTEGER FK NOT NULL | Meter reference |
| effective_from | TEXT NOT NULL | Start of validity |
| unit_price | REAL NULL | Price per converted unit |
| fixed_cost | REAL NULL | Fixed charge per period |
| fixed_cost_period | TEXT NULL | day, month, year |
| currency | TEXT NOT NULL | Currency at time of pricing |

Στην v1.0 υποστηρίζεται ένα ενεργό τιμολόγιο ανά μετρητή. Η δομή επιτρέπει μελλοντικό ιστορικό τιμολογίων, χωρίς αλλαγή του βασικού μοντέλου. Άγνωστο κόστος αποθηκεύεται ως `NULL`, όχι ως μηδέν.

### Βοηθητικοί πίνακες

| Table | Purpose |
| --- | --- |
| `app_settings` | Key/value settings: theme, locale, preferences |
| `import_batches` | Source fingerprint, import date, counters and status |
| `legacy_records` | Original ECAS table name, source ID, mapped ID, raw typed data and compatibility flags |

Schema version μέσω `PRAGMA user_version`. Οι migrations είναι διαδοχικές και transactional. Αποτυχημένη migration δεν πρέπει να αφήνει μισοενημερωμένη βάση. Για τις ενδείξεις διατηρούμε τις πραγματικές τιμές και όχι στρογγυλοποιημένα display values. Για κόστος καθορίζουμε ρητό κανόνα δεκαδικής ακρίβειας και στρογγυλοποίησης (π.χ. decimal arithmetic) πριν από release.

## Υπολογισμός κατανάλωσης και κόστους

Για έναν απλό αθροιστικό μετρητή:

```text
Raw delta   = Current reading - Previous reading
Consumption = Raw delta × Scaling factor
Average/day = Consumption / Elapsed days
Energy cost = Consumption × Unit price
Total cost  = Energy cost + Allocated fixed cost
```

Παράδειγμα: από 1.200 m³ σε 1.250 m³ σε 10 ημέρες, με scaling 1, η κατανάλωση είναι 50 m³ και ο μέσος όρος 5 m³/ημέρα. Για φυσικό αέριο, μετατροπή m³ σε kWh μόνο με ρητά καθορισμένο συντελεστή. Η τιμή μονάδας εφαρμόζεται στη σωστή μονάδα κατανάλωσης.

### Περίοδοι και γραφήματα

Στη v0.4.0 τα γραφήματα κατανάλωσης και κόστους δείχνουν έως τις 12 πιο πρόσφατες περιόδους που καλύπτουν οι ενδείξεις. Οι εβδομάδες ξεκινούν Δευτέρα. Ο επιμερισμός χρησιμοποιεί τις αποθηκευμένες τοπικές ώρες σε ημερολογιακή κλίμακα 24 ωρών. Το ενεργό τιμολόγιο εφαρμόζεται σε όλο το εμφανιζόμενο ιστορικό και το κόστος στρογγυλοποιείται κατά την εμφάνιση.

- Οι μετρήσεις ταξινομούνται χρονικά. Η πρώτη μέτρηση ορίζει baseline, όχι κατανάλωση.
- Οι διαφορές αποδίδονται στο διάστημα ανάμεσα στις δύο μετρήσεις. Όταν αυτό τέμνει όρια ημέρας/μήνα/έτους, γίνεται αναλογικός επιμερισμός βάσει χρόνου, με σαφή ένδειξη ότι είναι εκτίμηση. Π.χ. 100 kWh σε 10 ίσα ημερήσια διαστήματα αποδίδουν 10 kWh ανά διάστημα.
- Δεν επεκτείνεται κατανάλωση πριν από την πρώτη ή μετά την τελευταία ένδειξη. Ελλιπείς περίοδοι σημειώνονται ως τέτοιες.
- Διαχωρισμός γραφημάτων σωρευτικής ένδειξης, πραγματικής διαφοράς μεταξύ ενδείξεων και εκτιμώμενης κατανάλωσης ανά ημερολογιακή περίοδο.
- Αρνητική διαφορά σε απλό αθροιστικό μετρητή σημαίνεται ως ασυνέχεια προς διόρθωση. Δεν εφαρμόζεται `abs()` ούτε αυθαίρετος μηδενισμός. Τα σχετικά διαστήματα εξαιρούνται από σύνολα με εμφανή προειδοποίηση.
- Στην v1.0 το πάγιο επιμερίζεται μόνο όταν έχουν οριστεί ποσό και περίοδος χρέωσης. Το κόστος είναι εκτίμηση, όχι επίσημος λογαριασμός.

Για παλιές ημερομηνίες ECAS χωρίς timezone χρησιμοποιείται η αρχική τοπική ώρα, χωρίς αυθαίρετη μετατροπή σε UTC. Ο χειρισμός χρονικής ζώνης και DST πρέπει να τεκμηριωθεί και να δοκιμαστεί για τους υπολογισμούς διάρκειας. Τα audit timestamps μπορούν να αποθηκεύονται σε UTC.

## Migration από ECAS

Στη v0.3.0 επιλέγουμε **Ρυθμίσεις → Εισαγωγή αρχείου** και ένα SQLite export έως 16 MB. Για κάθε μετρητή με διαθέσιμους προορισμούς ίδιας μονάδας ανοίγουμε τη λίστα και επιλέγουμε νέο ή υπάρχοντα μετρητή. Η προεπισκόπηση συγκρίνει τις ενδείξεις με βάση την τοπική ημερομηνία και ώρα, την τιμή και το σχόλιο. Διαφορά στην ίδια χρονική στιγμή εμποδίζει την επιβεβαίωση. Το αρχικό αρχείο διατηρείται ολόκληρο στη βάση. Η αναλυτική αντιστοίχιση ειδικών πεδίων ανά ένδειξη παραμένει σε εκκρεμότητα.

Η εισαγωγή αρχείου `.db` είναι βασική απαίτηση. Επιβεβαιώθηκε το ακόλουθο schema σε πραγματικό export ECAS, με επιτυχημένο `PRAGMA integrity_check` και χωρίς orphan readings.

```text
meter
  _id, name, units, comment, vsf, tsf, cost, fcost, invert,
  vmsetup, type, currency, scaling, phyunits, bidir, prod

reading
  _id, meterid, date, value, comment, color, cost, vcor, ccor, first

Relation: reading.meterid -> meter._id
Unique:   (meterid, date)
```

Στο εξετασμένο export οι ημερομηνίες είναι αποθηκευμένες ως κείμενο σε μορφή `YYYY-MM-DDTHH:mm:ss` χωρίς ζώνη ώρας. Τα SQLite storage types ορισμένων πεδίων δεν είναι αυστηρά καθορισμένα, επομένως χρειάζεται explicit parsing και validation.

### Field mapping

| ECAS | New database | Handling |
| --- | --- | --- |
| meter._id | legacy mapping → meters.id | Generate new ID; retain original ID |
| meter.name | meters.name | Preserve text |
| meter.units / phyunits | meters.unit / physical_unit | Preserve; confirm unit semantics |
| meter.comment | meters.notes | Preserve text |
| meter.scaling | meters.scaling | Preserve raw; apply only after semantics verified |
| meter.currency | meters.currency | Normalize valid currency, retain original |
| meter.cost / fcost | tariffs.* | Map only after meaning and fixed period verified |
| reading._id | legacy mapping → readings.id | Generate new ID; retain original ID |
| reading.meterid | readings.meter_id | Resolve original → new ID |
| reading.date | readings.recorded_at | Preserve local date and time |
| reading.value | readings.value | Preserve numeric value |
| reading.comment | readings.notes | Preserve text |
| reading.color | readings.color | Convert only after legacy color encoding verified |
| Other legacy fields | legacy_records | Preserve typed original values, flag unsupported semantics |

Τα πεδία `vsf`, `tsf`, `invert`, `vmsetup`, `type`, `bidir`, `prod`, `vcor`, `ccor`, `first` και `reading.cost` δεν πρέπει να ερμηνευθούν αυθαίρετα. Διατηρούμε τα πρωτότυπα values (μαζί με storage type και nulls) για μελλοντική υποστήριξη. Αν επηρεάζουν τον υπολογισμό, επισημαίνουμε τον μετρητή ως μη πλήρως υποστηριζόμενο και δεν εμφανίζουμε παραπλανητικά totals.

### Import workflow

1. Επιλογή `.db` μέσω του Android document picker. Δημιουργία προσωρινού ιδιωτικού αντιγράφου και άνοιγμα ως read-only, όπου υποστηρίζεται.
2. Έλεγχος SQLite signature, schema, integrity, μοναδικότητας και αναφορών μετρήσεων. Καμία εκτέλεση SQL που προέρχεται από το αρχείο.
3. Preview με αριθμό μετρητών/μετρήσεων, ημερομηνίες, warnings και unsupported fields.
4. Δημιουργία backup της τρέχουσας βάσης πριν από τη μεταβολή.
5. Import με parameterized queries σε transaction, με original-to-new ID mapping και καταγραφή των raw legacy rows.
6. Έλεγχος πλήθους, ημερομηνιών και τιμών πριν το commit. Σε fatal error γίνεται rollback. Καμία σιωπηρή παράλειψη εγγραφής.
7. Εμφάνιση import report: imported, skipped duplicates, warnings, failures. Διαγραφή προσωρινού αρχείου με ασφάλεια.

**Duplicate policy:** αποθήκευση fingerprint αρχείου και αντιστοιχίσεων source IDs. Επανάληψη του ίδιου import δεν δημιουργεί διπλές εγγραφές. Μεταγενέστερο export που επικαλύπτεται με ήδη εισηγμένα δεδομένα χρειάζεται preview και αντιστοίχιση μετρητών. Σε σύγκρουση τιμών για ίδιο meter/timestamp, δεν γίνεται αυτόματο overwrite.

**Acceptance criteria:** ίδιο πλήθος έγκυρων μετρήσεων, ίδιες τιμές και τοπικές ημερομηνίες, διατήρηση σχολίων και legacy metadata, κανένα orphan reading, ασφαλής επανεισαγωγή και μη αλλοίωση του αρχικού αρχείου.

## Backup και CSV

### Full backup / restore

Στην εφαρμογή, **Ρυθμίσεις → Αντίγραφα ασφαλείας** ανοίγει την αποθήκευση σε φάκελο, την κοινή χρήση αρχείου και την επαναφορά. Για Google Drive επιλέγουμε την εφαρμογή Drive από την κοινή χρήση Android, εφόσον εμφανίζεται. Η επαναφορά δείχνει πλήθος μετρητών, ενδείξεων και τιμολογίων και εφαρμόζει την αλλαγή σε μία συναλλαγή. Το προηγούμενο αντίγραφο είναι προσβάσιμο από την ίδια οθόνη.

- Πλήρες consistent snapshot SQLite (π.χ. μέσω υποστηριζόμενου SQLite backup API), όχι απλή αντιγραφή ενεργού αρχείου με πιθανό WAL.
- Έλεγχος integrity, schema version και application identity πριν από restore. Άγνωστη νεότερη έκδοση απορρίπτεται με μήνυμα.
- Η επαναφορά ζητά επιβεβαίωση, κρατά αντίγραφο της τρέχουσας κατάστασης και αντιγράφει τους πίνακες σε μία συναλλαγή SQLite με δυνατότητα rollback.
- Το αρχείο `.db` περιλαμβάνει τους μετρητές, τις ενδείξεις, τα τιμολόγια, το θέμα, τη σειρά εμφάνισης και τα δεδομένα εισαγωγής ECAS.
- Η «Επαναφορά αντιγράφου» ανοίγει τον επιλογέα αρχείων Android για επιλογή του `.db` από τοπικό φάκελο ή Google Drive. Η ροή είναι ίδια κατά τη μεταφορά σε άλλη συσκευή.
- Η δημιουργία και η αποθήκευση αντιγράφου ξεκινούν με ενέργεια του χρήστη. Τα μη κρυπτογραφημένα exports πρέπει να προστατεύονται από τον χρήστη.

### CSV interoperability

Η ενότητα περιγράφει την προγραμματισμένη μορφή CSV.

Ένα CSV ανά μετρητή, UTF-8. Προεπιλεγμένη απλή μορφή, συμβατή με το παράδειγμα εισαγωγής του EHW+, χωρίς header:

```csv
2026-01-01T08:30:00,1200.125
2026-01-11T08:30:00,1250.125
```

Η εισαγωγή υποστηρίζει preview, επιλογή υπάρχοντος ή νέου μετρητή και validation. Το CSV δεν αντικαθιστά το full backup: η απλή μορφή δεν περιλαμβάνει metadata, σχόλια, χρώματα ή τιμολόγια. Προαιρετικό extended CSV format μπορεί να προστεθεί με versioned header.

## Development και APK

### Prerequisites

- Node.js σε LTS έκδοση συμβατή με το επιλεγμένο Expo SDK, npm και Git.
- Android Studio / Android SDK για local native builds και emulator (προαιρετικά αν χρησιμοποιείται EAS cloud build).
- Expo account για EAS cloud build και Android συσκευή για δοκιμές.

### Initial setup

Από τη ρίζα του υπάρχοντος project με Node.js 24 LTS και npm, εκτελούμε τους ελέγχους και δημιουργούμε το Android JavaScript bundle.

```bash
npm ci
npm run typecheck
npm test
npx expo export --platform android
```

Για τοπική εγκατάσταση με Android SDK και συνδεδεμένη συσκευή ή εξομοιωτή εκτελούμε `npm run android`.

### Android application configuration

Οι βασικές ρυθμίσεις της τρέχουσας έκδοσης βρίσκονται στο `app.json`.

```json
{
  "expo": {
    "name": "MetriLedger",
    "slug": "metriledger",
    "version": "0.5.11",
    "icon": "./assets/metriledger-icon.png",
    "android": {
      "package": "com.metriledger.app",
      "versionCode": 21
    }
  }
}
```

Το application ID είναι προσωρινό και πρέπει να οριστικοποιηθεί πριν από την πρώτη διανομή. Η εφαρμογή δεν χρειάζεται ευρεία πρόσβαση στον αποθηκευτικό χώρο: χρησιμοποιεί document picker και app-private storage. Τα υπόλοιπα Expo config/plugins θα προστεθούν κατά το setup.

### EAS Build configuration

`eas.json`:

```json
{
  "build": {
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "production": {
      "android": {
        "buildType": "app-bundle"
      }
    }
  }
}
```

```bash
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build --platform android --profile preview
```

Το `preview` παράγει APK για sideload. Το `production` παράγει AAB, μόνο αν αποφασιστεί δημοσίευση στο Play Store. Για αναβάθμιση ήδη εγκατεστημένου APK πρέπει να διατηρούνται το ίδιο application ID, το ίδιο signing key και αυξανόμενο Android versionCode. Backup πριν από κάθε αναβάθμιση.

### Git workflow

```text
main         stable releases / tags
  └── develop
       ├── feature/database
       ├── feature/ecas-import
       ├── feature/meter-management
       ├── feature/statistics
       └── fix/...
```

Νέα branches από `develop`, pull request με ελέγχους, merge στο `develop`, preview APK για δοκιμές. Μετά τα acceptance tests, merge στο `main` και release tag (Semantic Versioning). Το CI εκτελεί lint, TypeScript type check και tests. Δεν ανεβάζουμε στο repository προσωπικά `.db`, exports, signing keys ή credentials. Χρησιμοποιούμε μόνο συνθετικά fixtures.

## Testing και roadmap

### Ελάχιστα tests πριν από v1.0

| Test | Expected result |
| --- | --- |
| CRUD meter / reading | Persistence after restart, valid FK, safe deletion |
| Multiple readings on the same day | All distinct timestamps retained |
| Duplicate timestamp | Clear conflict message, no silent data loss |
| Out-of-order insertion | Correctly recalculated chronological intervals |
| Period boundaries / leap year / DST | Documented, consistent aggregation |
| Decreasing cumulative value | Warning and unsupported interval, no fabricated usage |
| ECAS import | Equal source/destination reading counts, dates and values |
| Re-import / invalid file / rollback | No duplicate or partial import |
| Legacy unsupported fields | Raw values retained; affected calculations flagged |
| Backup and restore | Equivalent data including metadata and settings |
| Manual Google Drive backup | Save a snapshot to Drive on Android and restore it from Drive on another installation |
| Offline operation | Core functions work in airplane mode |
| Android release APK | Install, launch, import, add reading, backup, update without data loss |

### Roadmap

- [ ] **v0.1 — Foundation:** Expo project, theme, localization, database schema, repositories and migrations.
- [ ] **v0.2 — Meter management:** Dashboard, meters CRUD, readings CRUD and validation.
- [ ] **v0.3 — ECAS migration:** Direct SQLite import, legacy preservation, preview, duplicate detection and migration tests.
- [x] **v0.4 — Consumption engine:** Interval calculations, aggregation, charts, basic tariffs and costs.
- [x] **v0.5 — SQLite backup:** Χειροκίνητη αποθήκευση, κοινή χρήση αρχείου και επαναφορά.
- [ ] **v0.5 — CSV και Google Drive:** Εισαγωγή και εξαγωγή CSV και δοκιμή backup μέσω Drive.
- [ ] **v1.0 — MVP release:** Acceptance testing with private ECAS export, Android APK signing and installation.
- [ ] **v1.1 — Advanced meters:** Reset/replacement, bidirectional and virtual meters, historical tariffs and reminders.
- [ ] **v1.2 — Analytics:** Forecasts and advanced comparisons.

### Definition of done

Μια λειτουργία θεωρείται ολοκληρωμένη όταν έχει implementation, validation, handling σφαλμάτων, κατάλληλα automated tests και έχει δοκιμαστεί σε Android συσκευή όπου απαιτείται. Το v1.0 APK δεν χαρακτηρίζεται έτοιμο πριν ολοκληρωθούν οι δοκιμές migration και backup/restore με πραγματικά δεδομένα.

## Privacy & License

Τα δεδομένα μετρητών αποθηκεύονται τοπικά. Δεν προβλέπονται analytics/telemetry, διαφημίσεις ή υποχρεωτική υπηρεσία cloud. Τυχόν μελλοντικός συγχρονισμός θα είναι opt-in.

Η άδεια χρήσης του νέου project δεν έχει ακόμη αποφασιστεί. Πριν από δημόσια δημοσίευση επιλέγεται κατάλληλη άδεια και ελέγχονται οι άδειες των dependencies. Το ECAS και οι σχετικές ονομασίες αναφέρονται αποκλειστικά για σκοπούς συμβατότητας.
