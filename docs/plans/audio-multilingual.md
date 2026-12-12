# Plan: multilingual audio walk (en, ml, optional hi)

Status: **PLAN ONLY, awaiting user decision** (2026-12-12). Nothing installed. "Unknown" means not found in our research; it's not a guess.

## 1. Text-to-speech options

| Option | Malayalam | Hindi | English | Cost | Terms for generated audio in a public demo | Pre-generate and save files? |
|---|---|---|---|---|---|---|
| **Google Cloud TTS** | Yes: `ml-IN` added to Chirp 3: HD (release notes, Mar 2025) | unknown (not checked this round) | Yes | Free tier per voice type (WaveNet 0–4M chars/month; Chirp 3: HD 0–1M). Paid rate for Chirp 3: HD **conflicting** between page languages. **Billing account required** | unknown: Service Specific Terms not read | Technically yes (API returns audio bytes); terms on storing/redistributing: unknown |
| **Azure AI Speech** | Yes: `ml-IN` neural voices Midhun (male), Sobhana (female) per 2022 MS blog; exact current IDs unverified | unknown (not checked this round) | Yes | Free F0: 0.5M neural chars/month (pricing page); paid rate not captured | unknown | Technically yes; terms: unknown |
| **Sarvam Bulbul (v3)** | Yes (11 Indian languages) | Yes (in the 11) | unknown | Paid: ₹30 per 10K chars (v3); ₹1,000 free credits | Has a separate "commercial licensing" page, **not read**, so unknown | unknown |
| **AI4Bharat Indic Parler-TTS / IndicF5** (open weights, run locally) | Yes | Yes | Parler: yes; IndicF5: unknown | Free (own compute) | **Licence conflicting:** MIT (Gov. of India AIKosh) vs Apache-2.0 (third party); may be **gated** on Hugging Face (unconfirmed) | Yes (runs locally). CPU feasibility / speed: unknown |
| **Meta MMS-TTS (`mms-tts-mal`)** | Yes | separate model, unknown | separate model | Free | **CC-BY-NC-4.0: non-commercial only. Restricted.** Flagged; don't use without your explicit OK | Yes (local) |
| **Amazon Polly** | **Not found** in any result, so treat as unsupported until shown otherwise | Yes (Aditi; Kajal neural) | Yes | unknown (not checked) | unknown | unknown |
| **Human recording** (native speaker reads the reviewed script) | Best quality | Yes | Yes | Free if volunteered | We own it (with a written OK from the speaker) | Yes |

**Recommendation (for your decision):** pre-generate every clip at build time and ship it as static files (works offline). Label it "Synthetic voice (<engine>)" in the UI. For Malayalam, a human recording of the reviewed script is safest for both quality and licence. If TTS: Azure or Google free tier, **after** you read their terms on stored output. Avoid MMS (non-commercial).

## 2. MongoDB document: one audio stop

```json
{
  "_id": "walk-museum-compound:1",
  "walkId": "walk-museum-compound",
  "order": 1,
  "attractionId": "napier-museum",
  "location": { "type": "Point", "coordinates": [76.9554, 8.5089] },
  "locationStatus": "ILLUSTRATIVE",
  "sources": ["S4", "S14"],
  "content": {
    "en": {
      "title": "Napier Museum",
      "script": "…",
      "textStatus": "SOURCED_DRAFT",
      "reviewedBy": null,
      "audio": {
        "url": "/audio/walk-museum-compound/1.en.mp3",
        "durationSec": null, "bytes": null, "sha256": null,
        "voice": { "kind": "synthetic", "engine": "TBD", "voiceId": "TBD" },
        "generatedAt": null
      }
    },
    "ml": {
      "title": null, "script": null,
      "textStatus": "MISSING",
      "translatedFrom": "en",
      "reviewedBy": null,
      "audio": null
    },
    "hi": null
  },
  "version": 1,
  "updatedAt": "2026-12-12T00:00:00Z"
}
```
- `textStatus`: `MISSING | MACHINE_TRANSLATION_UNREVIEWED | HUMAN_REVIEWED | SOURCED_DRAFT` (en). The UI shows only `HUMAN_REVIEWED` text as normal. Anything else falls back to English with a note "Malayalam version coming soon". **Machine translation is never shown as verified.**
- `sha256` lets the offline cache check downloaded files. `version` lets the app know when to re-download.
- Index: `{ walkId: 1, order: 1 }` unique; `location` 2dsphere.

## 3. Malayalam-capable fallback font
- **Noto Sans Malayalam**: package `@expo-google-fonts/noto-sans-malayalam@0.4.2` exists on npm (Expo's google-fonts repo). Licence: SIL Open Font License 1.1 per Google Fonts (*verify the OFL file in the package at install time*).
- Alternative: **Manjari** (`@expo-google-fonts/manjari@0.4.1` exists), OFL per Google Fonts (verify).
- For Hindi: **Noto Sans Devanagari** (`@expo-google-fonts/noto-sans-devanagari@0.4.2` exists), OFL (verify).
- Use: the font stack picks the Malayalam/Devanagari face when `lang` is `ml`/`hi`. Fraunces / Plus Jakarta Sans stay for Latin.

## 4. English stop scripts (Museum Compound loop, ~60 words each)
All legs are within 5 km. Coordinates are ILLUSTRATIVE (straight-line between stops ≈ 0.1–0.4 km). **Only facts recorded in `docs/SOURCES.md`.** Dates are deliberately left out because sources disagree (1855 / 1857 / 1880).

**Stop 1: Napier Museum** *(S4, S14)*
> Welcome to the Napier Museum, the first stop on our walk. The museum is named after Lord Napier, whom Kerala Tourism describes as the then Governor General of Madras. Kerala Tourism also says it holds around 550 exhibits of historical and archaeological value. Take your time with the displays. When you're ready, walk a short way through the compound to the zoo.

**Stop 2: Thiruvananthapuram Zoo** *(S6, S16)*
> You're now beside Thiruvananthapuram Zoo, in the same compound as the Napier Museum. Kerala Tourism says the zoo is spread over 30 acres and is one of the largest zoos in India. It lists 1,025 animals from 98 species, including 93 species of birds. Animal counts change over time, so treat these as the official figures when they were published.

**Stop 3: Sree Chitra Art Gallery** *(S5)*
> This is the Sree Chitra Art Gallery. It shares the Museum Compound with the Napier Museum and the zoo, so all three are a short walk apart. Step inside to see the collection at your own pace. We'll add more about the paintings here once we've confirmed the details from an official source. Next, we head to Kanakakkunnu Palace nearby.

> ⚠️ Stop 3 is thin on purpose. Incredible India appears to list works by Raja Ravi Varma and Nicholas and Svetoslav Roerich, but our fetch of that page returned no verbatim text, so it's **UNVERIFIED** and not used. Also note: Kerala Tourism's "Sree Chithra Enclave" page is a **different** museum (royal artefacts), not this gallery.

**Stop 4: Kanakakkunnu Palace** *(S15)*
> Our last stop is Kanakakkunnu Palace, near the Napier Museum. According to Wikipedia, it is said to have been built by Sree Moolam Thirunal, and INTACH has listed it as a heritage monument. Today the palace and its grounds host many cultural meetings and programmes. Rest here for a moment. The museum where we started is only a short walk away.

Translations (ml, hi): to be done and reviewed by you. Stored with `textStatus` as above.
